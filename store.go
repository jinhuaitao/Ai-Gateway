package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

// ---------- 数据模型 ----------

type User struct {
	ID           int64  `json:"id"`
	Username     string `json:"username"`
	PasswordHash string `json:"-"`
	Role         string `json:"role"`
	CreatedAt    int64  `json:"created_at"`
	LastLoginAt  int64  `json:"last_login_at"`
}

type Channel struct {
	ID           int64  `json:"id"`
	Name         string `json:"name"`
	Type         string `json:"type"` // openai | azure | anthropic | custom
	BaseURL      string `json:"base_url"`
	APIKey       string `json:"api_key"`
	APIVersion   string `json:"api_version"`
	Models       string `json:"models"`
	ModelMapping string `json:"model_mapping"`
	ExtraHeaders string `json:"extra_headers"`
	Weight       int    `json:"weight"`
	Priority     int    `json:"priority"`
	Timeout      int    `json:"timeout"`
	Enabled      bool   `json:"enabled"`
	LastError    string `json:"last_error"`
	LastUsedAt   int64  `json:"last_used_at"`
	CreatedAt    int64  `json:"created_at"`
	UpdatedAt    int64  `json:"updated_at"`

	parsedModels   []string
	parsedMap      map[string]string
	parsedMapKeys  []string
	parsedKeys     []string
	parsedHeaders  map[string]string
	exactModels    map[string]struct{}
	prefixModels   []string
	acceptsAll     bool
	cleanBaseURL   string
	cleanAzureBase string
	isV1Base       bool
}

type Token struct {
	ID            int64  `json:"id"`
	Name          string `json:"name"`
	Key           string `json:"key"`
	Quota         int64  `json:"quota"`      // 0 表示不限
	UsedQuota     int64  `json:"used_quota"` // 已消耗 token
	ExpiresAt     int64  `json:"expires_at"` // 0 表示永不过期
	AllowedModels string `json:"allowed_models"`
	RateLimit     int    `json:"rate_limit"` // 每分钟请求数，0 表示不限
	Enabled       bool   `json:"enabled"`
	Note          string `json:"note"`
	CreatedAt     int64  `json:"created_at"`
	LastUsedAt    int64  `json:"last_used_at"`

	parsedAllowed []string
}

type LogEntry struct {
	ID               int64  `json:"id"`
	CreatedAt        int64  `json:"created_at"`
	TokenID          int64  `json:"token_id"`
	TokenName        string `json:"token_name"`
	ChannelID        int64  `json:"channel_id"`
	ChannelName      string `json:"channel_name"`
	Model            string `json:"model"`
	UpstreamModel    string `json:"upstream_model"`
	PromptTokens     int    `json:"prompt_tokens"`
	CompletionTokens int    `json:"completion_tokens"`
	TotalTokens      int    `json:"total_tokens"`
	LatencyMs        int    `json:"latency_ms"`
	FirstByteMs      int    `json:"first_byte_ms"`
	Status           int    `json:"status"`
	Stream           bool   `json:"stream"`
	Retries          int    `json:"retries"`
	ClientIP         string `json:"client_ip"`
	Path             string `json:"path"`
	Error            string `json:"error"`
}

type Session struct {
	ID        int64
	UserID    int64
	TokenHash string
	CreatedAt int64
	ExpiresAt int64
	IP        string
	UA        string
}

// ---------- 打开数据库 ----------

func openDB(dir string) (*sql.DB, error) {
	dsn := fmt.Sprintf("file:%s?_pragma=busy_timeout(10000)&_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(1)&_pragma=cache_size(-65536)&_pragma=temp_store(MEMORY)&_pragma=mmap_size(268435456)", dir+"/gateway.db")
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	// WAL 模式支持「多读并发、单写串行」：放开读连接可显著提升并发查询吞吐
	// （渠道/令牌查找、统计等），写操作由 busy_timeout 自动排队等待，无需锁死为 1。
	db.SetMaxOpenConns(16)
	db.SetMaxIdleConns(16)
	db.SetConnMaxLifetime(0)
	if err := db.Ping(); err != nil {
		return nil, err
	}
	return db, nil
}

func migrate(db *sql.DB) error {
	schema := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			username TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL,
			role TEXT NOT NULL DEFAULT 'admin',
			created_at INTEGER NOT NULL,
			last_login_at INTEGER NOT NULL DEFAULT 0
		)`,
		`CREATE TABLE IF NOT EXISTS sessions (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NOT NULL,
			token_hash TEXT NOT NULL UNIQUE,
			created_at INTEGER NOT NULL,
			expires_at INTEGER NOT NULL,
			ip TEXT NOT NULL DEFAULT '',
			ua TEXT NOT NULL DEFAULT ''
		)`,
		`CREATE INDEX IF NOT EXISTS idx_sessions_hash ON sessions(token_hash)`,
		`CREATE TABLE IF NOT EXISTS channels (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			type TEXT NOT NULL DEFAULT 'openai',
			base_url TEXT NOT NULL,
			api_key TEXT NOT NULL DEFAULT '',
			api_version TEXT NOT NULL DEFAULT '',
			models TEXT NOT NULL DEFAULT '',
			model_mapping TEXT NOT NULL DEFAULT '',
			extra_headers TEXT NOT NULL DEFAULT '',
			weight INTEGER NOT NULL DEFAULT 1,
			priority INTEGER NOT NULL DEFAULT 0,
			timeout INTEGER NOT NULL DEFAULT 0,
			enabled INTEGER NOT NULL DEFAULT 1,
			last_error TEXT NOT NULL DEFAULT '',
			last_used_at INTEGER NOT NULL DEFAULT 0,
			created_at INTEGER NOT NULL,
			updated_at INTEGER NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS tokens (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			key TEXT NOT NULL UNIQUE,
			quota INTEGER NOT NULL DEFAULT 0,
			used_quota INTEGER NOT NULL DEFAULT 0,
			expires_at INTEGER NOT NULL DEFAULT 0,
			allowed_models TEXT NOT NULL DEFAULT '',
			rate_limit INTEGER NOT NULL DEFAULT 0,
			enabled INTEGER NOT NULL DEFAULT 1,
			note TEXT NOT NULL DEFAULT '',
			created_at INTEGER NOT NULL,
			last_used_at INTEGER NOT NULL DEFAULT 0
		)`,
		`CREATE INDEX IF NOT EXISTS idx_tokens_key ON tokens(key)`,
		`CREATE TABLE IF NOT EXISTS logs (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			created_at INTEGER NOT NULL,
			token_id INTEGER NOT NULL DEFAULT 0,
			token_name TEXT NOT NULL DEFAULT '',
			channel_id INTEGER NOT NULL DEFAULT 0,
			channel_name TEXT NOT NULL DEFAULT '',
			model TEXT NOT NULL DEFAULT '',
			upstream_model TEXT NOT NULL DEFAULT '',
			prompt_tokens INTEGER NOT NULL DEFAULT 0,
			completion_tokens INTEGER NOT NULL DEFAULT 0,
			total_tokens INTEGER NOT NULL DEFAULT 0,
			latency_ms INTEGER NOT NULL DEFAULT 0,
			first_byte_ms INTEGER NOT NULL DEFAULT 0,
			status INTEGER NOT NULL DEFAULT 0,
			stream INTEGER NOT NULL DEFAULT 0,
			retries INTEGER NOT NULL DEFAULT 0,
			client_ip TEXT NOT NULL DEFAULT '',
			path TEXT NOT NULL DEFAULT '',
			error TEXT NOT NULL DEFAULT ''
		)`,
		`CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_logs_token ON logs(token_id)`,
		`CREATE INDEX IF NOT EXISTS idx_logs_status_created ON logs(status, created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_logs_channel_created ON logs(channel_id, created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_logs_model ON logs(model)`,
		`CREATE TABLE IF NOT EXISTS stats_daily (
			date TEXT PRIMARY KEY,
			requests INTEGER NOT NULL DEFAULT 0,
			tokens INTEGER NOT NULL DEFAULT 0,
			errors INTEGER NOT NULL DEFAULT 0,
			latency_sum INTEGER NOT NULL DEFAULT 0,
			ok_count INTEGER NOT NULL DEFAULT 0
		)`,
		`CREATE TABLE IF NOT EXISTS settings (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL
		)`,
	}
	for _, s := range schema {
		if _, err := db.Exec(s); err != nil {
			return fmt.Errorf("建表失败: %w\n%s", err, s)
		}
	}
	// 首次升级时若 stats_daily 为空而 logs 有历史数据，做一次增量回填
	var statRows, logRows int
	_ = db.QueryRow(`SELECT COUNT(*) FROM stats_daily`).Scan(&statRows)
	if statRows == 0 {
		_ = db.QueryRow(`SELECT EXISTS(SELECT 1 FROM logs)`).Scan(&logRows)
		if logRows > 0 {
			_, _ = db.Exec(`INSERT OR REPLACE INTO stats_daily(date, requests, tokens, errors, latency_sum, ok_count)
				SELECT date(created_at/1000,'unixepoch','localtime') d,
					COUNT(*),
					COALESCE(SUM(total_tokens),0),
					COALESCE(SUM(CASE WHEN status>=400 THEN 1 ELSE 0 END),0),
					COALESCE(SUM(CASE WHEN status>0 AND status<400 THEN latency_ms ELSE 0 END),0),
					COALESCE(SUM(CASE WHEN status>0 AND status<400 THEN 1 ELSE 0 END),0)
				FROM logs GROUP BY d`)
		}
	}
	return nil
}

// ---------- 设置 ----------

func (a *App) loadSettings() {
	a.setMu.Lock()
	rows, err := a.db.Query(`SELECT key, value FROM settings`)
	if err != nil {
		a.setMu.Unlock()
		log.Printf("读取设置失败: %v", err)
		a.refreshFastSettings()
		return
	}
	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err == nil {
			a.settings[k] = v
		}
	}
	rows.Close()
	for k, v := range defaultSettings {
		if _, ok := a.settings[k]; !ok {
			a.settings[k] = v
			a.db.Exec(`INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)`, k, v)
		}
	}
	a.setMu.Unlock()
	a.refreshFastSettings()
}

func (a *App) refreshFastSettings() {
	a.setMu.RLock()
	get := func(k string) string {
		if v, ok := a.settings[k]; ok {
			return v
		}
		return defaultSettings[k]
	}
	fs := &fastSettings{
		maxRetries:       parseIntDefault(get("max_retries"), 2),
		requestTimeout:   parseIntDefault(get("request_timeout"), 300),
		headerTimeout:    parseIntDefault(get("header_timeout"), 60),
		defaultMaxTokens: parseIntDefault(get("default_max_tokens"), 4096),
		allowAdminRelay:  get("allow_admin_relay") == "1",
		azureAPIVersion:  get("azure_api_version"),
		disableFailover:  parseStatusSet(get("disable_failover_on")),
	}
	a.setMu.RUnlock()
	a.fastSet.Store(fs)
}

func parseIntDefault(s string, def int) int {
	n, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil {
		return def
	}
	return n
}

func parseStatusSet(raw string) map[int]struct{} {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	out := make(map[int]struct{})
	for _, part := range strings.FieldsFunc(raw, func(r rune) bool {
		return r == ',' || r == ' ' || r == ';'
	}) {
		if code, err := strconv.Atoi(strings.TrimSpace(part)); err == nil && code >= 400 && code <= 599 {
			out[code] = struct{}{}
		}
	}
	if len(out) == 0 {
		return nil
	}
	return out
}

var defaultSettings = map[string]string{
	"site_name":           "AI Gateway",
	"max_retries":         "2",
	"request_timeout":     "300",
	"header_timeout":      "60",
	"log_retention_days":  "30",
	"allow_admin_relay":   "1",
	"default_max_tokens":  "4096",
	"disable_failover_on": "400",
	"session_ttl_hours":   "168",
	"azure_api_version":   "2024-02-01",
	"proxy_url":           "",
	"domain":              "",
	"https_enabled":       "0",
	"acme_email":          "",
	"https_addr":          ":443",
	"http_challenge_addr": ":80",
}

func (a *App) Setting(key string) string {
	if key == "azure_api_version" {
		if fs := a.fastSet.Load(); fs != nil {
			return fs.azureAPIVersion
		}
	}
	a.setMu.RLock()
	defer a.setMu.RUnlock()
	if v, ok := a.settings[key]; ok {
		return v
	}
	return defaultSettings[key]
}

func (a *App) SettingInt(key string, def int) int {
	if fs := a.fastSet.Load(); fs != nil {
		switch key {
		case "max_retries":
			return fs.maxRetries
		case "request_timeout":
			return fs.requestTimeout
		case "header_timeout":
			return fs.headerTimeout
		case "default_max_tokens":
			return fs.defaultMaxTokens
		}
	}
	return parseIntDefault(a.Setting(key), def)
}

func (a *App) SetSetting(key, value string) error {
	if _, err := a.db.Exec(`INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, key, value); err != nil {
		return err
	}
	a.setMu.Lock()
	a.settings[key] = value
	a.setMu.Unlock()
	a.refreshFastSettings()
	return nil
}

func (a *App) AllSettings() map[string]string {
	a.setMu.RLock()
	defer a.setMu.RUnlock()
	out := make(map[string]string, len(a.settings))
	for k, v := range a.settings {
		out[k] = v
	}
	return out
}

// ---------- 用户 ----------

func (a *App) IsInitialized() (bool, error) {
	var n int
	if err := a.db.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&n); err != nil {
		return false, err
	}
	return n > 0, nil
}

func (a *App) CreateUser(username, hash string) (*User, error) {
	now := nowMs()
	res, err := a.db.Exec(`INSERT INTO users(username,password_hash,role,created_at) VALUES(?,?,?,?)`, username, hash, "admin", now)
	if err != nil {
		return nil, err
	}
	id, _ := res.LastInsertId()
	return &User{ID: id, Username: username, PasswordHash: hash, Role: "admin", CreatedAt: now}, nil
}

func (a *App) GetUserByName(username string) (*User, error) {
	u := &User{}
	err := a.db.QueryRow(`SELECT id,username,password_hash,role,created_at,last_login_at FROM users WHERE username=?`, username).
		Scan(&u.ID, &u.Username, &u.PasswordHash, &u.Role, &u.CreatedAt, &u.LastLoginAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return u, nil
}

func (a *App) GetUserByID(id int64) (*User, error) {
	u := &User{}
	err := a.db.QueryRow(`SELECT id,username,password_hash,role,created_at,last_login_at FROM users WHERE id=?`, id).
		Scan(&u.ID, &u.Username, &u.PasswordHash, &u.Role, &u.CreatedAt, &u.LastLoginAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return u, err
}

func (a *App) UpdateUserPassword(id int64, hash string) error {
	_, err := a.db.Exec(`UPDATE users SET password_hash=? WHERE id=?`, hash, id)
	if err == nil {
		a.invalidateAllSessions()
	}
	return err
}

func (a *App) TouchUserLogin(id int64) {
	a.db.Exec(`UPDATE users SET last_login_at=? WHERE id=?`, nowMs(), id)
}

// ---------- 会话 ----------

func (a *App) invalidateAllSessions() {
	a.sessMu.Lock()
	a.sessMap = map[string]cachedSession{}
	a.sessMu.Unlock()
}

func (a *App) InsertSession(s *Session) error {
	_, err := a.db.Exec(`INSERT INTO sessions(user_id,token_hash,created_at,expires_at,ip,ua) VALUES(?,?,?,?,?,?)`,
		s.UserID, s.TokenHash, s.CreatedAt, s.ExpiresAt, s.IP, s.UA)
	return err
}

func (a *App) SessionUser(hash string) (*User, error) {
	now := nowMs()
	a.sessMu.RLock()
	if cs, ok := a.sessMap[hash]; ok && now-cs.cachedAt < 30000 {
		if cs.expiresAt >= now {
			u := *cs.user
			a.sessMu.RUnlock()
			return &u, nil
		}
	}
	a.sessMu.RUnlock()

	u := &User{}
	var expires int64
	err := a.db.QueryRow(`SELECT u.id,u.username,u.password_hash,u.role,u.created_at,u.last_login_at,s.expires_at
		FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=?`, hash).
		Scan(&u.ID, &u.Username, &u.PasswordHash, &u.Role, &u.CreatedAt, &u.LastLoginAt, &expires)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if expires < now {
		a.db.Exec(`DELETE FROM sessions WHERE token_hash=?`, hash)
		a.sessMu.Lock()
		delete(a.sessMap, hash)
		a.sessMu.Unlock()
		return nil, nil
	}
	a.sessMu.Lock()
	if a.sessMap == nil {
		a.sessMap = map[string]cachedSession{}
	}
	cp := *u
	a.sessMap[hash] = cachedSession{user: &cp, expiresAt: expires, cachedAt: now}
	a.sessMu.Unlock()
	return u, nil
}

func (a *App) DeleteSession(hash string) {
	a.sessMu.Lock()
	delete(a.sessMap, hash)
	a.sessMu.Unlock()
	a.db.Exec(`DELETE FROM sessions WHERE token_hash=?`, hash)
}

func (a *App) DeleteUserSessions(userID int64) {
	a.invalidateAllSessions()
	a.db.Exec(`DELETE FROM sessions WHERE user_id=?`, userID)
}

func (a *App) CleanupSessions() {
	a.invalidateAllSessions()
	a.db.Exec(`DELETE FROM sessions WHERE expires_at < ?`, nowMs())
}

// ---------- 渠道 ----------

const channelCols = `id,name,type,base_url,api_key,api_version,models,model_mapping,extra_headers,weight,priority,timeout,enabled,last_error,last_used_at,created_at,updated_at`

func scanChannel(sc interface{ Scan(...any) error }) (*Channel, error) {
	c := &Channel{}
	var enabled int
	err := sc.Scan(&c.ID, &c.Name, &c.Type, &c.BaseURL, &c.APIKey, &c.APIVersion, &c.Models, &c.ModelMapping,
		&c.ExtraHeaders, &c.Weight, &c.Priority, &c.Timeout, &enabled, &c.LastError, &c.LastUsedAt, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		return nil, err
	}
	c.Enabled = enabled == 1
	return c, nil
}

type channelSnapshot struct {
	all          []*Channel
	byModelExact map[string][]*Channel
	wildcard     []*Channel
}

func prepareChannel(c *Channel) {
	c.cleanBaseURL = strings.TrimRight(c.BaseURL, "/")
	c.cleanAzureBase = strings.TrimSuffix(c.cleanBaseURL, "/openai")
	c.isV1Base = strings.HasSuffix(c.cleanBaseURL, "/v1")

	c.parsedModels = splitModels(c.Models)
	c.parsedKeys = splitKeys(c.APIKey)
	if c.ModelMapping != "" {
		var m map[string]string
		if json.Unmarshal([]byte(c.ModelMapping), &m) == nil && len(m) > 0 {
			c.parsedMap = m
			keys := make([]string, 0, len(m))
			for k := range m {
				keys = append(keys, k)
			}
			c.parsedMapKeys = keys
		}
	}
	if c.ExtraHeaders != "" {
		var h map[string]string
		if json.Unmarshal([]byte(c.ExtraHeaders), &h) == nil && len(h) > 0 {
			canon := make(map[string]string, len(h))
			for k, v := range h {
				if strings.EqualFold(k, "Host") {
					canon["Host"] = v
				} else {
					canon[http.CanonicalHeaderKey(k)] = v
				}
			}
			c.parsedHeaders = canon
		}
	}

	exact := make(map[string]struct{}, len(c.parsedModels)+len(c.parsedMapKeys))
	var prefixes []string
	for _, p := range c.parsedModels {
		if p == "" {
			continue
		}
		if p == "*" {
			c.acceptsAll = true
		} else if strings.HasSuffix(p, "*") {
			prefixes = append(prefixes, strings.TrimSuffix(p, "*"))
		} else {
			exact[p] = struct{}{}
		}
	}
	for _, k := range c.parsedMapKeys {
		if k != "" {
			exact[k] = struct{}{}
		}
	}
	if len(c.parsedModels) == 0 && len(c.parsedMapKeys) == 0 {
		c.acceptsAll = true
	}
	c.exactModels = exact
	c.prefixModels = prefixes
}

func (a *App) cachedChannelSnapshot() (*channelSnapshot, error) {
	if p := a.chCache.Load(); p != nil {
		return p, nil
	}
	a.chLoadMu.Lock()
	defer a.chLoadMu.Unlock()
	if p := a.chCache.Load(); p != nil {
		return p, nil
	}
	list, err := a.ListChannels(true)
	if err != nil {
		return nil, err
	}
	snap := &channelSnapshot{
		all:          list,
		byModelExact: make(map[string][]*Channel),
	}
	for _, c := range list {
		prepareChannel(c)
		if c.acceptsAll || len(c.prefixModels) > 0 {
			snap.wildcard = append(snap.wildcard, c)
		} else {
			for m := range c.exactModels {
				snap.byModelExact[m] = append(snap.byModelExact[m], c)
			}
		}
	}
	a.chCache.Store(snap)
	return snap, nil
}

func (a *App) cachedEnabledChannels() ([]*Channel, error) {
	snap, err := a.cachedChannelSnapshot()
	if err != nil {
		return nil, err
	}
	return snap.all, nil
}

func (a *App) invalidateChannelCache() {
	a.chCache.Store(nil)
	a.modelsJSON.Store(nil)
}

func (a *App) ListChannels(onlyEnabled bool) ([]*Channel, error) {
	q := `SELECT ` + channelCols + ` FROM channels`
	if onlyEnabled {
		q += ` WHERE enabled=1`
	}
	q += ` ORDER BY priority DESC, id ASC`
	rows, err := a.db.Query(q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []*Channel
	for rows.Next() {
		c, err := scanChannel(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (a *App) GetChannel(id int64) (*Channel, error) {
	c, err := scanChannel(a.db.QueryRow(`SELECT `+channelCols+` FROM channels WHERE id=?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return c, err
}

func (a *App) SaveChannel(c *Channel) (*Channel, error) {
	now := nowMs()
	if c.Weight <= 0 {
		c.Weight = 1
	}
	if c.Type == "" {
		c.Type = "openai"
	}
	if c.Timeout < 0 {
		c.Timeout = 0
	}
	if c.ID == 0 {
		res, err := a.db.Exec(`INSERT INTO channels(name,type,base_url,api_key,api_version,models,model_mapping,extra_headers,weight,priority,timeout,enabled,created_at,updated_at)
			VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
			c.Name, c.Type, strings.TrimRight(c.BaseURL, "/"), c.APIKey, c.APIVersion, c.Models, c.ModelMapping, c.ExtraHeaders,
			c.Weight, c.Priority, c.Timeout, b2i(c.Enabled), now, now)
		if err != nil {
			return nil, err
		}
		c.ID, _ = res.LastInsertId()
		c.CreatedAt, c.UpdatedAt = now, now
		a.invalidateChannelCache()
		return c, nil
	}
	_, err := a.db.Exec(`UPDATE channels SET name=?,type=?,base_url=?,api_key=?,api_version=?,models=?,model_mapping=?,extra_headers=?,weight=?,priority=?,timeout=?,enabled=?,updated_at=? WHERE id=?`,
		c.Name, c.Type, strings.TrimRight(c.BaseURL, "/"), c.APIKey, c.APIVersion, c.Models, c.ModelMapping, c.ExtraHeaders,
		c.Weight, c.Priority, c.Timeout, b2i(c.Enabled), now, c.ID)
	if err != nil {
		return nil, err
	}
	c.UpdatedAt = now
	a.clearChannelCooldown(c.ID)
	a.invalidateChannelCache()
	return c, nil
}

func (a *App) DeleteChannel(id int64) error {
	_, err := a.db.Exec(`DELETE FROM channels WHERE id=?`, id)
	if err == nil {
		a.invalidateChannelCache()
	}
	return err
}

func (a *App) MarkChannelError(id int64, msg string) {
	now := nowMs()
	if v, ok := a.chErrMu.Load(id); ok {
		if prev, _ := v.(int64); prev > 0 && now-prev < 2000 {
			return
		}
	}
	a.chErrMu.Store(id, now)
	a.chOKMu.Store(id, int64(0))
	msg = truncate(msg, 500)
	go func() {
		_, _ = a.db.Exec(`UPDATE channels SET last_error=?, last_used_at=? WHERE id=?`, msg, now, id)
	}()
}

func (a *App) MarkChannelOK(id int64) {
	a.clearChannelCooldown(id)
	now := nowMs()
	if v, ok := a.chOKMu.Load(id); ok {
		if prev, _ := v.(int64); prev > 0 && now-prev < 5000 {
			return
		}
	}
	a.chOKMu.Store(id, now)
	a.chErrMu.Store(id, int64(0))
	go func() {
		_, _ = a.db.Exec(`UPDATE channels SET last_error='', last_used_at=? WHERE id=?`, now, id)
	}()
}

func (a *App) ToggleChannel(id int64, enabled bool) error {
	_, err := a.db.Exec(`UPDATE channels SET enabled=?, updated_at=? WHERE id=?`, b2i(enabled), nowMs(), id)
	if err == nil {
		a.invalidateChannelCache()
	}
	return err
}

// ---------- 令牌 ----------

const tokenCols = `id,name,key,quota,used_quota,expires_at,allowed_models,rate_limit,enabled,note,created_at,last_used_at`

func scanToken(sc interface{ Scan(...any) error }) (*Token, error) {
	t := &Token{}
	var enabled int
	err := sc.Scan(&t.ID, &t.Name, &t.Key, &t.Quota, &t.UsedQuota, &t.ExpiresAt, &t.AllowedModels,
		&t.RateLimit, &enabled, &t.Note, &t.CreatedAt, &t.LastUsedAt)
	if err != nil {
		return nil, err
	}
	t.Enabled = enabled == 1
	return t, nil
}

func prepareToken(t *Token) {
	if t.AllowedModels != "" {
		t.parsedAllowed = splitModels(t.AllowedModels)
	}
}

func (a *App) ListTokens() ([]*Token, error) {
	rows, err := a.db.Query(`SELECT ` + tokenCols + ` FROM tokens ORDER BY id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []*Token
	for rows.Next() {
		t, err := scanToken(rows)
		if err != nil {
			return nil, err
		}
		if v, ok := a.tokUsage.Load(t.ID); ok {
			t.UsedQuota += v.(*usageAcc).pending.Load()
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

func (a *App) GetToken(id int64) (*Token, error) {
	t, err := scanToken(a.db.QueryRow(`SELECT `+tokenCols+` FROM tokens WHERE id=?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err == nil && t != nil {
		if v, ok := a.tokUsage.Load(t.ID); ok {
			t.UsedQuota += v.(*usageAcc).pending.Load()
		}
	}
	return t, err
}

func (a *App) invalidateTokenCache() {
	a.tokMu.Lock()
	a.tokCache = map[string]*Token{}
	a.tokByID = map[int64]*Token{}
	a.tokMu.Unlock()
}

func (a *App) GetTokenByKey(key string) (*Token, error) {
	a.tokMu.RLock()
	if cached, ok := a.tokCache[key]; ok {
		cp := *cached
		a.tokMu.RUnlock()
		if v, ok := a.tokUsage.Load(cp.ID); ok {
			cp.UsedQuota += v.(*usageAcc).pending.Load()
		}
		return &cp, nil
	}
	a.tokMu.RUnlock()

	t, err := scanToken(a.db.QueryRow(`SELECT `+tokenCols+` FROM tokens WHERE key=?`, key))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	prepareToken(t)
	a.tokMu.Lock()
	if a.tokCache == nil {
		a.tokCache = map[string]*Token{}
	}
	if a.tokByID == nil {
		a.tokByID = map[int64]*Token{}
	}
	cp := *t
	a.tokCache[key] = &cp
	a.tokByID[cp.ID] = &cp
	a.tokMu.Unlock()

	if v, ok := a.tokUsage.Load(t.ID); ok {
		t.UsedQuota += v.(*usageAcc).pending.Load()
	}
	return t, nil
}

func (a *App) SaveToken(t *Token) (*Token, error) {
	now := nowMs()
	if t.ID == 0 {
		if t.Key == "" {
			t.Key = newAPIKey()
		}
		res, err := a.db.Exec(`INSERT INTO tokens(name,key,quota,used_quota,expires_at,allowed_models,rate_limit,enabled,note,created_at)
			VALUES(?,?,?,?,?,?,?,?,?,?)`,
			t.Name, t.Key, t.Quota, t.UsedQuota, t.ExpiresAt, t.AllowedModels, t.RateLimit, b2i(t.Enabled), t.Note, now)
		if err != nil {
			return nil, err
		}
		t.ID, _ = res.LastInsertId()
		t.CreatedAt = now
		a.invalidateTokenCache()
		return t, nil
	}
	_, err := a.db.Exec(`UPDATE tokens SET name=?,quota=?,expires_at=?,allowed_models=?,rate_limit=?,enabled=?,note=? WHERE id=?`,
		t.Name, t.Quota, t.ExpiresAt, t.AllowedModels, t.RateLimit, b2i(t.Enabled), t.Note, t.ID)
	if err != nil {
		return nil, err
	}
	a.invalidateTokenCache()
	return t, nil
}

func (a *App) DeleteToken(id int64) error {
	_, err := a.db.Exec(`DELETE FROM tokens WHERE id=?`, id)
	if err == nil {
		a.tokUsage.Delete(id)
		a.invalidateTokenCache()
	}
	return err
}

func (a *App) AddTokenUsage(id int64, tokens int) {
	now := nowMs()
	v, ok := a.tokUsage.Load(id)
	if !ok {
		v, _ = a.tokUsage.LoadOrStore(id, &usageAcc{})
	}
	acc := v.(*usageAcc)
	acc.pending.Add(int64(tokens))
	acc.lastUsed.Store(now)
}

func (a *App) flushTokenUsage() {
	type item struct {
		id       int64
		delta    int64
		lastUsed int64
	}
	var items []item

	a.tokMu.Lock()
	a.tokUsage.Range(func(k, v any) bool {
		id := k.(int64)
		acc := v.(*usageAcc)
		delta := acc.pending.Swap(0)
		if delta == 0 {
			return true
		}
		lu := acc.lastUsed.Load()
		if t, ok := a.tokByID[id]; ok {
			t.UsedQuota += delta
			if lu > t.LastUsedAt {
				t.LastUsedAt = lu
			}
		}
		items = append(items, item{id: id, delta: delta, lastUsed: lu})
		return true
	})
	a.tokMu.Unlock()

	if len(items) == 0 {
		return
	}
	if len(items) == 1 {
		it := items[0]
		_, _ = a.db.Exec(`UPDATE tokens SET used_quota=used_quota+?, last_used_at=CASE WHEN last_used_at<? THEN ? ELSE last_used_at END WHERE id=?`,
			it.delta, it.lastUsed, it.lastUsed, it.id)
		return
	}
	tx, err := a.db.Begin()
	if err != nil {
		return
	}
	stmt, err := tx.Prepare(`UPDATE tokens SET used_quota=used_quota+?, last_used_at=CASE WHEN last_used_at<? THEN ? ELSE last_used_at END WHERE id=?`)
	if err != nil {
		_ = tx.Rollback()
		return
	}
	for _, it := range items {
		_, _ = stmt.Exec(it.delta, it.lastUsed, it.lastUsed, it.id)
	}
	_ = stmt.Close()
	_ = tx.Commit()
}

func (a *App) ResetTokenUsage(id int64) error {
	if v, ok := a.tokUsage.Load(id); ok {
		v.(*usageAcc).pending.Store(0)
	}
	_, err := a.db.Exec(`UPDATE tokens SET used_quota=0 WHERE id=?`, id)
	if err == nil {
		a.invalidateTokenCache()
	}
	return err
}

func (a *App) RegenerateTokenKey(id int64) (string, error) {
	key := newAPIKey()
	_, err := a.db.Exec(`UPDATE tokens SET key=? WHERE id=?`, key, id)
	if err != nil {
		return "", err
	}
	a.invalidateTokenCache()
	return key, nil
}

func (a *App) ToggleToken(id int64, enabled bool) error {
	_, err := a.db.Exec(`UPDATE tokens SET enabled=? WHERE id=?`, b2i(enabled), id)
	if err == nil {
		a.invalidateTokenCache()
	}
	return err
}

// ---------- 日志 ----------

const insertLogSQL = `INSERT INTO logs(created_at,token_id,token_name,channel_id,channel_name,model,upstream_model,
	prompt_tokens,completion_tokens,total_tokens,latency_ms,first_byte_ms,status,stream,retries,client_ip,path,error)
	VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`

const upsertDailyStatSQL = `INSERT INTO stats_daily(date,requests,tokens,errors,latency_sum,ok_count)
	VALUES(?,?,?,?,?,?)
	ON CONFLICT(date) DO UPDATE SET
		requests = requests + excluded.requests,
		tokens = tokens + excluded.tokens,
		errors = errors + excluded.errors,
		latency_sum = latency_sum + excluded.latency_sum,
		ok_count = ok_count + excluded.ok_count`

var logEntryPool = sync.Pool{
	New: func() any { return &LogEntry{} },
}

func getLogEntry() *LogEntry {
	l := logEntryPool.Get().(*LogEntry)
	*l = LogEntry{}
	return l
}

func putLogEntry(l *LogEntry) {
	*l = LogEntry{}
	logEntryPool.Put(l)
}

func (a *App) InsertLog(l *LogEntry) {
	if a.logCh != nil {
		select {
		case a.logCh <- l:
			return
		default:
		}
	}
	a.insertLogBatch([]*LogEntry{l})
}

func (a *App) logWriterLoop() {
	defer close(a.logDone)
	ticker := time.NewTicker(50 * time.Millisecond)
	defer ticker.Stop()
	batch := make([]*LogEntry, 0, 128)
	ticks := 0
	flush := func() {
		if len(batch) == 0 {
			return
		}
		a.insertLogBatch(batch)
		for i, l := range batch {
			putLogEntry(l)
			batch[i] = nil
		}
		batch = batch[:0]
	}
	for {
		select {
		case l, ok := <-a.logCh:
			if !ok {
				flush()
				a.flushTokenUsage()
				return
			}
			batch = append(batch, l)
			if len(batch) >= 128 {
				flush()
			}
		case <-ticker.C:
			flush()
			ticks++
			if ticks >= 10 { // 每 500ms 批量落盘一次 Token 用量增量
				ticks = 0
				a.flushTokenUsage()
			}
		}
	}
}

func (a *App) insertLogBatch(batch []*LogEntry) {
	type dayAgg struct {
		reqs       int
		tokens     int64
		errs       int
		latencySum int64
		okCount    int
	}
	agg := make(map[string]*dayAgg, 2)

	tx, err := a.db.Begin()
	if err != nil {
		log.Printf("开启日志事务失败: %v", err)
		return
	}
	stmt, err := tx.Prepare(insertLogSQL)
	if err != nil {
		_ = tx.Rollback()
		log.Printf("准备日志语句失败: %v", err)
		return
	}
	for _, l := range batch {
		_, _ = stmt.Exec(l.CreatedAt, l.TokenID, l.TokenName, l.ChannelID, l.ChannelName, l.Model, l.UpstreamModel,
			l.PromptTokens, l.CompletionTokens, l.TotalTokens, l.LatencyMs, l.FirstByteMs, l.Status, b2i(l.Stream),
			l.Retries, l.ClientIP, l.Path, l.Error)

		day := time.UnixMilli(l.CreatedAt).Format("2006-01-02")
		d, ok := agg[day]
		if !ok {
			d = &dayAgg{}
			agg[day] = d
		}
		d.reqs++
		d.tokens += int64(l.TotalTokens)
		if l.Status >= 400 {
			d.errs++
		} else if l.Status > 0 {
			d.latencySum += int64(l.LatencyMs)
			d.okCount++
		}
	}
	_ = stmt.Close()

	for day, d := range agg {
		_, _ = tx.Exec(upsertDailyStatSQL, day, d.reqs, d.tokens, d.errs, d.latencySum, d.okCount)
	}
	if err := tx.Commit(); err != nil {
		log.Printf("提交日志事务失败: %v", err)
	}
}

type LogQuery struct {
	Page      int
	Size      int
	TokenID   int64
	ChannelID int64
	Status    string // ok | error | ""
	Model     string
	Search    string
	From      int64
	To        int64
}

func (q LogQuery) where() (string, []any) {
	where := []string{"1=1"}
	args := []any{}
	if q.TokenID > 0 {
		where = append(where, "token_id=?")
		args = append(args, q.TokenID)
	}
	if q.ChannelID > 0 {
		where = append(where, "channel_id=?")
		args = append(args, q.ChannelID)
	}
	switch q.Status {
	case "ok":
		where = append(where, "status>0 AND status<400")
	case "error":
		where = append(where, "status>=400")
	}
	if q.Model != "" {
		where = append(where, "model=?")
		args = append(args, q.Model)
	}
	if q.Search != "" {
		where = append(where, "(model LIKE ? OR error LIKE ? OR token_name LIKE ? OR channel_name LIKE ?)")
		s := "%" + q.Search + "%"
		args = append(args, s, s, s, s)
	}
	if q.From > 0 {
		where = append(where, "created_at>=?")
		args = append(args, q.From)
	}
	if q.To > 0 {
		where = append(where, "created_at<=?")
		args = append(args, q.To)
	}
	return strings.Join(where, " AND "), args
}

const logCols = `id,created_at,token_id,token_name,channel_id,channel_name,model,upstream_model,
	prompt_tokens,completion_tokens,total_tokens,latency_ms,first_byte_ms,status,stream,retries,client_ip,path,error`

func scanLogRow(rows *sql.Rows) (*LogEntry, error) {
	l := &LogEntry{}
	var stream int
	if err := rows.Scan(&l.ID, &l.CreatedAt, &l.TokenID, &l.TokenName, &l.ChannelID, &l.ChannelName, &l.Model,
		&l.UpstreamModel, &l.PromptTokens, &l.CompletionTokens, &l.TotalTokens, &l.LatencyMs, &l.FirstByteMs,
		&l.Status, &stream, &l.Retries, &l.ClientIP, &l.Path, &l.Error); err != nil {
		return nil, err
	}
	l.Stream = stream == 1
	return l, nil
}

func (a *App) QueryLogs(q LogQuery) ([]*LogEntry, int, error) {
	if q.Page < 1 {
		q.Page = 1
	}
	if q.Size < 1 || q.Size > 200 {
		q.Size = 20
	}
	cond, args := q.where()

	var total int
	if err := a.db.QueryRow(`SELECT COUNT(*) FROM logs WHERE `+cond, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	args = append(args, q.Size, (q.Page-1)*q.Size)
	rows, err := a.db.Query(`SELECT `+logCols+` FROM logs WHERE `+cond+` ORDER BY id DESC LIMIT ? OFFSET ?`, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []*LogEntry{}
	for rows.Next() {
		l, err := scanLogRow(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, l)
	}
	return out, total, rows.Err()
}

// ExportLogs 按条件导出（最多 limit 条），供 CSV 下载
func (a *App) ExportLogs(q LogQuery, limit int) ([]*LogEntry, error) {
	if limit <= 0 || limit > 50000 {
		limit = 20000
	}
	cond, args := q.where()
	args = append(args, limit)
	rows, err := a.db.Query(`SELECT `+logCols+` FROM logs WHERE `+cond+` ORDER BY id DESC LIMIT ?`, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*LogEntry{}
	for rows.Next() {
		l, err := scanLogRow(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, l)
	}
	return out, rows.Err()
}

// RecentErrors 最近若干条失败调用
func (a *App) RecentErrors(limit int) []*LogEntry {
	if limit <= 0 {
		limit = 5
	}
	rows, err := a.db.Query(`SELECT `+logCols+` FROM logs WHERE status>=400 ORDER BY id DESC LIMIT ?`, limit)
	if err != nil {
		return []*LogEntry{}
	}
	defer rows.Close()
	out := []*LogEntry{}
	for rows.Next() {
		if l, err := scanLogRow(rows); err == nil {
			out = append(out, l)
		}
	}
	return out
}

func (a *App) DeleteLogsBefore(ts int64) (int64, error) {
	res, err := a.db.Exec(`DELETE FROM logs WHERE created_at < ?`, ts)
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}

func (a *App) ClearLogs() error {
	tx, err := a.db.Begin()
	if err != nil {
		return err
	}
	if _, err := tx.Exec(`DELETE FROM logs`); err != nil {
		_ = tx.Rollback()
		return err
	}
	if _, err := tx.Exec(`DELETE FROM stats_daily`); err != nil {
		_ = tx.Rollback()
		return err
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	a.invalidateStatsCache()
	return nil
}

func (a *App) DistinctLogModels(limit int) []string {
	if limit <= 0 {
		limit = 50
	}
	rows, err := a.db.Query(`SELECT model FROM logs
		WHERE id > (SELECT COALESCE(MAX(id),0) - 20000 FROM logs) AND model!=''
		GROUP BY model ORDER BY MAX(id) DESC LIMIT ?`, limit)
	if err != nil {
		return []string{}
	}
	defer rows.Close()
	out := []string{}
	for rows.Next() {
		var m string
		if rows.Scan(&m) == nil && m != "" {
			out = append(out, m)
		}
	}
	return out
}

// ---------- 统计 ----------

type DayStat struct {
	Date     string `json:"date"`
	Requests int    `json:"requests"`
	Tokens   int64  `json:"tokens"`
	Errors   int    `json:"errors"`
}

type Summary struct {
	Requests   int   `json:"requests"`
	Tokens     int64 `json:"tokens"`
	Errors     int   `json:"errors"`
	AvgLatency int   `json:"avg_latency"`
}

type Breakdown struct {
	Name     string `json:"name"`
	Requests int    `json:"requests"`
	Tokens   int64  `json:"tokens"`
}

type StatsResult struct {
	Today        Summary         `json:"today"`
	Yesterday    Summary         `json:"yesterday"`
	Total        Summary         `json:"total"`
	Daily        []DayStat       `json:"daily"`
	Hourly       []HourStat      `json:"hourly"`
	Models       []Breakdown     `json:"models"`
	Channels     []Breakdown     `json:"channels"`
	Tokens       []Breakdown     `json:"tokens"`
	ChannelsN    int             `json:"channel_count"`
	ChannelsOn   int             `json:"channel_enabled"`
	TokensN      int             `json:"token_count"`
	TokensOn     int             `json:"token_enabled"`
	Health       []ChannelHealth `json:"health"`
	RecentErrors []*LogEntry     `json:"recent_errors"`
}

type HourStat struct {
	Hour     string `json:"hour"`
	Label    string `json:"label"`
	Requests int    `json:"requests"`
	Tokens   int64  `json:"tokens"`
	Errors   int    `json:"errors"`
}

type ChannelHealth struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Type        string `json:"type"`
	Enabled     bool   `json:"enabled"`
	CoolingDown bool   `json:"cooling_down"`
	LastError   string `json:"last_error"`
	LastUsedAt  int64  `json:"last_used_at"`
	Requests    int    `json:"requests"`
	Errors      int    `json:"errors"`
}

func (a *App) queryAllSummaries(todayDate, yDate string) (today, yesterday, total Summary) {
	var tLat, yLat, totLat int64
	var tOk, yOk, totOk int64
	q := `SELECT
		COALESCE(SUM(CASE WHEN date=? THEN requests ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN tokens ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN errors ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN latency_sum ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN ok_count ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN requests ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN tokens ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN errors ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN latency_sum ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN date=? THEN ok_count ELSE 0 END),0),
		COALESCE(SUM(requests),0),
		COALESCE(SUM(tokens),0),
		COALESCE(SUM(errors),0),
		COALESCE(SUM(latency_sum),0),
		COALESCE(SUM(ok_count),0)
		FROM stats_daily`
	_ = a.db.QueryRow(q,
		todayDate, todayDate, todayDate, todayDate, todayDate,
		yDate, yDate, yDate, yDate, yDate,
	).Scan(
		&today.Requests, &today.Tokens, &today.Errors, &tLat, &tOk,
		&yesterday.Requests, &yesterday.Tokens, &yesterday.Errors, &yLat, &yOk,
		&total.Requests, &total.Tokens, &total.Errors, &totLat, &totOk,
	)
	if tOk > 0 {
		today.AvgLatency = int((tLat + tOk/2) / tOk)
	}
	if yOk > 0 {
		yesterday.AvgLatency = int((yLat + yOk/2) / yOk)
	}
	if totOk > 0 {
		total.AvgLatency = int((totLat + totOk/2) / totOk)
	}
	return
}

func (a *App) invalidateStatsCache() {
	a.statsMu.Lock()
	a.statsCache = nil
	a.statsAt = 0
	a.statsMu.Unlock()
}

func topBreakdowns(m map[string]*Breakdown, limit int) []Breakdown {
	if len(m) == 0 {
		return []Breakdown{}
	}
	out := make([]Breakdown, 0, len(m))
	for _, v := range m {
		out = append(out, *v)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Requests != out[j].Requests {
			return out[i].Requests > out[j].Requests
		}
		if out[i].Tokens != out[j].Tokens {
			return out[i].Tokens > out[j].Tokens
		}
		return out[i].Name < out[j].Name
	})
	if len(out) > limit {
		out = out[:limit]
	}
	return out
}

func (a *App) Stats() (*StatsResult, error) {
	nowMsVal := nowMs()
	a.statsMu.Lock()
	if a.statsCache != nil && nowMsVal-a.statsAt < 2000 {
		cached := a.statsCache
		a.statsMu.Unlock()
		return cached, nil
	}
	defer a.statsMu.Unlock()

	now := time.Now()
	todayTime := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	todayDate := todayTime.Format("2006-01-02")
	yDate := todayTime.AddDate(0, 0, -1).Format("2006-01-02")
	weekStart := todayTime.AddDate(0, 0, -6).UnixMilli()
	weekStartDate := todayTime.AddDate(0, 0, -6).Format("2006-01-02")
	hourStart := now.UnixMilli() - 23*3600000
	base := time.UnixMilli(hourStart).Truncate(time.Hour)
	baseMs := base.UnixMilli()

	tod, yest, tot := a.queryAllSummaries(todayDate, yDate)
	res := &StatsResult{
		Today:        tod,
		Yesterday:    yest,
		Total:        tot,
		Daily:        make([]DayStat, 0, 7),
		Hourly:       make([]HourStat, 24),
		Health:       []ChannelHealth{},
		RecentErrors: a.RecentErrors(6),
	}
	for i := 0; i < 24; i++ {
		t := base.Add(time.Duration(i) * time.Hour)
		res.Hourly[i] = HourStat{
			Hour:  t.Format("2006-01-02 15"),
			Label: t.Format("15:04"),
		}
	}

	rows, err := a.db.Query(`SELECT date, requests, tokens, errors FROM stats_daily WHERE date>=? ORDER BY date`, weekStartDate)
	if err != nil {
		return nil, err
	}
	byDay := map[string]DayStat{}
	for rows.Next() {
		var d DayStat
		if err := rows.Scan(&d.Date, &d.Requests, &d.Tokens, &d.Errors); err == nil {
			byDay[d.Date] = d
		}
	}
	rows.Close()
	for i := 0; i < 7; i++ {
		t := time.UnixMilli(weekStart).AddDate(0, 0, i)
		key := t.Format("2006-01-02")
		if d, ok := byDay[key]; ok {
			res.Daily = append(res.Daily, d)
		} else {
			res.Daily = append(res.Daily, DayStat{Date: key})
		}
	}

	// 单次扫描近 7 天日志，同时聚合 24 小时曲线、模型/渠道/令牌排行及渠道健康度
	minScanStart := weekStart
	if baseMs < minScanStart {
		minScanStart = baseMs
	}
	lrows, err := a.db.Query(`SELECT created_at, channel_id, channel_name, token_name, model, total_tokens, status FROM logs WHERE created_at>=?`, minScanStart)
	if err != nil {
		return nil, err
	}
	modelMap := map[string]*Breakdown{}
	chMap := map[string]*Breakdown{}
	tokMap := map[string]*Breakdown{}
	chReq := map[int64]int{}
	chErr := map[int64]int{}

	addBreakdown := func(dst map[string]*Breakdown, name string, tokens int64) {
		b, ok := dst[name]
		if !ok {
			b = &Breakdown{Name: name}
			dst[name] = b
		}
		b.Requests++
		b.Tokens += tokens
	}

	for lrows.Next() {
		var createdAt, chID int64
		var chName, tokName, model string
		var totalTok, status int
		if err := lrows.Scan(&createdAt, &chID, &chName, &tokName, &model, &totalTok, &status); err != nil {
			continue
		}
		tok64 := int64(totalTok)
		if createdAt >= baseMs {
			if idx := int((createdAt - baseMs) / 3600000); idx >= 0 && idx < 24 {
				res.Hourly[idx].Requests++
				res.Hourly[idx].Tokens += tok64
				if status >= 400 {
					res.Hourly[idx].Errors++
				}
			}
		}
		if createdAt >= weekStart {
			if model == "" {
				model = "unknown"
			}
			if chName == "" {
				chName = "—"
			}
			if tokName == "" {
				tokName = "—"
			}
			addBreakdown(modelMap, model, tok64)
			addBreakdown(chMap, chName, tok64)
			addBreakdown(tokMap, tokName, tok64)
			if chID > 0 {
				chReq[chID]++
				if status >= 400 {
					chErr[chID]++
				}
			}
		}
	}
	lrows.Close()

	res.Models = topBreakdowns(modelMap, 8)
	res.Channels = topBreakdowns(chMap, 8)
	res.Tokens = topBreakdowns(tokMap, 8)

	_ = a.db.QueryRow(`SELECT COUNT(*), COALESCE(SUM(enabled),0) FROM channels`).Scan(&res.ChannelsN, &res.ChannelsOn)
	_ = a.db.QueryRow(`SELECT COUNT(*), COALESCE(SUM(enabled),0) FROM tokens`).Scan(&res.TokensN, &res.TokensOn)

	chRows, err := a.db.Query(`SELECT id, name, type, enabled, last_error, last_used_at FROM channels ORDER BY priority DESC, id ASC`)
	if err != nil {
		return nil, err
	}
	defer chRows.Close()
	for chRows.Next() {
		var ch ChannelHealth
		var enabled int
		if err := chRows.Scan(&ch.ID, &ch.Name, &ch.Type, &enabled, &ch.LastError, &ch.LastUsedAt); err == nil {
			ch.Enabled = enabled == 1
			ch.CoolingDown = a.isChannelCooling(ch.ID)
			ch.Requests = chReq[ch.ID]
			ch.Errors = chErr[ch.ID]
			res.Health = append(res.Health, ch)
		}
	}

	a.statsCache = res
	a.statsAt = nowMsVal
	return res, nil
}

// ---------- 小工具 ----------

func nowMs() int64 { return time.Now().UnixMilli() }

func b2i(b bool) int {
	if b {
		return 1
	}
	return 0
}
