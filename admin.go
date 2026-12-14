package main

import (
	"context"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// ---------- 统计 ----------

func (a *App) handleStats(w http.ResponseWriter, r *http.Request) {
	st, err := a.Stats()
	if err != nil {
		apiErr(w, 500, "统计失败："+err.Error())
		return
	}
	writeJSON(w, 200, st)
}

// ---------- 渠道 ----------

func (a *App) handleListChannels(w http.ResponseWriter, r *http.Request) {
	list, err := a.ListChannels(false)
	if err != nil {
		apiErr(w, 500, "读取渠道失败")
		return
	}
	if list == nil {
		list = []*Channel{}
	}
	writeJSON(w, 200, map[string]any{"items": list})
}

type channelReq struct {
	Name         string          `json:"name"`
	Type         string          `json:"type"`
	BaseURL      string          `json:"base_url"`
	APIKey       string          `json:"api_key"`
	APIVersion   string          `json:"api_version"`
	Models       string          `json:"models"`
	ModelMapping json.RawMessage `json:"model_mapping"`
	ExtraHeaders json.RawMessage `json:"extra_headers"`
	Weight       int             `json:"weight"`
	Priority     int             `json:"priority"`
	Timeout      int             `json:"timeout"`
	Enabled      *bool           `json:"enabled"`
}

func (a *App) bindChannel(r *http.Request, c *Channel) error {
	var req channelReq
	if err := readJSON(r, &req); err != nil {
		return fmt.Errorf("请求格式错误")
	}
	if strings.TrimSpace(req.Name) == "" {
		return fmt.Errorf("渠道名称不能为空")
	}
	if strings.TrimSpace(req.BaseURL) == "" {
		return fmt.Errorf("接口地址不能为空")
	}
	if !strings.HasPrefix(req.BaseURL, "http://") && !strings.HasPrefix(req.BaseURL, "https://") {
		return fmt.Errorf("接口地址需以 http:// 或 https:// 开头")
	}
	switch req.Type {
	case "openai", "azure", "anthropic", "custom":
	case "":
		req.Type = "openai"
	default:
		return fmt.Errorf("不支持的渠道类型: %s", req.Type)
	}
	c.Name = truncate(strings.TrimSpace(req.Name), 80)
	c.Type = req.Type
	c.BaseURL = strings.TrimSpace(req.BaseURL)
	if req.APIKey != "" {
		keys := splitKeys(req.APIKey)
		c.APIKey = strings.Join(keys, "\n")
	}
	c.APIVersion = strings.TrimSpace(req.APIVersion)
	c.Models = normalizeModels(req.Models)

	mm, err := parseJSONField(req.ModelMapping, "模型映射")
	if err != nil {
		return err
	}
	c.ModelMapping = mm

	eh, err := parseHeaderField(req.ExtraHeaders)
	if err != nil {
		return err
	}
	c.ExtraHeaders = eh

	c.Weight = req.Weight
	if c.Weight <= 0 {
		c.Weight = 1
	}
	c.Priority = req.Priority
	c.Timeout = req.Timeout
	if req.Enabled != nil {
		c.Enabled = *req.Enabled
	} else if c.ID == 0 {
		c.Enabled = true
	}
	return nil
}

// parseJSONField 接受 JSON 对象，也接受「内容为 JSON 对象的字符串」（前端 textarea 直接提交字符串）
func parseJSONField(raw json.RawMessage, name string) (string, error) {
	s := strings.TrimSpace(string(raw))
	if s == "" || s == "null" || s == "{}" || s == `""` {
		return "", nil
	}
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		var str string
		if err2 := json.Unmarshal(raw, &str); err2 != nil {
			return "", fmt.Errorf("%s 不是合法的 JSON 对象", name)
		}
		str = strings.TrimSpace(str)
		if str == "" {
			return "", nil
		}
		if err3 := json.Unmarshal([]byte(str), &m); err3 != nil {
			return "", fmt.Errorf("%s 不是合法的 JSON 对象，请检查引号与括号", name)
		}
	}
	b, err := json.Marshal(m)
	if err != nil {
		return "", fmt.Errorf("%s 序列化失败", name)
	}
	return string(b), nil
}

// parseHeaderField 额外请求头统一转成 map[string]string
func parseHeaderField(raw json.RawMessage) (string, error) {
	s, err := parseJSONField(raw, "额外请求头")
	if err != nil || s == "" {
		return s, err
	}
	var m map[string]any
	if err := json.Unmarshal([]byte(s), &m); err != nil {
		return "", fmt.Errorf("额外请求头格式错误")
	}
	out := map[string]string{}
	for k, v := range m {
		switch t := v.(type) {
		case string:
			out[k] = t
		case float64:
			out[k] = strconv.FormatFloat(t, 'f', -1, 64)
		case bool:
			out[k] = strconv.FormatBool(t)
		case nil:
			continue
		default:
			b, _ := json.Marshal(t)
			out[k] = string(b)
		}
	}
	if len(out) == 0 {
		return "", nil
	}
	b, _ := json.Marshal(out)
	return string(b), nil
}

func normalizeModels(s string) string {
	parts := strings.FieldsFunc(s, func(r rune) bool {
		return r == ',' || r == '\n' || r == ' ' || r == ';' || r == '，'
	})
	out := []string{}
	seen := map[string]bool{}
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p == "" || seen[p] {
			continue
		}
		seen[p] = true
		out = append(out, p)
	}
	return strings.Join(out, ",")
}

func (a *App) handleCreateChannel(w http.ResponseWriter, r *http.Request) {
	c := &Channel{}
	if err := a.bindChannel(r, c); err != nil {
		apiErr(w, 400, err.Error())
		return
	}
	saved, err := a.SaveChannel(c)
	if err != nil {
		apiErr(w, 500, "保存失败："+err.Error())
		return
	}
	writeJSON(w, 200, saved)
}

func (a *App) handleUpdateChannel(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	c, err := a.GetChannel(id)
	if err != nil || c == nil {
		apiErr(w, 404, "渠道不存在")
		return
	}
	if err := a.bindChannel(r, c); err != nil {
		apiErr(w, 400, err.Error())
		return
	}
	saved, err := a.SaveChannel(c)
	if err != nil {
		apiErr(w, 500, "保存失败："+err.Error())
		return
	}
	writeJSON(w, 200, saved)
}

func (a *App) handleDeleteChannel(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err := a.DeleteChannel(id); err != nil {
		apiErr(w, 500, "删除失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true})
}

// handleToggleChannel 快速启停渠道
func (a *App) handleToggleChannel(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	var req struct {
		Enabled bool `json:"enabled"`
	}
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	c, err := a.GetChannel(id)
	if err != nil || c == nil {
		apiErr(w, 404, "渠道不存在")
		return
	}
	if err := a.ToggleChannel(id, req.Enabled); err != nil {
		apiErr(w, 500, "操作失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "enabled": req.Enabled})
}

// handleResetChannelCooldown 立即清除指定渠道的冷却状态
func (a *App) handleResetChannelCooldown(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	c, err := a.GetChannel(id)
	if err != nil || c == nil {
		apiErr(w, 404, "渠道不存在")
		return
	}
	a.clearChannelCooldown(id)
	a.invalidateStatsCache()
	writeJSON(w, 200, map[string]any{"ok": true})
}

// handleTestAllChannels 并发检测全部渠道
func (a *App) handleTestAllChannels(w http.ResponseWriter, r *http.Request) {
	list, err := a.ListChannels(false)
	if err != nil {
		apiErr(w, 500, "读取渠道失败")
		return
	}
	type result struct {
		ID        int64  `json:"id"`
		OK        bool   `json:"ok"`
		LatencyMs int    `json:"latency_ms"`
		Message   string `json:"message"`
	}
	results := make([]result, len(list))
	sem := make(chan struct{}, 4)
	var wg sync.WaitGroup
	for i, ch := range list {
		if !ch.Enabled {
			results[i] = result{ID: ch.ID, OK: false, Message: "已停用，跳过检测"}
			continue
		}
		wg.Add(1)
		go func(i int, ch *Channel) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			start := time.Now()
			msg, _, perr := a.probeChannel(ch)
			res := result{ID: ch.ID, LatencyMs: int(time.Since(start).Milliseconds())}
			if perr != nil {
				res.Message = perr.Error()
				a.MarkChannelError(ch.ID, perr.Error())
			} else {
				res.OK = true
				res.Message = msg
				a.MarkChannelOK(ch.ID)
			}
			results[i] = res
		}(i, ch)
	}
	wg.Wait()
	okCount := 0
	for _, r := range results {
		if r.OK {
			okCount++
		}
	}
	writeJSON(w, 200, map[string]any{"items": results, "ok_count": okCount, "total": len(results)})
}

// handleToggleToken 快速启停令牌
func (a *App) handleToggleToken(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	var req struct {
		Enabled bool `json:"enabled"`
	}
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	t, err := a.GetToken(id)
	if err != nil || t == nil {
		apiErr(w, 404, "令牌不存在")
		return
	}
	if err := a.ToggleToken(id, req.Enabled); err != nil {
		apiErr(w, 500, "操作失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "enabled": req.Enabled})
}

// handleExportLogs 导出 CSV（带 BOM，Excel 直接可读）
func (a *App) handleExportLogs(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	tokenID, _ := strconv.ParseInt(q.Get("token_id"), 10, 64)
	channelID, _ := strconv.ParseInt(q.Get("channel_id"), 10, 64)
	from, _ := strconv.ParseInt(q.Get("from"), 10, 64)
	to, _ := strconv.ParseInt(q.Get("to"), 10, 64)

	items, err := a.ExportLogs(LogQuery{
		TokenID:   tokenID,
		ChannelID: channelID,
		Status:    q.Get("status"),
		Model:     q.Get("model"),
		Search:    strings.TrimSpace(q.Get("q")),
		From:      from,
		To:        to,
	}, 20000)
	if err != nil {
		apiErr(w, 500, "导出失败")
		return
	}

	name := "logs_" + time.Now().Format("20060102_1504") + ".csv"
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="`+name+`"`)
	w.WriteHeader(200)
	_, _ = w.Write([]byte{0xEF, 0xBB, 0xBF})

	cw := csv.NewWriter(w)
	_ = cw.Write([]string{"时间", "令牌", "渠道", "模型", "上游模型", "输入Token", "输出Token", "总Token",
		"耗时(ms)", "首字(ms)", "状态", "流式", "重试", "客户端IP", "路径", "错误"})
	for _, l := range items {
		stream := "否"
		if l.Stream {
			stream = "是"
		}
		_ = cw.Write([]string{
			time.UnixMilli(l.CreatedAt).Format("2006-01-02 15:04:05"),
			l.TokenName, l.ChannelName, l.Model, l.UpstreamModel,
			strconv.Itoa(l.PromptTokens), strconv.Itoa(l.CompletionTokens), strconv.Itoa(l.TotalTokens),
			strconv.Itoa(l.LatencyMs), strconv.Itoa(l.FirstByteMs), strconv.Itoa(l.Status),
			stream, strconv.Itoa(l.Retries), l.ClientIP, l.Path, l.Error,
		})
	}
	cw.Flush()
}

// handleTestChannel 向渠道发一个极轻量请求，验证连通性
func (a *App) handleTestChannel(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	c, err := a.GetChannel(id)
	if err != nil || c == nil {
		apiErr(w, 404, "渠道不存在")
		return
	}
	start := time.Now()
	msg, count, err := a.probeChannel(c)
	latency := int(time.Since(start).Milliseconds())
	if err != nil {
		a.MarkChannelError(c.ID, err.Error())
		writeJSON(w, 200, map[string]any{"ok": false, "latency_ms": latency, "message": err.Error()})
		return
	}
	a.MarkChannelOK(c.ID)
	writeJSON(w, 200, map[string]any{"ok": true, "latency_ms": latency, "message": msg, "model_count": count})
}

// fetchUpstreamModels 直接问上游要模型清单，用于「模型映射」里下拉选择
func (a *App) fetchUpstreamModels(c *Channel) ([]string, error) {
	sec := a.SettingInt("request_timeout", 300)
	if sec > 25 {
		sec = 25 // 拉列表不需要等太久
	}
	ctx, cancel := contextWithTimeout(sec)
	defer cancel()

	base := strings.TrimRight(c.BaseURL, "/")
	var (
		url string
		req *http.Request
		err error
	)
	switch c.Type {
	case "anthropic":
		url = joinURL(c.BaseURL, "/v1/models")
		req, err = http.NewRequestWithContext(ctx, "GET", url, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("x-api-key", firstKey(c))
		req.Header.Set("anthropic-version", "2023-06-01")
	case "azure":
		base = strings.TrimSuffix(base, "/openai")
		ver := c.APIVersion
		if ver == "" {
			ver = a.Setting("azure_api_version")
		}
		if ver == "" {
			ver = "2024-02-01"
		}
		url = base + "/openai/models?api-version=" + ver
		req, err = http.NewRequestWithContext(ctx, "GET", url, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("api-key", firstKey(c))
	default:
		url = joinURL(c.BaseURL, "/models")
		req, err = http.NewRequestWithContext(ctx, "GET", url, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Authorization", "Bearer "+firstKey(c))
	}
	applyExtraHeaders(req, c.ExtraHeaders)

	resp, err := a.httpc().Do(req)
	if err != nil {
		return nil, fmt.Errorf("连接上游失败：%v", err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("上游返回 HTTP %d：%s", resp.StatusCode, shortBody(body))
	}

	// 兼容 {data:[{id}]} 与 {value:[{id}]} 两种格式
	var parsed struct {
		Data []struct {
			ID   string `json:"id"`
			Name string `json:"name"`
		} `json:"data"`
		Value []struct {
			ID   string `json:"id"`
			Name string `json:"name"`
		} `json:"value"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil, fmt.Errorf("无法解析上游返回的模型列表")
	}
	seen := map[string]bool{}
	out := []string{}
	add := func(id, name string) {
		if id == "" {
			id = name
		}
		if id == "" || seen[id] {
			return
		}
		seen[id] = true
		out = append(out, id)
	}
	for _, m := range parsed.Data {
		add(m.ID, m.Name)
	}
	for _, m := range parsed.Value {
		add(m.ID, m.Name)
	}
	sort.Strings(out)
	if len(out) > 300 {
		out = out[:300]
	}
	return out, nil
}


// handleRouteTest 模拟指定模型与路径在当前渠道配置下的路由命中顺序
func (a *App) handleRouteTest(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Model string `json:"model"`
		Path  string `json:"path"`
	}
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	model := strings.TrimSpace(req.Model)
	path := defaultStr(strings.TrimSpace(req.Path), "/v1/chat/completions")
	if model == "" {
		apiErr(w, 400, "请填写要测试的模型名")
		return
	}
	list := a.candidates(model, path)
	type routeItem struct {
		ID          int64  `json:"id"`
		Name        string `json:"name"`
		Type        string `json:"type"`
		Priority    int    `json:"priority"`
		Weight      int    `json:"weight"`
		MappedModel string `json:"mapped_model"`
		KeyCount    int    `json:"key_count"`
		LastError   string `json:"last_error"`
	}
	out := make([]routeItem, 0, len(list))
	for _, ch := range list {
		out = append(out, routeItem{
			ID:          ch.ID,
			Name:        ch.Name,
			Type:        ch.Type,
			Priority:    ch.Priority,
			Weight:      ch.Weight,
			MappedModel: mapModel(ch, model),
			KeyCount:    len(splitKeys(ch.APIKey)),
			LastError:   ch.LastError,
		})
	}
	writeJSON(w, 200, map[string]any{"model": model, "path": path, "items": out})
}

// handleProbeChannel 供前端在未保存渠道时测试连通性
func (a *App) handleProbeChannel(w http.ResponseWriter, r *http.Request) {
	var req channelReq
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	if strings.TrimSpace(req.BaseURL) == "" {
		apiErr(w, 400, "请先填写接口地址")
		return
	}
	ch := &Channel{
		Type:         defaultStr(req.Type, "openai"),
		BaseURL:      strings.TrimSpace(req.BaseURL),
		APIKey:       strings.Join(splitKeys(req.APIKey), "\n"),
		APIVersion:   strings.TrimSpace(req.APIVersion),
		Models:       normalizeModels(req.Models),
		ExtraHeaders: rawOrEmptyString(req.ExtraHeaders),
	}
	start := time.Now()
	msg, count, err := a.probeChannel(ch)
	latency := int(time.Since(start).Milliseconds())
	if err != nil {
		writeJSON(w, 200, map[string]any{"ok": false, "latency_ms": latency, "message": err.Error()})
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "latency_ms": latency, "message": msg, "model_count": count})
}

// handleUpstreamModels 供前端在未保存渠道时也能拉取上游模型
func (a *App) handleUpstreamModels(w http.ResponseWriter, r *http.Request) {
	var req channelReq
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	if strings.TrimSpace(req.BaseURL) == "" {
		apiErr(w, 400, "请先填写接口地址")
		return
	}
	ch := &Channel{
		Type:         defaultStr(req.Type, "openai"),
		BaseURL:      strings.TrimSpace(req.BaseURL),
		APIKey:       strings.Join(splitKeys(req.APIKey), "\n"),
		APIVersion:   strings.TrimSpace(req.APIVersion),
		ExtraHeaders: rawOrEmptyString(req.ExtraHeaders),
	}
	models, err := a.fetchUpstreamModels(ch)
	if err != nil {
		apiErr(w, 502, err.Error())
		return
	}
	writeJSON(w, 200, map[string]any{"items": models, "count": len(models)})
}

func rawOrEmptyString(raw json.RawMessage) string {
	s := strings.TrimSpace(string(raw))
	if s == "" || s == "null" || s == "{}" {
		return ""
	}
	var m map[string]any
	if json.Unmarshal(raw, &m) == nil {
		b, _ := json.Marshal(m)
		return string(b)
	}
	var str string
	if json.Unmarshal(raw, &str) == nil {
		return strings.TrimSpace(str)
	}
	return ""
}

func (a *App) probeChannel(c *Channel) (string, int, error) {
	ctx, cancel := contextWithTimeout(a.SettingInt("request_timeout", 300))
	defer cancel()

	switch c.Type {
	case "anthropic":
		body := fmt.Sprintf(`{"model":%q,"max_tokens":1,"messages":[{"role":"user","content":"hi"}]}`, firstModel(c))
		req, err := http.NewRequestWithContext(ctx, "POST", joinURL(c.BaseURL, "/v1/messages"), strings.NewReader(body))
		if err != nil {
			return "", 0, err
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("x-api-key", firstKey(c))
		req.Header.Set("anthropic-version", "2023-06-01")
		applyExtraHeaders(req, c.ExtraHeaders)
		resp, err := a.httpc().Do(req)
		if err != nil {
			return "", 0, err
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		if resp.StatusCode >= 400 {
			return "", 0, fmt.Errorf("HTTP %d: %s", resp.StatusCode, shortBody(b))
		}
		return "连接正常（Anthropic 协议）", 0, nil

	case "azure":
		azBase := strings.TrimSuffix(strings.TrimRight(c.BaseURL, "/"), "/openai")
		ver := defaultStr(c.APIVersion, defaultStr(a.Setting("azure_api_version"), "2024-02-01"))
		u := azBase + "/openai/models?api-version=" + ver
		req, err := http.NewRequestWithContext(ctx, "GET", u, nil)
		if err != nil {
			return "", 0, err
		}
		req.Header.Set("api-key", firstKey(c))
		applyExtraHeaders(req, c.ExtraHeaders)
		resp, err := a.httpc().Do(req)
		if err != nil {
			return "", 0, err
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 8192))
		if resp.StatusCode >= 400 {
			return "", 0, fmt.Errorf("HTTP %d: %s", resp.StatusCode, shortBody(b))
		}
		return "连接正常（Azure OpenAI）", 0, nil

	default:
		u := joinURL(c.BaseURL, "/models")
		req, err := http.NewRequestWithContext(ctx, "GET", u, nil)
		if err != nil {
			return "", 0, err
		}
		req.Header.Set("Authorization", "Bearer "+firstKey(c))
		applyExtraHeaders(req, c.ExtraHeaders)
		resp, err := a.httpc().Do(req)
		if err != nil {
			return "", 0, err
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		if resp.StatusCode >= 400 {
			return "", 0, fmt.Errorf("HTTP %d: %s", resp.StatusCode, shortBody(b))
		}
		var out struct {
			Data []struct {
				ID string `json:"id"`
			} `json:"data"`
		}
		_ = json.Unmarshal(b, &out)
		return fmt.Sprintf("连接正常，返回 %d 个模型", len(out.Data)), len(out.Data), nil
	}
}

func firstKey(c *Channel) string {
	keys := splitKeys(c.APIKey)
	if len(keys) > 0 {
		return keys[0]
	}
	return ""
}

func firstModel(c *Channel) string {
	ms := splitModels(c.Models)
	if len(ms) > 0 {
		return ms[0]
	}
	return "claude-3-5-sonnet-20241022"
}

func shortBody(b []byte) string {
	s := strings.TrimSpace(string(b))
	if len([]rune(s)) > 300 {
		return truncate(s, 300) + "..."
	}
	return s
}

func defaultStr(a, b string) string {
	if a != "" {
		return a
	}
	return b
}

// ---------- 令牌 ----------

func (a *App) handleListTokens(w http.ResponseWriter, r *http.Request) {
	list, err := a.ListTokens()
	if err != nil {
		apiErr(w, 500, "读取令牌失败")
		return
	}
	if list == nil {
		list = []*Token{}
	}
	writeJSON(w, 200, map[string]any{"items": list})
}

type tokenReq struct {
	Name          string `json:"name"`
	Quota         int64  `json:"quota"`
	ExpiresAt     int64  `json:"expires_at"`
	AllowedModels string `json:"allowed_models"`
	RateLimit     int    `json:"rate_limit"`
	Enabled       *bool  `json:"enabled"`
	Note          string `json:"note"`
}

func (a *App) handleCreateToken(w http.ResponseWriter, r *http.Request) {
	var req tokenReq
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	if strings.TrimSpace(req.Name) == "" {
		req.Name = "默认令牌"
	}
	t := &Token{
		Name:          truncate(strings.TrimSpace(req.Name), 60),
		Quota:         req.Quota,
		ExpiresAt:     req.ExpiresAt,
		AllowedModels: normalizeModels(req.AllowedModels),
		RateLimit:     req.RateLimit,
		Note:          truncate(req.Note, 200),
		Enabled:       true,
	}
	if req.Enabled != nil {
		t.Enabled = *req.Enabled
	}
	if t.Quota < 0 {
		t.Quota = 0
	}
	saved, err := a.SaveToken(t)
	if err != nil {
		apiErr(w, 500, "创建失败："+err.Error())
		return
	}
	writeJSON(w, 200, saved)
}

func (a *App) handleUpdateToken(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	t, err := a.GetToken(id)
	if err != nil || t == nil {
		apiErr(w, 404, "令牌不存在")
		return
	}
	var req tokenReq
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	if strings.TrimSpace(req.Name) != "" {
		t.Name = truncate(strings.TrimSpace(req.Name), 60)
	}
	if req.Quota < 0 {
		req.Quota = 0
	}
	t.Quota = req.Quota
	t.ExpiresAt = req.ExpiresAt
	t.AllowedModels = normalizeModels(req.AllowedModels)
	t.RateLimit = req.RateLimit
	t.Note = truncate(req.Note, 200)
	if req.Enabled != nil {
		t.Enabled = *req.Enabled
	}
	if _, err := a.SaveToken(t); err != nil {
		apiErr(w, 500, "保存失败："+err.Error())
		return
	}
	writeJSON(w, 200, t)
}

func (a *App) handleDeleteToken(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err := a.DeleteToken(id); err != nil {
		apiErr(w, 500, "删除失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true})
}

func (a *App) handleResetToken(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err := a.ResetTokenUsage(id); err != nil {
		apiErr(w, 500, "重置失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true})
}

func (a *App) handleRegenerateToken(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	t, err := a.GetToken(id)
	if err != nil || t == nil {
		apiErr(w, 404, "令牌不存在")
		return
	}
	key, err := a.RegenerateTokenKey(id)
	if err != nil {
		apiErr(w, 500, "重置密钥失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "key": key})
}

// ---------- 日志 ----------

func (a *App) handleLogs(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	size, _ := strconv.Atoi(q.Get("size"))
	tokenID, _ := strconv.ParseInt(q.Get("token_id"), 10, 64)
	channelID, _ := strconv.ParseInt(q.Get("channel_id"), 10, 64)
	from, _ := strconv.ParseInt(q.Get("from"), 10, 64)
	to, _ := strconv.ParseInt(q.Get("to"), 10, 64)

	items, total, err := a.QueryLogs(LogQuery{
		Page:      page,
		Size:      size,
		TokenID:   tokenID,
		ChannelID: channelID,
		Status:    q.Get("status"),
		Model:     q.Get("model"),
		Search:    strings.TrimSpace(q.Get("q")),
		From:      from,
		To:        to,
	})
	if err != nil {
		apiErr(w, 500, "查询日志失败")
		return
	}
	writeJSON(w, 200, map[string]any{
		"items":  items,
		"total":  total,
		"page":   maxInt(page, 1),
		"size":   maxInt(size, 20),
		"models": a.DistinctLogModels(50),
	})
}

func (a *App) handleClearLogs(w http.ResponseWriter, r *http.Request) {
	if err := a.ClearLogs(); err != nil {
		apiErr(w, 500, "清空失败")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true})
}

// ---------- 设置 ----------

func (a *App) handleGetSettings(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, map[string]any{
		"settings":    a.AllSettings(),
		"cert_status": a.CertStatus(),
		"version":     version,
		"uptime":      int(time.Since(a.started).Seconds()),
		"data_dir":    a.dataDir,
	})
}

func (a *App) handleCertStatus(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, a.CertStatus())
}

func (a *App) handleCertIssue(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
	defer cancel()
	st, err := a.IssueCertNow(ctx)
	if err != nil {
		writeJSON(w, 400, map[string]any{"ok": false, "error": err.Error(), "cert_status": st})
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "cert_status": st})
}

var editableSettings = map[string]bool{
	"site_name":          true,
	"max_retries":        true,
	"request_timeout":    true,
	"header_timeout":     true,
	"log_retention_days": true,
	"allow_admin_relay":  true,
	"default_max_tokens":  true,
	"disable_failover_on": true,
	"azure_api_version":   true,
	"session_ttl_hours":  true,
	"proxy_url":           true,
	"domain":              true,
	"https_enabled":       true,
	"acme_email":          true,
	"https_addr":          true,
	"http_challenge_addr": true,
}

func (a *App) handleSaveSettings(w http.ResponseWriter, r *http.Request) {
	var req map[string]string
	if err := readJSON(r, &req); err != nil {
		apiErr(w, 400, "请求格式错误")
		return
	}
	tlsChanged := false
	for k, v := range req {
		if !editableSettings[k] {
			continue
		}
		v = strings.TrimSpace(v)
		switch k {
		case "site_name":
			if v == "" {
				v = "AI Gateway"
			}
			v = truncate(v, 40)
		case "max_retries":
			n, err := strconv.Atoi(v)
			if err != nil || n < 0 || n > 10 {
				apiErr(w, 400, "重试次数需为 0-10 的整数")
				return
			}
		case "request_timeout":
			n, err := strconv.Atoi(v)
			if err != nil || n < 5 || n > 3600 {
				apiErr(w, 400, "请求超时需为 5-3600 秒")
				return
			}
		case "header_timeout":
			n, err := strconv.Atoi(v)
			if err != nil || n < 5 || n > 300 {
				apiErr(w, 400, "首字超时需为 5-300 秒")
				return
			}
		case "log_retention_days":
			n, err := strconv.Atoi(v)
			if err != nil || n < 0 || n > 3650 {
				apiErr(w, 400, "日志保留天数需为 0-3650")
				return
			}
		case "default_max_tokens":
			n, err := strconv.Atoi(v)
			if err != nil || n < 1 || n > 128000 {
				apiErr(w, 400, "默认最大 Token 需为 1-128000")
				return
			}
		case "disable_failover_on":
			if v != "" {
				var codes []string
				for _, p := range strings.FieldsFunc(v, func(r rune) bool {
					return r == ',' || r == ' ' || r == ';'
				}) {
					code, err := strconv.Atoi(strings.TrimSpace(p))
					if err != nil || code < 400 || code > 599 {
						apiErr(w, 400, "禁止故障转移状态码需为 400-599 之间的整数（逗号分隔）")
						return
					}
					codes = append(codes, strconv.Itoa(code))
				}
				v = strings.Join(codes, ",")
			}
		case "azure_api_version":
			if v == "" {
				v = "2024-02-01"
			}
			v = truncate(v, 40)
		case "session_ttl_hours":
			n, err := strconv.Atoi(v)
			if err != nil || n < 1 || n > 8760 {
				apiErr(w, 400, "登录有效期需为 1-8760 小时")
				return
			}
		case "proxy_url":
			if v != "" && !strings.HasPrefix(v, "http://") && !strings.HasPrefix(v, "https://") && !strings.HasPrefix(v, "socks5://") {
				apiErr(w, 400, "代理地址需以 http:// https:// socks5:// 开头")
				return
			}
		case "domain":
			if v != "" {
				domains := normalizeDomains(v)
				if len(domains) == 0 {
					apiErr(w, 400, "请输入合法的域名（例如 gw.example.com）")
					return
				}
				for _, d := range domains {
					if !isValidDomain(d) {
						apiErr(w, 400, "域名格式不合法: "+d)
						return
					}
				}
				v = strings.Join(domains, ",")
			}
			tlsChanged = true
		case "https_enabled":
			if v != "1" {
				v = "0"
			}
			tlsChanged = true
		case "acme_email":
			if v != "" && (!strings.Contains(v, "@") || len(v) > 120) {
				apiErr(w, 400, "邮箱格式不正确")
				return
			}
			tlsChanged = true
		case "https_addr":
			if v == "" {
				v = ":443"
			}
			tlsChanged = true
		case "http_challenge_addr":
			if v == "" {
				v = ":80"
			}
			tlsChanged = true
		}
		if err := a.SetSetting(k, v); err != nil {
			apiErr(w, 500, "保存失败")
			return
		}
		if k == "proxy_url" || k == "header_timeout" || k == "request_timeout" {
			a.rebuildClient()
		}
	}
	if tlsChanged {
		a.reloadTLS()
	}
	writeJSON(w, 200, map[string]any{"ok": true, "settings": a.AllSettings(), "cert_status": a.CertStatus()})
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
