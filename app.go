package main

import (
	"compress/gzip"
	"crypto/tls"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"runtime/debug"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type fastSettings struct {
	maxRetries       int
	requestTimeout   int
	headerTimeout    int
	defaultMaxTokens int
	allowAdminRelay  bool
	azureAPIVersion  string
	disableFailover  map[int]struct{}
}

type usageAcc struct {
	pending  atomic.Int64
	lastUsed atomic.Int64
}

type cachedSession struct {
	user      *User
	expiresAt int64
	cachedAt  int64
}

type App struct {
	db       *sql.DB
	dataDir  string
	debug    bool
	setMu    sync.RWMutex
	settings map[string]string
	fastSet  atomic.Pointer[fastSettings]
	client   atomic.Pointer[http.Client]
	keyRR    sync.Map // channelID -> *uint64，多 Key 轮询游标
	limiter  *rateLimiter
	started  time.Time
	static   fs.FS

	chLoadMu   sync.Mutex
	chCache    atomic.Pointer[channelSnapshot]
	modelsJSON atomic.Pointer[[]byte]
	chOKMu     sync.Map // channelID -> int64 (last OK DB write ms)
	chErrMu    sync.Map // channelID -> int64 (last Error DB write ms)
	chCool     sync.Map // channelID -> *cooldownState
	keyCool    sync.Map // keyCoolID -> int64 (cooldown until ms)
	statsMu    sync.Mutex
	statsCache *StatsResult
	statsAt    int64
	tokMu    sync.RWMutex
	tokCache map[string]*Token
	tokByID  map[int64]*Token
	tokUsage sync.Map // tokenID -> *usageAcc
	sessMu   sync.RWMutex
	sessMap  map[string]cachedSession
	logCh    chan *LogEntry
	logDone  chan struct{}

	mainAddr       string
	rootHandler    http.Handler
	tlsMu          sync.Mutex
	tlsCert        atomic.Pointer[tls.Certificate]
	acmeChallenges sync.Map
	httpsSrv       *http.Server
	httpChalSrv    *http.Server
	tlsLastErr     string
	tlsHTTPSActive bool
	tlsHTTPActive  bool
}

func hasProxyEnv() bool {
	return os.Getenv("HTTP_PROXY") != "" || os.Getenv("HTTPS_PROXY") != "" ||
		os.Getenv("http_proxy") != "" || os.Getenv("https_proxy") != ""
}

func newHTTPClient(proxy string, headerTimeout time.Duration) *http.Client {
	if headerTimeout <= 0 {
		headerTimeout = 60 * time.Second
	}
	tr := &http.Transport{
		MaxIdleConns:          1000,
		MaxIdleConnsPerHost:   512,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   15 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
		WriteBufferSize:       64 * 1024,
		ReadBufferSize:        64 * 1024,
		ForceAttemptHTTP2:     true,
		// 响应头超时：上游连上却迟迟不发头时尽快失败，触发切渠道重试。
		// 只约束「等响应头」阶段，不影响流式正文的长时间传输。
		ResponseHeaderTimeout: headerTimeout,
		DialContext: (&net.Dialer{
			Timeout:   10 * time.Second,
			KeepAlive: 15 * time.Second,
		}).DialContext,
	}
	if proxy != "" {
		if u, err := url.Parse(proxy); err == nil {
			tr.Proxy = http.ProxyURL(u)
		}
	} else if hasProxyEnv() {
		tr.Proxy = http.ProxyFromEnvironment
	}
	// 不设总超时：流式响应需要长时间保持，由单请求 context 控制
	return &http.Client{Transport: tr}
}

func (a *App) httpc() *http.Client {
	if c := a.client.Load(); c != nil {
		return c
	}
	return http.DefaultClient
}

func (a *App) rebuildClient() {
	headerSec := clampInt(a.SettingInt("header_timeout", 60), 5, 300)
	// 首字节超时不应超过整体请求超时，避免两者语义冲突
	if req := a.SettingInt("request_timeout", 300); req > 0 && headerSec > req {
		headerSec = req
	}
	a.client.Store(newHTTPClient(strings.TrimSpace(a.Setting("proxy_url")), time.Duration(headerSec)*time.Second))
}

func clampInt(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func NewApp(dataDir string, debug bool) (*App, error) {
	db, err := openDB(dataDir)
	if err != nil {
		return nil, err
	}
	if err := migrate(db); err != nil {
		return nil, err
	}
	a := &App{
		db:       db,
		dataDir:  dataDir,
		debug:    debug,
		settings: map[string]string{},
		limiter:  newRateLimiter(),
		started:  time.Now(),
		static:   staticFS(),
		tokCache: map[string]*Token{},
		tokByID:  map[int64]*Token{},
		sessMap:  map[string]cachedSession{},
		logCh:    make(chan *LogEntry, 16384),
		logDone:  make(chan struct{}),
	}
	a.loadSettings()
	a.rebuildClient()
	go a.logWriterLoop()
	return a, nil
}

func (a *App) Close() {
	a.StopTLS()
	if a.logCh != nil {
		close(a.logCh)
		<-a.logDone
	}
	a.flushTokenUsage()
	if a.db != nil {
		a.db.Close()
	}
}

// backgroundLoop 定期清理过期会话与历史日志
func (a *App) backgroundLoop(stop <-chan struct{}) {
	ticker := time.NewTicker(30 * time.Minute)
	defer ticker.Stop()
	a.runMaintenance()
	for {
		select {
		case <-stop:
			return
		case <-ticker.C:
			a.runMaintenance()
		}
	}
}

func (a *App) runMaintenance() {
	a.CleanupSessions()
	a.maybeRenewCert()
	if days := a.SettingInt("log_retention_days", 30); days > 0 {
		cutoff := nowMs() - int64(days)*86400000
		if n, err := a.DeleteLogsBefore(cutoff); err == nil && n > 0 {
			log.Printf("清理历史日志 %d 条", n)
		}
	}
	a.limiter.gc()
	gcLoginAttempts()
}

// ---------- 路由 ----------

func (a *App) Routes(mux *http.ServeMux) {
	// 公开
	mux.HandleFunc("GET /api/status", a.handleStatus)
	mux.HandleFunc("POST /api/setup", a.handleSetup)
	mux.HandleFunc("POST /api/auth/login", a.handleLogin)
	mux.HandleFunc("POST /api/auth/logout", a.handleLogout)
	mux.HandleFunc("GET /api/auth/me", a.handleMe)

	// 需登录
	mux.HandleFunc("POST /api/auth/password", a.authed(a.handleChangePassword))
	mux.HandleFunc("GET /api/admin/stats", a.authed(a.handleStats))
	mux.HandleFunc("GET /api/admin/channels", a.authed(a.handleListChannels))
	mux.HandleFunc("POST /api/admin/channels", a.authed(a.handleCreateChannel))
	mux.HandleFunc("PUT /api/admin/channels/{id}", a.authed(a.handleUpdateChannel))
	mux.HandleFunc("DELETE /api/admin/channels/{id}", a.authed(a.handleDeleteChannel))
	mux.HandleFunc("POST /api/admin/channels/{id}/test", a.authed(a.handleTestChannel))
	mux.HandleFunc("POST /api/admin/channels/{id}/toggle", a.authed(a.handleToggleChannel))
	mux.HandleFunc("POST /api/admin/channels/{id}/reset-cooldown", a.authed(a.handleResetChannelCooldown))
	mux.HandleFunc("POST /api/admin/channels/test-all", a.authed(a.handleTestAllChannels))
	mux.HandleFunc("POST /api/admin/channels/probe", a.authed(a.handleProbeChannel))
	mux.HandleFunc("POST /api/admin/route-test", a.authed(a.handleRouteTest))
	mux.HandleFunc("POST /api/admin/channel-models", a.authed(a.handleUpstreamModels))
	mux.HandleFunc("GET /api/admin/tokens", a.authed(a.handleListTokens))
	mux.HandleFunc("POST /api/admin/tokens", a.authed(a.handleCreateToken))
	mux.HandleFunc("PUT /api/admin/tokens/{id}", a.authed(a.handleUpdateToken))
	mux.HandleFunc("DELETE /api/admin/tokens/{id}", a.authed(a.handleDeleteToken))
	mux.HandleFunc("POST /api/admin/tokens/{id}/reset", a.authed(a.handleResetToken))
	mux.HandleFunc("POST /api/admin/tokens/{id}/regenerate", a.authed(a.handleRegenerateToken))
	mux.HandleFunc("POST /api/admin/tokens/{id}/toggle", a.authed(a.handleToggleToken))
	mux.HandleFunc("GET /api/admin/logs", a.authed(a.handleLogs))
	mux.HandleFunc("GET /api/admin/logs/export", a.authed(a.handleExportLogs))
	mux.HandleFunc("DELETE /api/admin/logs", a.authed(a.handleClearLogs))
	mux.HandleFunc("GET /api/admin/settings", a.authed(a.handleGetSettings))
	mux.HandleFunc("PUT /api/admin/settings", a.authed(a.handleSaveSettings))
	mux.HandleFunc("GET /api/admin/cert/status", a.authed(a.handleCertStatus))
	mux.HandleFunc("POST /api/admin/cert/issue", a.authed(a.handleCertIssue))

	// 中转接口
	mux.HandleFunc("/v1/", a.handleRelay)
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{
			"status":    "ok",
			"version":   version,
			"uptime":    int(time.Since(a.started).Seconds()),
			"log_queue": len(a.logCh),
		})
	})

	// 静态前端
	mux.HandleFunc("/", a.handleStatic)
}

func (a *App) handleStatic(w http.ResponseWriter, r *http.Request) {
	p := strings.TrimPrefix(r.URL.Path, "/")
	if strings.HasPrefix(p, "api/") || strings.HasPrefix(p, "v1/") {
		writeJSON(w, 404, map[string]any{"error": "not found"})
		return
	}
	if p == "" {
		p = "index.html"
	}
	data, err := fs.ReadFile(a.static, p)
	if err != nil {
		// 单页应用：未知路径回落到 index.html
		data, err = fs.ReadFile(a.static, "index.html")
		if err != nil {
			http.Error(w, "not found", 404)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(data)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=300")
	switch {
	case strings.HasSuffix(p, ".html"):
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
	case strings.HasSuffix(p, ".css"):
		w.Header().Set("Content-Type", "text/css; charset=utf-8")
	case strings.HasSuffix(p, ".js"):
		w.Header().Set("Content-Type", "application/javascript; charset=utf-8")
	case strings.HasSuffix(p, ".svg"):
		w.Header().Set("Content-Type", "image/svg+xml")
	case strings.HasSuffix(p, ".png"):
		w.Header().Set("Content-Type", "image/png")
	case strings.HasSuffix(p, ".ico"):
		w.Header().Set("Content-Type", "image/x-icon")
	}
	if len(data) >= 512 && strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") &&
		(strings.HasSuffix(p, ".html") || strings.HasSuffix(p, ".css") || strings.HasSuffix(p, ".js") || strings.HasSuffix(p, ".svg")) {
		w.Header().Set("Content-Encoding", "gzip")
		w.Header().Add("Vary", "Accept-Encoding")
		gz := gzipPool.Get().(*gzip.Writer)
		gz.Reset(w)
		_, _ = gz.Write(data)
		_ = gz.Close()
		gzipPool.Put(gz)
		return
	}
	w.Write(data)
}

var gzipPool = sync.Pool{
	New: func() any {
		w, _ := gzip.NewWriterLevel(io.Discard, gzip.DefaultCompression)
		return w
	},
}

// ---------- 通用中间件 ----------

type statusWriter struct {
	http.ResponseWriter
	status int
	bytes  int
}

func (s *statusWriter) WriteHeader(code int) {
	if s.status == 0 {
		s.status = code
	}
	s.ResponseWriter.WriteHeader(code)
}

func (s *statusWriter) Write(b []byte) (int, error) {
	if s.status == 0 {
		s.status = 200
	}
	n, err := s.ResponseWriter.Write(b)
	s.bytes += n
	return n, err
}

func (s *statusWriter) Flush() {
	if f, ok := s.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func (s *statusWriter) Unwrap() http.ResponseWriter {
	return s.ResponseWriter
}

func withRecover(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				log.Printf("panic %s %s: %v\n%s", r.Method, r.URL.Path, rec, debug.Stack())
				writeJSON(w, 500, map[string]any{"error": "internal server error"})
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func withAccessLog(next http.Handler, debug bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !debug {
			next.ServeHTTP(w, r)
			return
		}
		sw := &statusWriter{ResponseWriter: w}
		start := time.Now()
		next.ServeHTTP(sw, r)
		if sw.status == 0 {
			sw.status = 200
		}
		log.Printf("%s %s %d %s %dB", r.Method, r.URL.Path, sw.status, time.Since(start).Round(time.Millisecond), sw.bytes)
	})
}

// ---------- 响应工具 ----------

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v)
}

func apiErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]any{"error": msg})
}

// openaiErr 输出符合 OpenAI 规范的错误体，方便客户端 SDK 识别
func openaiErr(w http.ResponseWriter, status int, typ, msg string) {
	writeJSON(w, status, map[string]any{
		"error": map[string]any{
			"message": msg,
			"type":    typ,
			"code":    status,
		},
	})
}

func readJSON(r *http.Request, v any) error {
	dec := json.NewDecoder(io.LimitReader(r.Body, 32<<20))
	err := dec.Decode(v)
	if errors.Is(err, io.EOF) {
		return nil
	}
	return err
}

func clientIP(r *http.Request) string {
	if v := r.Header.Get("CF-Connecting-IP"); v != "" {
		return v
	}
	if v := r.Header.Get("X-Real-IP"); v != "" {
		return v
	}
	if v := r.Header.Get("X-Forwarded-For"); v != "" {
		ip, _, _ := strings.Cut(v, ",")
		return strings.TrimSpace(ip)
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}
