package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math/rand/v2"
	"net/http"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode/utf8"
)

// ---------- 限流（64 分片锁 + 滑动窗口） ----------

type rateBucket struct {
	ts   []int64
	head int
}

type rateShard struct {
	mu sync.Mutex
	m  map[int64]*rateBucket
}

type rateLimiter struct {
	shards [64]rateShard
}

func newRateLimiter() *rateLimiter {
	rl := &rateLimiter{}
	for i := range rl.shards {
		rl.shards[i].m = map[int64]*rateBucket{}
	}
	return rl
}

// allow 采用滑动窗口，limit 为每分钟允许的请求数
func (l *rateLimiter) allow(id int64, limit int) bool {
	if limit <= 0 {
		return true
	}
	now := time.Now().UnixMilli()
	cutoff := now - 60_000
	s := &l.shards[uint64(id)&63]
	s.mu.Lock()
	defer s.mu.Unlock()

	b, ok := s.m[id]
	if !ok {
		b = &rateBucket{ts: make([]int64, 0, 16)}
		s.m[id] = b
	}
	for b.head < len(b.ts) && b.ts[b.head] <= cutoff {
		b.head++
	}
	active := len(b.ts) - b.head
	if active >= limit {
		if b.head > 64 && b.head >= len(b.ts)/2 {
			copy(b.ts, b.ts[b.head:])
			b.ts = b.ts[:active]
			b.head = 0
		}
		return false
	}
	b.ts = append(b.ts, now)
	if b.head > 64 && b.head >= len(b.ts)/2 {
		n := len(b.ts) - b.head
		copy(b.ts, b.ts[b.head:])
		b.ts = b.ts[:n]
		b.head = 0
	}
	return true
}

func (l *rateLimiter) gc() {
	cutoff := time.Now().UnixMilli() - 120_000
	for i := range l.shards {
		s := &l.shards[i]
		s.mu.Lock()
		for k, b := range s.m {
			for b.head < len(b.ts) && b.ts[b.head] <= cutoff {
				b.head++
			}
			n := len(b.ts) - b.head
			if n <= 0 {
				delete(s.m, k)
			} else if b.head > 0 {
				copy(b.ts, b.ts[b.head:])
				b.ts = b.ts[:n]
				b.head = 0
			}
		}
		s.mu.Unlock()
	}
}

// ---------- 请求上下文 ----------

type relayCtx struct {
	start             time.Time
	firstByte         int64
	promptTokens      int
	completionTokens  int
	totalTokens       int
	token             *Token
	channel           *Channel
	model             string
	upstreamModel     string
	stream            bool
	retries           int
	status            int
	errMsg            string
	path              string
	ip                string
	usageFromUpstream bool
	rawObj            map[string]json.RawMessage
	parsedObj         map[string]any
}

var relayCtxPool = sync.Pool{
	New: func() any { return &relayCtx{} },
}

func getRelayCtx() *relayCtx {
	rc := relayCtxPool.Get().(*relayCtx)
	*rc = relayCtx{}
	return rc
}

func putRelayCtx(rc *relayCtx) {
	*rc = relayCtx{}
	relayCtxPool.Put(rc)
}

func (rc *relayCtx) finish(a *App) {
	latency := int(time.Since(rc.start).Milliseconds())
	if rc.totalTokens == 0 {
		rc.totalTokens = rc.promptTokens + rc.completionTokens
	}
	if rc.token != nil && rc.totalTokens > 0 {
		a.AddTokenUsage(rc.token.ID, rc.totalTokens)
	}
	name, chName, chID, tokID := "", "", int64(0), int64(0)
	if rc.token != nil {
		name, tokID = rc.token.Name, rc.token.ID
	}
	if rc.channel != nil {
		chName, chID = rc.channel.Name, rc.channel.ID
	}
	status := rc.status
	if status == 0 {
		status = 200
	}
	le := getLogEntry()
	le.CreatedAt = rc.start.UnixMilli()
	le.TokenID = tokID
	le.TokenName = name
	le.ChannelID = chID
	le.ChannelName = chName
	le.Model = rc.model
	le.UpstreamModel = rc.upstreamModel
	le.PromptTokens = rc.promptTokens
	le.CompletionTokens = rc.completionTokens
	le.TotalTokens = rc.totalTokens
	le.LatencyMs = latency
	le.FirstByteMs = int(rc.firstByte)
	le.Status = status
	le.Stream = rc.stream
	le.Retries = rc.retries
	le.ClientIP = rc.ip
	le.Path = rc.path
	le.Error = truncate(rc.errMsg, 500)
	a.InsertLog(le)
}

var respBufPool = sync.Pool{
	New: func() any { return new(bytes.Buffer) },
}

func getRespBuf(contentLen, limit int64) *bytes.Buffer {
	b := respBufPool.Get().(*bytes.Buffer)
	b.Reset()
	if contentLen > 0 {
		n := contentLen
		if n > limit {
			n = limit
		}
		if b.Cap() < int(n) {
			b.Grow(int(n))
		}
	}
	return b
}

func putRespBuf(b *bytes.Buffer) {
	if b.Cap() <= 4<<20 { // 超过 4MB 的大 buffer 不放回池中，避免常驻内存
		b.Reset()
		respBufPool.Put(b)
	}
}

var errBodyTooLarge = fmt.Errorf("请求体超过限制")

// readBodyLimit 按 Content-Length 预分配读取请求/响应体，超出 limit 返回 errBodyTooLarge
func readBodyLimit(r io.Reader, contentLen, limit int64) ([]byte, error) {
	if contentLen > limit {
		return nil, errBodyTooLarge
	}
	var buf bytes.Buffer
	if contentLen > 0 {
		buf.Grow(int(contentLen))
	}
	_, err := io.Copy(&buf, io.LimitReader(r, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(buf.Len()) > limit {
		return nil, errBodyTooLarge
	}
	return buf.Bytes(), nil
}

// ---------- 入口 ----------

func (a *App) handleRelay(w http.ResponseWriter, r *http.Request) {
	// CORS：浏览器端 SDK 直连需要
	h := w.Header()
	h.Set("Access-Control-Allow-Origin", "*")
	h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Requested-With, OpenAI-Beta, Anthropic-Version, Anthropic-Beta, X-Api-Key, Api-Key, X-Stainless-Lang, X-Stainless-Package-Version, X-Stainless-OS, X-Stainless-Arch, X-Stainless-Runtime, X-Stainless-Runtime-Version, X-Stainless-Async, X-Stainless-Retry-Count")
	h.Set("Access-Control-Max-Age", "86400")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	rc := getRelayCtx()
	rc.start = time.Now()
	rc.path = r.URL.Path
	rc.ip = clientIP(r)
	defer putRelayCtx(rc)

	// 鉴权：下游令牌，或（可选的）管理员会话
	tok, hasKey, errMsg := a.authRelay(r)
	if tok == nil {
		// 仅在请求确实携带了无效密钥且非 /v1/models、非根路径探测时记入调用日志，
		// 避免浏览器访问、爬虫扫描、健康探测等无 Key 请求自动污染错误日志与统计。
		trimmedPath := strings.TrimRight(r.URL.Path, "/")
		isModelsReq := r.Method == http.MethodGet && strings.HasSuffix(trimmedPath, "/models")
		isRootProbe := trimmedPath == "/v1"
		if hasKey && !isModelsReq && !isRootProbe {
			rc.status = 401
			rc.errMsg = errMsg
			rc.finish(a)
		}
		openaiErr(w, 401, "invalid_request_error", errMsg)
		return
	}
	rc.token = tok

	// 读取请求体
	body, err := readBodyLimit(r.Body, r.ContentLength, 64<<20)
	if err != nil {
		code, msg := 400, "读取请求体失败"
		if err == errBodyTooLarge {
			code, msg = 413, "请求体超过 64MB 限制"
		}
		rc.status = code
		rc.errMsg = msg
		rc.finish(a)
		openaiErr(w, code, "invalid_request_error", msg)
		return
	}
	_ = r.Body.Close()

	// 模型列表直接本地合成
	if r.Method == http.MethodGet && strings.HasSuffix(strings.TrimRight(r.URL.Path, "/"), "/models") {
		a.serveModels(w, r, rc)
		return
	}

	// 仅提取 model / stream / stream_options 三个字段，零 map 分配完成校验与元数据提取
	var meta struct {
		Model         string          `json:"model"`
		Stream        bool            `json:"stream"`
		StreamOptions json.RawMessage `json:"stream_options"`
	}
	trimmed := bytes.TrimLeft(body, " \t\r\n")
	isJSON := strings.Contains(r.Header.Get("Content-Type"), "json") || (len(trimmed) > 0 && trimmed[0] == '{')
	if isJSON && len(body) > 0 {
		if err := json.Unmarshal(body, &meta); err != nil {
			rc.status = 400
			rc.errMsg = "请求体不是合法的 JSON"
			rc.finish(a)
			openaiErr(w, 400, "invalid_request_error", "请求体不是合法的 JSON")
			return
		}
	}
	rc.model = meta.Model
	rc.stream = meta.Stream
	hasStreamOptions := len(meta.StreamOptions) > 0
	if rc.model == "" {
		rc.model = r.URL.Query().Get("model")
	}
	initStream := rc.stream

	// 令牌状态校验
	if msg, code := a.checkToken(tok, rc.model); msg != "" {
		rc.status = code
		rc.errMsg = msg
		rc.finish(a)
		typ := "invalid_request_error"
		if code == 429 {
			typ = "insufficient_quota"
		}
		openaiErr(w, code, typ, msg)
		return
	}
	if !a.limiter.allow(tok.ID, tok.RateLimit) {
		rc.status = 429
		rc.errMsg = "请求过于频繁"
		rc.finish(a)
		openaiErr(w, 429, "rate_limit_exceeded", fmt.Sprintf("该令牌每分钟最多 %d 次请求", tok.RateLimit))
		return
	}

	// 选渠道
	candidates := a.candidates(rc.model, r.URL.Path)
	if len(candidates) == 0 {
		msg := fmt.Sprintf("没有可用渠道支持模型 %q，请先在后台添加渠道", rc.model)
		if rc.model == "" {
			msg = "没有可用渠道，请先在后台添加渠道"
		}
		rc.status = 503
		rc.errMsg = msg
		rc.finish(a)
		openaiErr(w, 503, "no_available_channel", msg)
		return
	}

	maxAttempts := 1 + a.SettingInt("max_retries", 2)
	attempts := 0
	var lastErr string
	var lastStatus int

	for _, ch := range candidates {
		if attempts >= maxAttempts {
			break
		}
		attempts++
		rc.channel = ch
		rc.upstreamModel = mapModel(ch, rc.model)
		// 清除上一次失败尝试残留的状态
		rc.firstByte = 0
		rc.promptTokens = 0
		rc.completionTokens = 0
		rc.totalTokens = 0
		rc.usageFromUpstream = false
		rc.errMsg = ""
		rc.stream = initStream

		handled, retryable, emsg := a.forward(w, r, rc, ch, body, isJSON, hasStreamOptions)
		if handled {
			rc.finish(a)
			return
		}
		lastErr, lastStatus = emsg, 502
		if a.debug {
			log.Printf("[relay] 渠道 %s 失败(第%d次): %s", ch.Name, attempts, emsg)
		}
		a.MarkChannelError(ch.ID, emsg)
		if retryable {
			a.recordChannelFailure(ch.ID)
		} else {
			break
		}
		rc.retries++
	}

	if lastErr == "" {
		lastErr = "上游渠道无响应"
	}
	rc.status = lastStatus
	rc.errMsg = lastErr
	rc.finish(a)
	openaiErr(w, lastStatus, "upstream_error", "所有渠道均失败："+lastErr)
}

// authRelay 解析下游令牌，同时返回请求是否携带了密钥
func (a *App) authRelay(r *http.Request) (*Token, bool, string) {
	h := r.Header.Get("Authorization")
	key := ""
	if strings.HasPrefix(h, "Bearer ") {
		key = strings.TrimSpace(strings.TrimPrefix(h, "Bearer "))
	} else if h != "" && !strings.Contains(h, " ") {
		key = strings.TrimSpace(h)
	}
	if key == "" {
		key = r.Header.Get("x-api-key")
	}
	if key == "" {
		key = r.Header.Get("api-key")
	}
	allowAdmin := func() bool {
		if fs := a.fastSet.Load(); fs != nil {
			return fs.allowAdminRelay
		}
		return a.Setting("allow_admin_relay") == "1"
	}
	if key == "" {
		// 允许管理员会话直接调用（便于调试）
		if allowAdmin() {
			if u := a.currentUser(r); u != nil {
				return &Token{ID: 0, Name: "管理员:" + u.Username, Enabled: true}, false, ""
			}
		}
		return nil, false, "缺少 API Key，请在请求头中携带 Authorization: Bearer sk-xxxx"
	}
	if !strings.HasPrefix(key, "sk-") {
		if allowAdmin() {
			if u := a.currentUser(r); u != nil {
				return &Token{ID: 0, Name: "管理员:" + u.Username, Enabled: true}, true, ""
			}
		}
		return nil, true, "API Key 格式不正确，应以 sk- 开头"
	}
	t, err := a.GetTokenByKey(key)
	if err != nil {
		return nil, true, "查询令牌失败"
	}
	if t == nil {
		return nil, true, "无效的 API Key"
	}
	return t, true, ""
}

func (a *App) checkToken(t *Token, model string) (string, int) {
	if !t.Enabled {
		return "该令牌已被禁用", 403
	}
	if t.ExpiresAt > 0 && t.ExpiresAt < nowMs() {
		return "该令牌已过期", 403
	}
	if t.Quota > 0 && t.UsedQuota >= t.Quota {
		return fmt.Sprintf("该令牌额度已用尽（%d/%d tokens）", t.UsedQuota, t.Quota), 429
	}
	if model != "" && t.AllowedModels != "" {
		matched := false
		if t.parsedAllowed != nil {
			matched = matchModelSlice(t.parsedAllowed, model)
		} else {
			matched = matchModelList(t.AllowedModels, model)
		}
		if !matched {
			return fmt.Sprintf("该令牌无权访问模型 %q", model), 403
		}
	}
	return "", 0
}

// ---------- 模型列表 ----------

func (a *App) serveModels(w http.ResponseWriter, r *http.Request, rc *relayCtx) {
	hasFilter := rc.token != nil && rc.token.AllowedModels != ""
	if !hasFilter {
		if cached := a.modelsJSON.Load(); cached != nil {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.WriteHeader(200)
			_, _ = w.Write(*cached)
			return
		}
	}
	channels, _ := a.cachedEnabledChannels()
	seen := map[string]bool{}
	type m struct {
		ID      string `json:"id"`
		Object  string `json:"object"`
		Created int64  `json:"created"`
		OwnedBy string `json:"owned_by"`
	}
	out := []m{}
	add := func(id string) {
		if id == "" || strings.Contains(id, "*") || seen[id] {
			return
		}
		seen[id] = true
		out = append(out, m{ID: id, Object: "model", Created: 1700000000, OwnedBy: "ai-gateway"})
	}
	for _, ch := range channels {
		ms := ch.parsedModels
		if ms == nil {
			ms = splitModels(ch.Models)
		}
		for _, id := range ms {
			add(id)
		}
		for _, k := range mappingKeys(ch) {
			add(k)
		}
	}
	if rc.token != nil && rc.token.AllowedModels != "" {
		allowed := []m{}
		for _, x := range out {
			if matchModelList(rc.token.AllowedModels, x.ID) {
				allowed = append(allowed, x)
			}
		}
		for _, id := range splitModels(rc.token.AllowedModels) {
			if !seen[id] && !strings.Contains(id, "*") {
				allowed = append(allowed, m{ID: id, Object: "model", Created: 1700000000, OwnedBy: "ai-gateway"})
			}
		}
		out = allowed
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	payload, err := json.Marshal(map[string]any{"object": "list", "data": out})
	if err != nil {
		writeJSON(w, 200, map[string]any{"object": "list", "data": out})
		return
	}
	if !hasFilter {
		cp := make([]byte, len(payload))
		copy(cp, payload)
		a.modelsJSON.Store(&cp)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(200)
	_, _ = w.Write(payload)
	// 拉取模型列表不计入调用统计
}

// ---------- 渠道选择 ----------

func splitModels(s string) []string {
	return strings.FieldsFunc(s, func(r rune) bool {
		return r == ',' || r == '\n' || r == ' ' || r == ';'
	})
}

func matchModelSlice(patterns []string, model string) bool {
	for _, p := range patterns {
		if p == "" {
			continue
		}
		if p == "*" || p == model {
			return true
		}
		if strings.HasSuffix(p, "*") && strings.HasPrefix(model, strings.TrimSuffix(p, "*")) {
			return true
		}
	}
	return false
}

// matchModelList 支持精确、前缀通配（gpt-*）、全通配（*）
func matchModelList(list, model string) bool {
	return matchModelSlice(splitModels(list), model)
}

// mappingKeys 返回模型映射里配置的「对外模型名」
func mappingKeys(ch *Channel) []string {
	if ch.parsedMapKeys != nil {
		return ch.parsedMapKeys
	}
	if ch.ModelMapping == "" {
		return nil
	}
	var m map[string]string
	if err := json.Unmarshal([]byte(ch.ModelMapping), &m); err != nil {
		return nil
	}
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	return out
}

// channelSupportsModel 判断渠道能否处理某个对外模型名
// 支持三种来源：模型列表精确/通配匹配、模型映射的左侧键、列表留空表示全部
func channelSupportsModel(ch *Channel, model string) bool {
	if ch.exactModels != nil {
		if ch.acceptsAll {
			return true
		}
		if _, ok := ch.exactModels[model]; ok {
			return true
		}
		for _, p := range ch.prefixModels {
			if strings.HasPrefix(model, p) {
				return true
			}
		}
		return false
	}
	if ms := strings.TrimSpace(ch.Models); ms != "" && matchModelList(ms, model) {
		return true
	}
	keys := mappingKeys(ch)
	for _, k := range keys {
		if k == model {
			return true
		}
	}
	if strings.TrimSpace(ch.Models) == "" {
		return len(keys) == 0
	}
	return false
}

func mapModel(ch *Channel, model string) string {
	if model == "" {
		return model
	}
	if ch.parsedMap != nil {
		if v, ok := ch.parsedMap[model]; ok && v != "" {
			return v
		}
		return model
	}
	if ch.ModelMapping == "" {
		return model
	}
	var m map[string]string
	if err := json.Unmarshal([]byte(ch.ModelMapping), &m); err != nil {
		return model
	}
	if v, ok := m[model]; ok && v != "" {
		return v
	}
	return model
}

func channelSupportsPath(ch *Channel, path string) bool {
	p := strings.TrimSuffix(path, "/")
	switch ch.Type {
	case "anthropic":
		return strings.HasSuffix(p, "/chat/completions") || strings.HasSuffix(p, "/messages")
	case "azure":
		return strings.HasSuffix(p, "/chat/completions") || strings.HasSuffix(p, "/completions") || strings.HasSuffix(p, "/embeddings")
	default:
		return true
	}
}

// candidates 返回按优先级/权重排好序的候选渠道（精确模型 O(1) 索引 + 通配合并）
func (a *App) candidates(model, path string) []*Channel {
	snap, err := a.cachedChannelSnapshot()
	if err != nil {
		return nil
	}
	if model == "" {
		matched := make([]*Channel, 0, len(snap.all))
		for _, ch := range snap.all {
			if channelSupportsPath(ch, path) {
				matched = append(matched, ch)
			}
		}
		return a.prioritizeReadyChannels(weightedOrder(matched))
	}

	exact := snap.byModelExact[model]
	wild := snap.wildcard
	matched := make([]*Channel, 0, len(exact)+len(wild))
	i, j := 0, 0
	// exact 和 wild 均已按 priority DESC, id ASC 预排序，双指针归并保持有序
	for i < len(exact) || j < len(wild) {
		useExact := false
		if i < len(exact) && j < len(wild) {
			if exact[i].Priority > wild[j].Priority || (exact[i].Priority == wild[j].Priority && exact[i].ID < wild[j].ID) {
				useExact = true
			}
		} else if i < len(exact) {
			useExact = true
		}
		if useExact {
			ch := exact[i]
			i++
			if channelSupportsPath(ch, path) {
				matched = append(matched, ch)
			}
		} else {
			ch := wild[j]
			j++
			if channelSupportsPath(ch, path) && channelSupportsModel(ch, model) {
				matched = append(matched, ch)
			}
		}
	}
	return a.prioritizeReadyChannels(weightedOrder(matched))
}

// weightedOrder 先按 priority 降序分组，组内按权重随机打散
func weightedOrder(list []*Channel) []*Channel {
	if len(list) <= 1 {
		return list
	}
	// cachedEnabledChannels 已按 priority DESC 排序，仅在未有序时才排序
	sorted := true
	for i := 1; i < len(list); i++ {
		if list[i].Priority > list[i-1].Priority {
			sorted = false
			break
		}
	}
	if !sorted {
		sort.SliceStable(list, func(i, j int) bool { return list[i].Priority > list[j].Priority })
	}

	out := make([]*Channel, 0, len(list))
	for i := 0; i < len(list); {
		j := i + 1
		for j < len(list) && list[j].Priority == list[i].Priority {
			j++
		}
		if j-i == 1 {
			out = append(out, list[i])
			i = j
			continue
		}
		group := make([]*Channel, j-i)
		copy(group, list[i:j])
		// 组内加权随机
		for len(group) > 0 {
			total := 0
			for _, c := range group {
				total += maxInt(c.Weight, 1)
			}
			r := rand.IntN(total)
			idx := 0
			for k, c := range group {
				w := maxInt(c.Weight, 1)
				if r < w {
					idx = k
					break
				}
				r -= w
			}
			out = append(out, group[idx])
			group[idx] = group[len(group)-1]
			group = group[:len(group)-1]
		}
		i = j
	}
	return out
}

// ---------- 转发 ----------

// splitKeys 解析渠道密钥：支持换行、逗号、分号分隔，自动去空去重
func splitKeys(s string) []string {
	parts := strings.FieldsFunc(s, func(r rune) bool {
		return r == '\n' || r == '\r' || r == ',' || r == ';' || r == '，' || r == '；'
	})
	out := make([]string, 0, len(parts))
	seen := map[string]bool{}
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p == "" || seen[p] {
			continue
		}
		seen[p] = true
		out = append(out, p)
	}
	return out
}

// nextKeyIndex 为每个渠道维护一个轮询游标，多 Key 时均匀分摊请求
func (a *App) nextKeyIndex(chID int64, n int) int {
	if n <= 1 {
		return 0
	}
	v, _ := a.keyRR.LoadOrStore(chID, new(uint64))
	c := v.(*uint64)
	i := atomic.AddUint64(c, 1) - 1
	return int(i % uint64(n))
}

// isKeyError 判断是否属于「这把 Key 有问题」，可以换同渠道的下一个 Key 再试
func isKeyError(status int) bool {
	return status == 401 || status == 403 || status == 429
}

type cooldownState struct {
	mu       sync.Mutex
	failures int
	untilMs  int64
}

func (a *App) recordChannelFailure(chID int64) {
	v, _ := a.chCool.LoadOrStore(chID, &cooldownState{})
	st := v.(*cooldownState)
	st.mu.Lock()
	defer st.mu.Unlock()
	now := nowMs()
	if st.untilMs > 0 && now-st.untilMs > 120_000 {
		st.failures = 0
	}
	st.failures++
	// 连续失败 2 次起触发指数退避冷却：10s -> 20s -> 40s -> 80s -> 120s
	if st.failures >= 2 {
		sec := 10 << min(st.failures-2, 4)
		if sec > 120 {
			sec = 120
		}
		st.untilMs = now + int64(sec)*1000
	}
}

func (a *App) clearChannelCooldown(chID int64) {
	if v, ok := a.chCool.Load(chID); ok {
		st := v.(*cooldownState)
		st.mu.Lock()
		st.failures = 0
		st.untilMs = 0
		st.mu.Unlock()
	}
}

func (a *App) isChannelCooling(chID int64) bool {
	v, ok := a.chCool.Load(chID)
	if !ok {
		return false
	}
	st := v.(*cooldownState)
	st.mu.Lock()
	cooling := st.untilMs > nowMs()
	st.mu.Unlock()
	return cooling
}

func (a *App) prioritizeReadyChannels(list []*Channel) []*Channel {
	if len(list) <= 1 {
		return list
	}
	ready := make([]*Channel, 0, len(list))
	var cooling []*Channel
	for _, ch := range list {
		if a.isChannelCooling(ch.ID) {
			cooling = append(cooling, ch)
		} else {
			ready = append(ready, ch)
		}
	}
	if len(cooling) == 0 || len(ready) == 0 {
		return list
	}
	return append(ready, cooling...)
}

type keyCoolID struct {
	chID int64
	key  string
}

func keyCoolCacheKey(chID int64, key string) keyCoolID {
	return keyCoolID{chID: chID, key: key}
}

func (a *App) recordKeyCooldown(chID int64, key string, status int) {
	if key == "" || !isKeyError(status) {
		return
	}
	sec := int64(15)
	if status == 401 || status == 403 {
		sec = 60
	}
	a.keyCool.Store(keyCoolCacheKey(chID, key), nowMs()+sec*1000)
}

func (a *App) isKeyCooling(chID int64, key string) bool {
	if key == "" {
		return false
	}
	v, ok := a.keyCool.Load(keyCoolCacheKey(chID, key))
	if !ok {
		return false
	}
	until, _ := v.(int64)
	if until <= nowMs() {
		a.keyCool.Delete(keyCoolCacheKey(chID, key))
		return false
	}
	return true
}

// forward 在单个渠道上转发；渠道配了多个 Key 时优先使用未冷却 Key 按轮询顺序逐个尝试
func (a *App) forward(w http.ResponseWriter, r *http.Request, rc *relayCtx, ch *Channel, body []byte, isJSON, hasStreamOptions bool) (handled, retryable bool, errMsg string) {
	keys := ch.parsedKeys
	if keys == nil {
		keys = splitKeys(ch.APIKey)
	}
	if len(keys) == 0 {
		keys = []string{""}
	}
	start := a.nextKeyIndex(ch.ID, len(keys))
	ordered := make([]string, 0, len(keys))
	var cooled []string
	for i := 0; i < len(keys); i++ {
		k := keys[(start+i)%len(keys)]
		if len(keys) > 1 && a.isKeyCooling(ch.ID, k) {
			cooled = append(cooled, k)
		} else {
			ordered = append(ordered, k)
		}
	}
	ordered = append(ordered, cooled...)

	for i, k := range ordered {
		h, ret, msg, status := a.forwardWithKey(w, r, rc, ch, k, body, isJSON, hasStreamOptions)
		if h {
			return true, false, ""
		}
		a.recordKeyCooldown(ch.ID, k, status)
		// 密钥级错误 + 还有别的 Key → 换 Key 再试，而不是直接切渠道
		if len(ordered) > 1 && isKeyError(status) && i < len(ordered)-1 {
			rc.retries++
			if a.debug {
				log.Printf("[relay] 渠道 %s 第 %d 个 Key 失败(%d)，切换下一个 Key", ch.Name, i+1, status)
			}
			continue
		}
		return false, ret, msg
	}
	return false, true, "该渠道所有 Key 均不可用"
}

var streamOptionsUsageJSON = json.RawMessage(`{"include_usage":true}`)

// spliceStreamOptions 在不反序列化整包 JSON 的前提下向顶层 JSON 对象末尾注入 stream_options
func spliceStreamOptions(body []byte) ([]byte, bool) {
	trimmed := bytes.TrimSpace(body)
	if len(trimmed) < 3 || trimmed[0] != '{' || trimmed[len(trimmed)-1] != '}' {
		return nil, false
	}
	inner := bytes.TrimSpace(trimmed[1 : len(trimmed)-1])
	if len(inner) == 0 {
		return nil, false
	}
	const suffix = `,"stream_options":{"include_usage":true}}`
	out := make([]byte, 0, len(trimmed)-1+len(suffix))
	out = append(out, trimmed[:len(trimmed)-1]...)
	out = append(out, suffix...)
	return out, true
}

func (a *App) forwardWithKey(w http.ResponseWriter, r *http.Request, rc *relayCtx, ch *Channel, key string, body []byte, isJSON, hasStreamOptions bool) (handled, retryable bool, errMsg string, status int) {
	timeout := ch.Timeout
	if timeout <= 0 {
		timeout = a.SettingInt("request_timeout", 300)
	}
	ctx, cancel := context.WithTimeout(r.Context(), time.Duration(timeout)*time.Second)
	defer cancel()

	upBody := body
	var upContentType = r.Header.Get("Content-Type")
	stream := rc.stream
	useStreamUsage := false
	needModelMap := isJSON && len(body) > 0 && rc.upstreamModel != "" && rc.upstreamModel != rc.model

	isNativeAnthropic := ch.Type == "anthropic" && strings.HasSuffix(strings.TrimSuffix(r.URL.Path, "/"), "/messages")
	if ch.Type == "anthropic" && !isNativeAnthropic {
		if rc.parsedObj == nil && len(body) > 0 {
			var obj map[string]any
			if err := json.Unmarshal(body, &obj); err != nil {
				return false, false, "请求转换失败: " + err.Error(), 0
			}
			rc.parsedObj = obj
		}
		conv, err := convertToAnthropic(rc.parsedObj, rc.upstreamModel, a.SettingInt("default_max_tokens", 4096))
		if err != nil {
			return false, false, "请求转换失败: " + err.Error(), 0
		}
		upBody = conv
		upContentType = "application/json"
	} else if isNativeAnthropic {
		if needModelMap {
			if rc.rawObj == nil {
				var m map[string]json.RawMessage
				if json.Unmarshal(body, &m) == nil {
					rc.rawObj = m
				}
			}
			if rc.rawObj != nil {
				clone := make(map[string]json.RawMessage, len(rc.rawObj))
				for k, v := range rc.rawObj {
					clone[k] = v
				}
				if mb, err := json.Marshal(rc.upstreamModel); err == nil {
					clone["model"] = mb
				}
				if b, err := json.Marshal(clone); err == nil {
					upBody = b
				}
			}
		}
	} else {
		needStreamUsage := stream && (ch.Type == "openai" || ch.Type == "azure") && isJSON && len(body) > 0 && !hasStreamOptions
		if !needModelMap && needStreamUsage {
			if spliced, ok := spliceStreamOptions(body); ok {
				upBody = spliced
				useStreamUsage = true
			}
		} else if needModelMap {
			if rc.rawObj == nil {
				var m map[string]json.RawMessage
				if json.Unmarshal(body, &m) == nil {
					rc.rawObj = m
				}
			}
			if rc.rawObj != nil {
				clone := make(map[string]json.RawMessage, len(rc.rawObj)+1)
				for k, v := range rc.rawObj {
					clone[k] = v
				}
				if mb, err := json.Marshal(rc.upstreamModel); err == nil {
					clone["model"] = mb
				}
				if needStreamUsage {
					clone["stream_options"] = streamOptionsUsageJSON
				}
				if b, err := json.Marshal(clone); err == nil {
					upBody = b
					useStreamUsage = needStreamUsage
				}
			}
		}
	}

	buildBaseBody := func() []byte {
		if !needModelMap || rc.rawObj == nil {
			return body
		}
		clone := make(map[string]json.RawMessage, len(rc.rawObj))
		for k, v := range rc.rawObj {
			clone[k] = v
		}
		if mb, err := json.Marshal(rc.upstreamModel); err == nil {
			clone["model"] = mb
		}
		if b, err := json.Marshal(clone); err == nil {
			return b
		}
		return body
	}

	azureVer := a.Setting("azure_api_version")
	buildReq := func(withUsage bool) (*http.Request, error) {
		b := upBody
		if !withUsage && useStreamUsage {
			b = buildBaseBody()
		}
		u, err := buildUpstreamURL(ch, r.URL.Path, r.URL.RawQuery, rc.upstreamModel, azureVer)
		if err != nil {
			return nil, err
		}
		req, err := http.NewRequestWithContext(ctx, r.Method, u, bytes.NewReader(b))
		if err != nil {
			return nil, err
		}
		if upContentType != "" {
			req.Header.Set("Content-Type", upContentType)
		}
		if acc := r.Header.Get("Accept"); acc != "" {
			req.Header.Set("Accept", acc)
		}
		switch ch.Type {
		case "azure":
			req.Header.Set("api-key", key)
		case "anthropic":
			req.Header.Set("x-api-key", key)
			ver := r.Header.Get("anthropic-version")
			if ver == "" {
				ver = "2023-06-01"
			}
			req.Header.Set("anthropic-version", ver)
			if beta := r.Header.Get("anthropic-beta"); beta != "" {
				req.Header.Set("anthropic-beta", beta)
			}
			if stream {
				req.Header.Set("Accept", "text/event-stream")
			}
		default:
			req.Header.Set("Authorization", "Bearer "+key)
		}
		applyChannelHeaders(req, ch)
		return req, nil
	}

	req, err := buildReq(useStreamUsage)
	if err != nil {
		return false, false, "构造上游请求失败: " + err.Error(), 0
	}

	resp, err := a.httpc().Do(req)
	if err != nil {
		if ctx.Err() != nil {
			return false, true, "上游请求超时", 0
		}
		return false, true, "连接上游失败: " + err.Error(), 0
	}
	defer resp.Body.Close()

	// 上游拒绝 stream_options 时降级重试一次（去掉该参数）
	if resp.StatusCode == 400 && useStreamUsage {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 8192))
		if strings.Contains(strings.ToLower(string(b)), "stream_options") {
			resp.Body.Close() // 关闭第一次响应，稍后统一 defer 新响应
			req2, err2 := buildReq(false)
			if err2 != nil {
				return false, true, "降级重试构造请求失败: " + err2.Error(), 0
			}
			resp2, err3 := a.httpc().Do(req2)
			if err3 != nil {
				// 降级请求本身失败，交给上层切换渠道重试
				if ctx.Err() != nil {
					return false, true, "降级重试超时", 0
				}
				return false, true, "降级重试连接失败: " + err3.Error(), 0
			}
			resp = resp2
			defer resp.Body.Close()
			useStreamUsage = false
		} else {
			// 不是 stream_options 的问题，按普通错误处理
			return a.writeUpstreamError(w, rc, ch, resp.StatusCode, b)
		}
	}

	if resp.StatusCode >= 400 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		return a.writeUpstreamError(w, rc, ch, resp.StatusCode, b)
	}

	a.MarkChannelOK(ch.ID)
	if rc.firstByte == 0 {
		rc.firstByte = time.Since(rc.start).Milliseconds()
	}

	// 成功
	ct := resp.Header.Get("Content-Type")
	if stream || strings.Contains(ct, "text/event-stream") {
		rc.stream = true
		idleSec := a.SettingInt("header_timeout", 60)
		if idleSec <= 0 {
			idleSec = 60
		}
		idleTimeout := time.Duration(idleSec) * time.Second
		if ch.Type == "anthropic" && !isNativeAnthropic {
			h, ret, msg := a.streamAnthropic(w, resp, rc, cancel, idleTimeout)
			return h, ret, msg, 0
		}
		h, ret, msg := a.streamPassthrough(w, resp, rc, cancel, idleTimeout)
		return h, ret, msg, 0
	}

	respBuf := getRespBuf(resp.ContentLength, 64<<20)
	defer putRespBuf(respBuf)
	if _, err := io.Copy(respBuf, io.LimitReader(resp.Body, 64<<20)); err != nil {
		return false, true, "读取上游响应失败: " + err.Error(), 0
	}
	b := respBuf.Bytes()

	if ch.Type == "anthropic" && !isNativeAnthropic {
		converted, usage, cerr := convertFromAnthropic(b, rc.model)
		if cerr == nil {
			b = converted
			rc.promptTokens = usage.PromptTokens
			rc.completionTokens = usage.CompletionTokens
			rc.totalTokens = usage.TotalTokens
			rc.usageFromUpstream = true
		}
	} else {
		a.extractUsageJSON(b, rc)
	}

	if !rc.usageFromUpstream {
		a.estimateUsage(body, b, rc)
	}

	if ct != "" {
		w.Header().Set("Content-Type", ct)
	}
	w.Header().Set("X-Gateway-Channel", ch.Name)
	w.WriteHeader(resp.StatusCode)
	_, _ = w.Write(b)
	rc.status = resp.StatusCode
	return true, false, "", resp.StatusCode
}

func (a *App) isFailoverDisabled(status int) bool {
	if fs := a.fastSet.Load(); fs != nil && fs.disableFailover != nil {
		_, disabled := fs.disableFailover[status]
		return disabled
	}
	return false
}

// writeUpstreamError 决定是重试下一个渠道 / 换 Key，还是把错误原样返回
func (a *App) writeUpstreamError(w http.ResponseWriter, rc *relayCtx, ch *Channel, status int, body []byte) (bool, bool, string, int) {
	msg := fmt.Sprintf("HTTP %d: %s", status, shortBody(body))
	if !a.isFailoverDisabled(status) && isRetryableStatus(status) {
		return false, true, msg, status
	}
	// 客户端错误（400/404/422 等）直接返回，换渠道也没用
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if ch != nil {
		w.Header().Set("X-Gateway-Channel", ch.Name)
	}
	w.WriteHeader(status)
	_, _ = w.Write(body)
	rc.status = status
	rc.errMsg = msg
	return true, false, "", status
}

func isRetryableStatus(status int) bool {
	switch status {
	case 401, 403, 404, 408, 409, 425, 429, 500, 502, 503, 504, 529:
		return true
	}
	return status >= 500
}

// ---------- 流式 ----------

// readLine 优先使用零分配的 ReadSlice，仅在超长行时回退拷贝拼接
func readLine(reader *bufio.Reader) ([]byte, error) {
	frag, err := reader.ReadSlice('\n')
	if err != bufio.ErrBufferFull {
		return frag, err
	}
	buf := make([]byte, len(frag))
	copy(buf, frag)
	for err == bufio.ErrBufferFull {
		frag, err = reader.ReadSlice('\n')
		buf = append(buf, frag...)
	}
	return buf, err
}

var (
	sseDataPrefix = []byte("data:")
	sseDoneToken  = []byte("[DONE]")
	usageKeyBytes = []byte(`"usage"`)
)

var bufWriterPool = sync.Pool{
	New: func() any {
		return bufio.NewWriterSize(io.Discard, 32*1024)
	},
}

func getBufWriter(w io.Writer) *bufio.Writer {
	bw := bufWriterPool.Get().(*bufio.Writer)
	bw.Reset(w)
	return bw
}

func putBufWriter(bw *bufio.Writer) {
	bw.Reset(io.Discard)
	bufWriterPool.Put(bw)
}

// tokenEstimator 16 字节栈上增量统计流式 Token，彻底避免 1MB strings.Builder 堆分配
type tokenEstimator struct {
	cjk   int
	other int
}

func (e *tokenEstimator) AddString(s string) {
	for _, r := range s {
		if r >= 0x2E80 {
			e.cjk++
		} else {
			e.other++
		}
	}
}

func (e *tokenEstimator) AddBytes(b []byte) {
	for len(b) > 0 {
		if b[0] < utf8.RuneSelf {
			e.other++
			b = b[1:]
			continue
		}
		r, size := utf8.DecodeRune(b)
		if r >= 0x2E80 {
			e.cjk++
		} else {
			e.other++
		}
		b = b[size:]
	}
}

func (e *tokenEstimator) Tokens() int {
	n := e.cjk + e.other/4
	if n == 0 && e.other > 0 {
		n = 1
	}
	return n
}

func (a *App) streamPassthrough(w http.ResponseWriter, resp *http.Response, rc *relayCtx, cancel context.CancelFunc, idleTimeout time.Duration) (bool, bool, string) {
	h := w.Header()
	h.Set("Content-Type", "text/event-stream; charset=utf-8")
	h.Set("Cache-Control", "no-cache")
	h.Set("Connection", "keep-alive")
	h.Set("X-Accel-Buffering", "no")
	if rc.channel != nil {
		h.Set("X-Gateway-Channel", rc.channel.Name)
	}

	flusher, _ := w.(http.Flusher)
	reader := getBufReader(resp.Body)
	defer putBufReader(reader)
	bw := getBufWriter(w)
	defer putBufWriter(bw)

	// 帧间空闲超时看门狗：防止上游 200 后首字前或中途假死长期占用连接
	var timedOut atomic.Bool
	var timer *time.Timer
	if idleTimeout > 0 && cancel != nil {
		timer = time.AfterFunc(idleTimeout, func() {
			timedOut.Store(true)
			cancel()
		})
		defer timer.Stop()
	}

	var est tokenEstimator
	started := false

	for {
		line, err := readLine(reader)
		if len(line) > 0 {
			if timer != nil {
				timer.Reset(idleTimeout)
			}
			if !started {
				w.WriteHeader(200)
				started = true
			}
			if rc.firstByte == 0 {
				rc.firstByte = time.Since(rc.start).Milliseconds()
			}
			if _, werr := bw.Write(line); werr != nil {
				rc.status = 499
				rc.errMsg = "客户端断开"
				return true, false, ""
			}
			// 仅当上游读缓冲已排空时才合并刷出到客户端，消除逐行 Flush 系统调用开销
			if reader.Buffered() == 0 {
				if ferr := bw.Flush(); ferr != nil {
					rc.status = 499
					rc.errMsg = "客户端断开"
					return true, false, ""
				}
				if flusher != nil {
					flusher.Flush()
				}
			}
			trimmed := bytes.TrimSpace(line)
			if bytes.HasPrefix(trimmed, sseDataPrefix) {
				payload := bytes.TrimSpace(trimmed[5:])
				if len(payload) > 0 && !bytes.Equal(payload, sseDoneToken) {
					a.parseStreamChunk(payload, rc, &est)
				}
			}
		}
		if err != nil {
			if err == io.EOF {
				break
			}
			msg := "上游流中断: " + err.Error()
			if timedOut.Load() {
				msg = "上游流空闲超时"
			}
			if !started {
				return false, true, msg
			}
			_ = bw.Flush()
			if flusher != nil {
				flusher.Flush()
			}
			rc.status = 502
			rc.errMsg = msg
			return true, false, ""
		}
	}
	if !started {
		return false, true, "上游返回空流"
	}
	if bw.Buffered() > 0 {
		_ = bw.Flush()
	}
	if flusher != nil {
		flusher.Flush()
	}
	rc.status = 200
	if !rc.usageFromUpstream || rc.totalTokens == 0 {
		if rc.completionTokens == 0 {
			rc.completionTokens = est.Tokens()
		}
		rc.totalTokens = rc.promptTokens + rc.completionTokens
	}
	return true, false, ""
}

var (
	sseContentKey        = []byte(`"content"`)
	sseReasoningKey      = []byte(`"reasoning_content"`)
	sseReasoningShortKey = []byte(`"reasoning"`)
	sseTextKey           = []byte(`"text"`)
)

// extractJSONStringAfter 零分配扫描 JSON 键后的字符串值并直接累加 Token 估算
func extractJSONStringAfter(payload, key []byte, est *tokenEstimator) {
	idx := bytes.Index(payload, key)
	if idx < 0 {
		return
	}
	rest := payload[idx+len(key):]
	i := 0
	for i < len(rest) && (rest[i] == ' ' || rest[i] == '\t') {
		i++
	}
	if i >= len(rest) || rest[i] != ':' {
		return
	}
	i++
	for i < len(rest) && (rest[i] == ' ' || rest[i] == '\t') {
		i++
	}
	if i >= len(rest) || rest[i] != '"' {
		return
	}
	i++
	start := i
	for i < len(rest) {
		c := rest[i]
		if c == '\\' {
			i += 2
			continue
		}
		if c == '"' {
			est.AddBytes(rest[start:i])
			return
		}
		i++
	}
}

// parseStreamChunk 从 SSE 数据块中提取 usage 与正文，仅在含 usage 时执行 JSON 反序列化
func (a *App) parseStreamChunk(payload []byte, rc *relayCtx, est *tokenEstimator) {
	if !bytes.Contains(payload, usageKeyBytes) {
		if !rc.usageFromUpstream {
			extractJSONStringAfter(payload, sseContentKey, est)
			if bytes.Contains(payload, sseReasoningKey) {
				extractJSONStringAfter(payload, sseReasoningKey, est)
			} else {
				extractJSONStringAfter(payload, sseReasoningShortKey, est)
			}
			extractJSONStringAfter(payload, sseTextKey, est)
		}
		return
	}
	var obj struct {
		Usage *struct {
			PromptTokens     int `json:"prompt_tokens"`
			CompletionTokens int `json:"completion_tokens"`
			TotalTokens      int `json:"total_tokens"`
			InputTokens      int `json:"input_tokens"`
			OutputTokens     int `json:"output_tokens"`
		} `json:"usage"`
	}
	if err := json.Unmarshal(payload, &obj); err != nil || obj.Usage == nil {
		return
	}
	p, c := obj.Usage.PromptTokens, obj.Usage.CompletionTokens
	if p == 0 {
		p = obj.Usage.InputTokens
	}
	if c == 0 {
		c = obj.Usage.OutputTokens
	}
	if p > 0 || c > 0 {
		rc.promptTokens = p
		rc.completionTokens = c
		rc.totalTokens = obj.Usage.TotalTokens
		if rc.totalTokens == 0 {
			rc.totalTokens = p + c
		}
		rc.usageFromUpstream = true
	}
}

// ---------- 用量 ----------

type usageInfo struct {
	PromptTokens     int
	CompletionTokens int
	TotalTokens      int
}

func (a *App) extractUsageJSON(body []byte, rc *relayCtx) {
	if !bytes.Contains(body, usageKeyBytes) {
		return
	}
	var obj struct {
		Usage *struct {
			PromptTokens     int `json:"prompt_tokens"`
			CompletionTokens int `json:"completion_tokens"`
			TotalTokens      int `json:"total_tokens"`
			InputTokens      int `json:"input_tokens"`
			OutputTokens     int `json:"output_tokens"`
		} `json:"usage"`
	}
	if err := json.Unmarshal(body, &obj); err != nil || obj.Usage == nil {
		return
	}
	p, c := obj.Usage.PromptTokens, obj.Usage.CompletionTokens
	if p == 0 {
		p = obj.Usage.InputTokens
	}
	if c == 0 {
		c = obj.Usage.OutputTokens
	}
	total := obj.Usage.TotalTokens
	if total == 0 {
		total = p + c
	}
	if total > 0 {
		rc.promptTokens, rc.completionTokens, rc.totalTokens = p, c, total
		rc.usageFromUpstream = true
	}
}

// estimateUsage 上游没给 usage 时的兜底估算
func (a *App) estimateUsage(reqBody, respBody []byte, rc *relayCtx) {
	if rc.promptTokens == 0 && len(reqBody) > 0 {
		var obj struct {
			Messages []struct {
				Content any `json:"content"`
			} `json:"messages"`
			Prompt any `json:"prompt"`
		}
		if json.Unmarshal(reqBody, &obj) == nil {
			var sb strings.Builder
			for _, m := range obj.Messages {
				sb.WriteString(contentToText(m.Content))
			}
			if s, ok := obj.Prompt.(string); ok {
				sb.WriteString(s)
			}
			rc.promptTokens = estimateTokens(sb.String())
		}
	}
	if rc.completionTokens == 0 && len(respBody) > 0 {
		var obj struct {
			Choices []struct {
				Message struct {
					Content string `json:"content"`
				} `json:"message"`
				Text string `json:"text"`
			} `json:"choices"`
		}
		if json.Unmarshal(respBody, &obj) == nil {
			var sb strings.Builder
			for _, c := range obj.Choices {
				sb.WriteString(c.Message.Content)
				sb.WriteString(c.Text)
			}
			rc.completionTokens = estimateTokens(sb.String())
		}
	}
	rc.totalTokens = rc.promptTokens + rc.completionTokens
}

func contentToText(v any) string {
	switch t := v.(type) {
	case string:
		return t
	case []any:
		var sb strings.Builder
		for _, item := range t {
			if m, ok := item.(map[string]any); ok {
				if s, ok := m["text"].(string); ok {
					sb.WriteString(s)
				}
			}
		}
		return sb.String()
	}
	return ""
}

// estimateTokens 粗略估算：中日韩字符按 1 token，其余按 4 字符 1 token
func estimateTokens(s string) int {
	if s == "" {
		return 0
	}
	cjk, other := 0, 0
	for _, r := range s {
		if r >= 0x2E80 {
			cjk++
		} else {
			other++
		}
	}
	n := cjk + other/4
	if n == 0 && other > 0 {
		n = 1
	}
	return n
}

// ---------- 上游地址 ----------

func buildUpstreamURL(ch *Channel, reqPath, rawQuery, model, azureVersion string) (string, error) {
	base := ch.cleanBaseURL
	if base == "" {
		base = strings.TrimRight(ch.BaseURL, "/")
	}
	p := reqPath
	if i := strings.Index(p, "?"); i >= 0 {
		if rawQuery == "" {
			rawQuery = p[i+1:]
		}
		p = p[:i]
	}

	switch ch.Type {
	case "anthropic":
		if ch.isV1Base || (ch.cleanBaseURL == "" && strings.HasSuffix(base, "/v1")) {
			return base + "/messages", nil
		}
		return base + "/v1/messages", nil

	case "azure":
		if ch.cleanAzureBase != "" {
			base = ch.cleanAzureBase
		} else {
			base = strings.TrimSuffix(base, "/openai")
		}
		ver := ch.APIVersion
		if ver == "" {
			ver = azureVersion
		}
		if ver == "" {
			ver = "2024-02-01"
		}
		switch {
		case strings.HasSuffix(p, "/chat/completions"):
			return base + "/openai/deployments/" + model + "/chat/completions?api-version=" + ver, nil
		case strings.HasSuffix(p, "/completions"):
			return base + "/openai/deployments/" + model + "/completions?api-version=" + ver, nil
		case strings.HasSuffix(p, "/embeddings"):
			return base + "/openai/deployments/" + model + "/embeddings?api-version=" + ver, nil
		}
		if rawQuery != "" {
			return base + p + "?" + rawQuery, nil
		}
		return base + p, nil

	default:
		if (ch.isV1Base || (ch.cleanBaseURL == "" && strings.HasSuffix(base, "/v1"))) && strings.HasPrefix(p, "/v1/") {
			p = strings.TrimPrefix(p, "/v1")
		}
		if !strings.HasPrefix(p, "/") {
			p = "/" + p
		}
		if rawQuery != "" {
			return base + p + "?" + rawQuery, nil
		}
		return base + p, nil
	}
}

func applyChannelHeaders(req *http.Request, ch *Channel) {
	if ch.parsedHeaders != nil {
		for k, v := range ch.parsedHeaders {
			if k == "Host" {
				req.Host = v
				continue
			}
			req.Header[k] = []string{v}
		}
		return
	}
	applyExtraHeaders(req, ch.ExtraHeaders)
}

func applyExtraHeaders(req *http.Request, raw string) {
	if raw == "" {
		return
	}
	var m map[string]string
	if err := json.Unmarshal([]byte(raw), &m); err != nil {
		return
	}
	for k, v := range m {
		if strings.EqualFold(k, "Host") {
			req.Host = v
			continue
		}
		req.Header.Set(k, v)
	}
}

func contextWithTimeout(sec int) (context.Context, context.CancelFunc) {
	if sec <= 0 {
		sec = 300
	}
	return context.WithTimeout(context.Background(), time.Duration(sec)*time.Second)
}

var bufReaderPool = sync.Pool{
	New: func() any {
		return bufio.NewReaderSize(nil, 64*1024)
	},
}

func getBufReader(r io.Reader) *bufio.Reader {
	br := bufReaderPool.Get().(*bufio.Reader)
	br.Reset(r)
	return br
}

func putBufReader(br *bufio.Reader) {
	br.Reset(nil)
	bufReaderPool.Put(br)
}

// joinURL 拼接上游地址，自动避免 /v1/v1 重复
func joinURL(base, p string) string {
	base = strings.TrimRight(base, "/")
	if strings.HasSuffix(base, "/v1") && strings.HasPrefix(p, "/v1/") {
		p = strings.TrimPrefix(p, "/v1")
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	return base + p
}
