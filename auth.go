package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"
)

const sessionCookie = "gw_session"

type ctxKey string

const userKey ctxKey = "user"

// ---------- 密码 ----------

func hashPassword(pw string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(pw), 12)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

func checkPassword(hash, pw string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(pw)) == nil
}

func strongEnough(pw string) string {
	if len(pw) < 8 {
		return "密码至少 8 位"
	}
	if len(pw) > 200 {
		return "密码过长"
	}
	return ""
}

// ---------- 随机串 ----------

func randomHex(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic("随机数生成失败: " + err.Error())
	}
	return hex.EncodeToString(b)
}

func newAPIKey() string { return "sk-" + randomHex(24) }

func hashToken(t string) string {
	sum := sha256.Sum256([]byte(t))
	return hex.EncodeToString(sum[:])
}

func constEq(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

// ---------- 会话 ----------

func (a *App) sessionTTL() time.Duration {
	h := a.SettingInt("session_ttl_hours", 168)
	if h < 1 {
		h = 168
	}
	return time.Duration(h) * time.Hour
}

func (a *App) issueSession(w http.ResponseWriter, r *http.Request, userID int64) (string, error) {
	token := randomHex(32)
	now := time.Now()
	ttl := a.sessionTTL()
	s := &Session{
		UserID:    userID,
		TokenHash: hashToken(token),
		CreatedAt: now.UnixMilli(),
		ExpiresAt: now.Add(ttl).UnixMilli(),
		IP:        clientIP(r),
		UA:        truncate(r.UserAgent(), 200),
	}
	if err := a.InsertSession(s); err != nil {
		return "", err
	}
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   isHTTPS(r),
		MaxAge:   int(ttl.Seconds()),
	})
	return token, nil
}

func isHTTPS(r *http.Request) bool {
	if r.TLS != nil {
		return true
	}
	if p := r.Header.Get("X-Forwarded-Proto"); p != "" {
		first, _, _ := strings.Cut(p, ",")
		return strings.EqualFold(strings.TrimSpace(first), "https")
	}
	return false
}

func sessionToken(r *http.Request) string {
	if c, err := r.Cookie(sessionCookie); err == nil && c.Value != "" {
		return c.Value
	}
	// 便于脚本调用：Authorization: Bearer <session token>（非 sk- 开头）
	if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
		t := strings.TrimSpace(strings.TrimPrefix(h, "Bearer "))
		if t != "" && !strings.HasPrefix(t, "sk-") {
			return t
		}
	}
	if t := r.Header.Get("X-Session-Token"); t != "" {
		return t
	}
	return ""
}

func (a *App) currentUser(r *http.Request) *User {
	t := sessionToken(r)
	if t == "" {
		return nil
	}
	u, err := a.SessionUser(hashToken(t))
	if err != nil {
		return nil
	}
	return u
}

func (a *App) authed(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// 简单的 CSRF 防护：跨站来源的写操作直接拒绝
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			if origin := r.Header.Get("Origin"); origin != "" {
				if u, err := url.Parse(origin); err != nil || !strings.EqualFold(u.Host, r.Host) {
					apiErr(w, http.StatusForbidden, "跨站请求被拒绝")
					return
				}
			}
		}
		u := a.currentUser(r)
		if u == nil {
			apiErr(w, http.StatusUnauthorized, "未登录或会话已过期")
			return
		}
		ctx := context.WithValue(r.Context(), userKey, u)
		next(w, r.WithContext(ctx))
	}
}

func userFrom(r *http.Request) *User {
	if u, ok := r.Context().Value(userKey).(*User); ok {
		return u
	}
	return nil
}

// ---------- 登录限速（防爆破） ----------

type attemptBucket struct {
	count int
	reset time.Time
}

var (
	attemptMu  sync.Mutex
	attemptMap = map[string]*attemptBucket{}
)

func loginAllowed(ip string) bool {
	attemptMu.Lock()
	defer attemptMu.Unlock()
	b, ok := attemptMap[ip]
	if !ok || time.Now().After(b.reset) {
		attemptMap[ip] = &attemptBucket{count: 1, reset: time.Now().Add(5 * time.Minute)}
		return true
	}
	b.count++
	return b.count <= 10
}

func resetAttempts(ip string) {
	attemptMu.Lock()
	delete(attemptMap, ip)
	attemptMu.Unlock()
}

func gcLoginAttempts() {
	now := time.Now()
	attemptMu.Lock()
	for ip, b := range attemptMap {
		if now.After(b.reset) {
			delete(attemptMap, ip)
		}
	}
	attemptMu.Unlock()
}

// ---------- 处理函数 ----------

func (a *App) handleStatus(w http.ResponseWriter, r *http.Request) {
	init, err := a.IsInitialized()
	if err != nil {
		apiErr(w, 500, "读取状态失败")
		return
	}
	writeJSON(w, 200, map[string]any{
		"initialized": init,
		"site_name":   a.Setting("site_name"),
		"version":     version,
		"user":        a.currentUser(r),
	})
}

func (a *App) handleSetup(w http.ResponseWriter, r *http.Request) {
	init, err := a.IsInitialized()
	if err != nil {
		apiErr(w, 500, "读取状态失败")
		return
	}
	if init {
		apiErr(w, http.StatusForbidden, "系统已初始化，请直接登录")
		return
	}
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
		SiteName string `json:"site_name"`
	}
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	if len(req.Username) < 3 || len(req.Username) > 32 {
		apiErr(w, 400, "用户名长度需在 3-32 个字符之间")
		return
	}
	if msg := strongEnough(req.Password); msg != "" {
		apiErr(w, 400, msg)
		return
	}
	hash, err := hashPassword(req.Password)
	if err != nil {
		apiErr(w, 500, "密码加密失败")
		return
	}
	u, err := a.CreateUser(req.Username, hash)
	if err != nil {
		apiErr(w, 500, "创建账号失败："+err.Error())
		return
	}
	if name := strings.TrimSpace(req.SiteName); name != "" {
		_ = a.SetSetting("site_name", truncate(name, 40))
	}
	if _, err := a.issueSession(w, r, u.ID); err != nil {
		apiErr(w, 500, "创建会话失败")
		return
	}
	a.TouchUserLogin(u.ID)
	writeJSON(w, 200, map[string]any{"ok": true, "user": u})
}

func (a *App) handleLogin(w http.ResponseWriter, r *http.Request) {
	ip := clientIP(r)
	if !loginAllowed(ip) {
		apiErr(w, http.StatusTooManyRequests, "尝试次数过多，请 5 分钟后再试")
		return
	}
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	u, err := a.GetUserByName(strings.TrimSpace(req.Username))
	if err != nil {
		apiErr(w, 500, "查询账号失败")
		return
	}
	if u == nil || !checkPassword(u.PasswordHash, req.Password) {
		apiErr(w, http.StatusUnauthorized, "用户名或密码错误")
		return
	}
	resetAttempts(ip)
	if _, err := a.issueSession(w, r, u.ID); err != nil {
		apiErr(w, 500, "创建会话失败")
		return
	}
	a.TouchUserLogin(u.ID)
	writeJSON(w, 200, map[string]any{"ok": true, "user": u})
}

func (a *App) handleLogout(w http.ResponseWriter, r *http.Request) {
	if t := sessionToken(r); t != "" {
		a.DeleteSession(hashToken(t))
	}
	http.SetCookie(w, &http.Cookie{
		Name: sessionCookie, Value: "", Path: "/", HttpOnly: true,
		SameSite: http.SameSiteLaxMode, MaxAge: -1, Secure: isHTTPS(r),
	})
	writeJSON(w, 200, map[string]any{"ok": true})
}

func (a *App) handleMe(w http.ResponseWriter, r *http.Request) {
	u := a.currentUser(r)
	if u == nil {
		apiErr(w, http.StatusUnauthorized, "未登录")
		return
	}
	writeJSON(w, 200, map[string]any{"user": u, "site_name": a.Setting("site_name"), "version": version})
}

func (a *App) handleChangePassword(w http.ResponseWriter, r *http.Request) {
	u := userFrom(r)
	var req struct {
		OldPassword string `json:"old_password"`
		NewPassword string `json:"new_password"`
	}
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	if !checkPassword(u.PasswordHash, req.OldPassword) {
		apiErr(w, 400, "原密码不正确")
		return
	}
	if msg := strongEnough(req.NewPassword); msg != "" {
		apiErr(w, 400, msg)
		return
	}
	hash, err := hashPassword(req.NewPassword)
	if err != nil {
		apiErr(w, 500, "密码加密失败")
		return
	}
	if err := a.UpdateUserPassword(u.ID, hash); err != nil {
		apiErr(w, 500, "更新密码失败")
		return
	}
	// 密码变更后让其他会话失效，并给当前浏览器续一个新会话
	a.DeleteUserSessions(u.ID)
	if _, err := a.issueSession(w, r, u.ID); err != nil {
		apiErr(w, 500, "更新会话失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true})
}

// truncate 按 rune 截断，避免把中文等多字节字符从中间切断产生乱码（零分配快速路径）。
func truncate(s string, n int) string {
	if n <= 0 {
		return ""
	}
	if len(s) <= n {
		return s
	}
	count := 0
	for i := 0; i < len(s); {
		if count == n {
			return s[:i]
		}
		_, size := utf8.DecodeRuneInString(s[i:])
		i += size
		count++
	}
	return s
}
