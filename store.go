package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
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

	parsedModels  []string
	parsedMap     map[string]string
	parsedMapKeys []string
	parsedKeys    []string
	parsedHeaders map[string]string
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
	dsn := fmt.Sprintf("file:%s?_pragma=busy_timeout(10000)&_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(1)", dir+"/gateway.db")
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
	return nil
}

// ---------- 设置 ----------

func (a *App) loadSettings() {
	a.setMu.Lock()
	defer a.setMu.Unlock()
	rows, err := a.db.Query(`SELECT key, value FROM settings`)
	if err != nil {
		log.Printf("读取设置失败: %v", err)
		return
	}
	defer rows.Close()
	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err == nil {
			a.settings[k] = v
		}
	}
	for k, v := range defaultSettings {
		if _, ok := a.settings[k]; !ok {
			a.settings[k] = v
			a.db.Exec(`INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)`, k, v)
		}
	}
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
}

func (a *App) Setting(key string) string {
	a.setMu.RLock()
	defer a.setMu.RUnlock()
	if v, ok := a.settings[key]; ok {
		return v
	}
	return defaultSettings[key]
}

func (a *App) SettingInt(key string, def int) int {
	v := a.Setting(key)
	var n int
	if _, err := fmt.Sscanf(v, "%d", &n); err != nil {
		return def
	}
	return n
}

func (a *App) SetSetting(key, value string) error {
	if _, err := a.db.Exec(`INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, key, value); err != nil {
		return err
	}
	a.setMu.Lock()
	a.settings[key] = value
	a.setMu.Unlock()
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
	return err
}

func (a *App) TouchUserLogin(id int64) {
	a.db.Exec(`UPDATE users SET last_login_at=? WHERE id=?`, nowMs(), id)
}

// ---------- 会话 ----------

func (a *App) InsertSession(s *Session) error {
	_, err := a.db.Exec(`INSERT INTO sessions(user_id,token_hash,created_at,expires_at,ip,ua) VALUES(?,?,?,?,?,?)`,
		s.UserID, s.TokenHash, s.CreatedAt, s.ExpiresAt, s.IP, s.UA)
	return err
}

func (a *App) SessionUser(hash string) (*User, error) {
	var userID int64
	var expires int64
	err := a.db.QueryRow(`SELECT user_id,expires_at FROM sessions WHERE token_hash=?`, hash).Scan(&userID, &expires)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if expires < nowMs() {
		a.db.Exec(`DELETE FROM sessions WHERE token_hash=?`, hash)
		return nil, nil
	}
	return a.GetUserByID(userID)
}

func (a *App) DeleteSession(hash string) {
	a.db.Exec(`DELETE FROM sessions WHERE token_hash=?`, hash)
}

func (a *App) DeleteUserSessions(userID int64) {
	a.db.Exec(`DELETE FROM sessions WHERE user_id=?`, userID)
}

func (a *App) CleanupSessions() {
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

func prepareChannel(c *Channel) {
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
			c.parsedHeaders = h
		}
	}
}

func (a *App) cachedEnabledChannels() ([]*Channel, error) {
	if p := a.chCache.Load(); p != nil {
		return *p, nil
	}
	list, err := a.ListChannels(true)
	if err != nil {
		return nil, err
	}
	for _, c := range list {
		prepareChannel(c)
	}
	a.chCache.Store(&list)
	return list, nil
}

func (a *App) invalidateChannelCache() {
	a.chCache.Store(nil)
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
	msg = truncate(msg, 500)
	a.chOKMu.Store(id, int64(0))
	a.db.Exec(`UPDATE channels SET last_error=?, last_used_at=? WHERE id=?`, msg, nowMs(), id)
	a.invalidateChannelCache()
}

func (a *App) MarkChannelOK(id int64) {
	now := nowMs()
	if v, ok := a.chOKMu.Load(id); ok {
		if prev, _ := v.(int64); prev > 0 && now-prev < 5000 {
			return
		}
	}
	a.chOKMu.Store(id, now)
	a.db.Exec(`UPDATE channels SET last_error='', last_used_at=? WHERE id=?`, now, id)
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
		out = append(out, t)
	}
	return out, rows.Err()
}

func (a *App) GetToken(id int64) (*Token, error) {
	t, err := scanToken(a.db.QueryRow(`SELECT `+tokenCols+` FROM tokens WHERE id=?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return t, err
}

func (a *App) invalidateTokenCache() {
	a.tokMu.Lock()
	a.tokCache = map[string]*Token{}
	a.tokMu.Unlock()
}

func (a *App) GetTokenByKey(key string) (*Token, error) {
	a.tokMu.RLock()
	if cached, ok := a.tokCache[key]; ok {
		cp := *cached
		a.tokMu.RUnlock()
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
	a.tokMu.Lock()
	if a.tokCache == nil {
		a.tokCache = map[string]*Token{}
	}
	cp := *t
	a.tokCache[key] = &cp
	a.tokMu.Unlock()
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
		a.invalidateTokenCache()
	}
	return err
}

func (a *App) AddTokenUsage(id int64, tokens int) {
	now := nowMs()
	a.tokMu.Lock()
	for _, t := range a.tokCache {
		if t.ID == id {
			t.UsedQuota += int64(tokens)
			t.LastUsedAt = now
			break
		}
	}
	a.tokMu.Unlock()
	a.db.Exec(`UPDATE tokens SET used_quota=used_quota+?, last_used_at=? WHERE id=?`, tokens, now, id)
}

func (a *App) ResetTokenUsage(id int64) error {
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
	batch := make([]*LogEntry, 0, 64)
	flush := func() {
		if len(batch) == 0 {
			return
		}
		a.insertLogBatch(batch)
		batch = batch[:0]
	}
	for {
		select {
		case l, ok := <-a.logCh:
			if !ok {
				flush()
				return
			}
			batch = append(batch, l)
			if len(batch) >= 64 {
				flush()
			}
		case <-ticker.C:
			flush()
		}
	}
}

func (a *App) insertLogBatch(batch []*LogEntry) {
	if len(batch) == 1 {
		l := batch[0]
		if _, err := a.db.Exec(insertLogSQL,
			l.CreatedAt, l.TokenID, l.TokenName, l.ChannelID, l.ChannelName, l.Model, l.UpstreamModel,
			l.PromptTokens, l.CompletionTokens, l.TotalTokens, l.LatencyMs, l.FirstByteMs, l.Status, b2i(l.Stream),
			l.Retries, l.ClientIP, l.Path, l.Error); err != nil {
			log.Printf("写日志失败: %v", err)
		}
		return
	}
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
	}
	_ = stmt.Close()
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
	_, err := a.db.Exec(`DELETE FROM logs`)
	return err
}

func (a *App) DistinctLogModels(limit int) []string {
	if limit <= 0 {
		limit = 50
	}
	rows, err := a.db.Query(`SELECT DISTINCT model FROM logs WHERE model!='' ORDER BY id DESC LIMIT ?`, limit)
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
	ID         int64  `json:"id"`
	Name       string `json:"name"`
	Type       string `json:"type"`
	Enabled    bool   `json:"enabled"`
	LastError  string `json:"last_error"`
	LastUsedAt int64  `json:"last_used_at"`
	Requests   int    `json:"requests"`
	Errors     int    `json:"errors"`
}

func (a *App) queryAllSummaries(todayStart, yStart int64) (today, yesterday, total Summary) {
	var tAvg, yAvg, totAvg float64
	q := `SELECT
		COALESCE(SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN created_at>=? THEN total_tokens ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN created_at>=? AND status>=400 THEN 1 ELSE 0 END),0),
		COALESCE(AVG(CASE WHEN created_at>=? AND status>0 AND status<400 THEN latency_ms END),0),
		COALESCE(SUM(CASE WHEN created_at>=? AND created_at<? THEN 1 ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN created_at>=? AND created_at<? THEN total_tokens ELSE 0 END),0),
		COALESCE(SUM(CASE WHEN created_at>=? AND created_at<? AND status>=400 THEN 1 ELSE 0 END),0),
		COALESCE(AVG(CASE WHEN created_at>=? AND created_at<? AND status>0 AND status<400 THEN latency_ms END),0),
		COUNT(*),
		COALESCE(SUM(total_tokens),0),
		COALESCE(SUM(CASE WHEN status>=400 THEN 1 ELSE 0 END),0),
		COALESCE(AVG(CASE WHEN status>0 AND status<400 THEN latency_ms END),0)
		FROM logs`
	_ = a.db.QueryRow(q,
		todayStart, todayStart, todayStart, todayStart,
		yStart, todayStart, yStart, todayStart, yStart, todayStart, yStart, todayStart,
	).Scan(
		&today.Requests, &today.Tokens, &today.Errors, &tAvg,
		&yesterday.Requests, &yesterday.Tokens, &yesterday.Errors, &yAvg,
		&total.Requests, &total.Tokens, &total.Errors, &totAvg,
	)
	today.AvgLatency = int(tAvg + 0.5)
	yesterday.AvgLatency = int(yAvg + 0.5)
	total.AvgLatency = int(totAvg + 0.5)
	return
}

func (a *App) Stats() (*StatsResult, error) {
	now := time.Now()
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location()).UnixMilli()
	yStart := todayStart - 86400000
	weekStart := todayStart - 6*86400000
	hourStart := now.UnixMilli() - 23*3600000

	tod, yest, tot := a.queryAllSummaries(todayStart, yStart)
	res := &StatsResult{
		Today:        tod,
		Yesterday:    yest,
		Total:        tot,
		Daily:        []DayStat{},
		Hourly:       []HourStat{},
		Models:       []Breakdown{},
		Channels:     []Breakdown{},
		Tokens:       []Breakdown{},
		Health:       []ChannelHealth{},
		RecentErrors: a.RecentErrors(6),
	}

	rows, err := a.db.Query(`SELECT date(created_at/1000,'unixepoch','localtime') d, COUNT(*), COALESCE(SUM(total_tokens),0),
		COALESCE(SUM(CASE WHEN status>=400 THEN 1 ELSE 0 END),0)
		FROM logs WHERE created_at>=? GROUP BY d ORDER BY d`, weekStart)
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

	// 近 24 小时
	hrows, err := a.db.Query(`SELECT strftime('%Y-%m-%d %H', created_at/1000,'unixepoch','localtime') h,
		COUNT(*), COALESCE(SUM(total_tokens),0), COALESCE(SUM(CASE WHEN status>=400 THEN 1 ELSE 0 END),0)
		FROM logs WHERE created_at>=? GROUP BY h`, hourStart)
	if err != nil {
		return nil, err
	}
	byHour := map[string]HourStat{}
	for hrows.Next() {
		var h HourStat
		if err := hrows.Scan(&h.Hour, &h.Requests, &h.Tokens, &h.Errors); err == nil {
			byHour[h.Hour] = h
		}
	}
	hrows.Close()
	base := time.UnixMilli(hourStart).Truncate(time.Hour)
	for i := 0; i < 24; i++ {
		t := base.Add(time.Duration(i) * time.Hour)
		key := t.Format("2006-01-02 15")
		if h, ok := byHour[key]; ok {
			h.Label = t.Format("15:04")
			res.Hourly = append(res.Hourly, h)
		} else {
			res.Hourly = append(res.Hourly, HourStat{Hour: key, Label: t.Format("15:04")})
		}
	}

	res.Models = a.breakdown(`SELECT COALESCE(NULLIF(model,''),'unknown') k, COUNT(*), COALESCE(SUM(total_tokens),0) FROM logs WHERE created_at>=? GROUP BY k ORDER BY COUNT(*) DESC LIMIT 8`, weekStart)
	res.Channels = a.breakdown(`SELECT COALESCE(NULLIF(channel_name,''),'—') k, COUNT(*), COALESCE(SUM(total_tokens),0) FROM logs WHERE created_at>=? GROUP BY k ORDER BY COUNT(*) DESC LIMIT 8`, weekStart)
	res.Tokens = a.breakdown(`SELECT COALESCE(NULLIF(token_name,''),'—') k, COUNT(*), COALESCE(SUM(total_tokens),0) FROM logs WHERE created_at>=? GROUP BY k ORDER BY COUNT(*) DESC LIMIT 8`, weekStart)

	_ = a.db.QueryRow(`SELECT COUNT(*), COALESCE(SUM(enabled),0) FROM channels`).Scan(&res.ChannelsN, &res.ChannelsOn)
	_ = a.db.QueryRow(`SELECT COUNT(*), COALESCE(SUM(enabled),0) FROM tokens`).Scan(&res.TokensN, &res.TokensOn)

	// 渠道健康度（近 7 天请求量 / 失败数）
	hq := `SELECT c.id, c.name, c.type, c.enabled, c.last_error, c.last_used_at,
		COALESCE(SUM(CASE WHEN l.id IS NULL THEN 0 ELSE 1 END),0),
		COALESCE(SUM(CASE WHEN l.status>=400 THEN 1 ELSE 0 END),0)
		FROM channels c LEFT JOIN logs l ON l.channel_id = c.id AND l.created_at >= ?
		GROUP BY c.id ORDER BY c.priority DESC, c.id ASC`
	hrows2, err := a.db.Query(hq, weekStart)
	if err != nil {
		return nil, err
	}
	defer hrows2.Close()
	for hrows2.Next() {
		var ch ChannelHealth
		var enabled int
		if err := hrows2.Scan(&ch.ID, &ch.Name, &ch.Type, &enabled, &ch.LastError, &ch.LastUsedAt, &ch.Requests, &ch.Errors); err == nil {
			ch.Enabled = enabled == 1
			res.Health = append(res.Health, ch)
		}
	}

	return res, nil
}

func (a *App) breakdown(q string, arg int64) []Breakdown {
	out := []Breakdown{}
	rows, err := a.db.Query(q, arg)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var b Breakdown
		if err := rows.Scan(&b.Name, &b.Requests, &b.Tokens); err == nil {
			out = append(out, b)
		}
	}
	return out
}

// ---------- 小工具 ----------

func nowMs() int64 { return time.Now().UnixMilli() }

func b2i(b bool) int {
	if b {
		return 1
	}
	return 0
}
