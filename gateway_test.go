package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func newTestApp(t *testing.T) *App {
	t.Helper()
	app, err := NewApp(t.TempDir(), false)
	if err != nil {
		t.Fatalf("NewApp 失败: %v", err)
	}
	t.Cleanup(app.Close)
	return app
}

func TestRateLimiterSlidingWindow(t *testing.T) {
	rl := newRateLimiter()
	if !rl.allow(1, 2) {
		t.Fatal("第 1 次请求应放行")
	}
	if !rl.allow(1, 2) {
		t.Fatal("第 2 次请求应放行")
	}
	if rl.allow(1, 2) {
		t.Fatal("第 3 次请求应被限流")
	}
	if !rl.allow(2, 1) {
		t.Fatal("不同 Token ID 不应互相影响")
	}
}

func TestChannelCooldownAndFallback(t *testing.T) {
	app := newTestApp(t)
	c1, err := app.SaveChannel(&Channel{
		Name: "ch1", Type: "openai", BaseURL: "https://a.example.com",
		Models: "gpt-4o", Priority: 10, Weight: 1, Enabled: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	c2, err := app.SaveChannel(&Channel{
		Name: "ch2", Type: "openai", BaseURL: "https://b.example.com",
		Models: "gpt-4o", Priority: 5, Weight: 1, Enabled: true,
	})
	if err != nil {
		t.Fatal(err)
	}

	got := app.candidates("gpt-4o", "/v1/chat/completions")
	if len(got) != 2 || got[0].ID != c1.ID {
		t.Fatalf("正常情况应优先高优先级渠道 ch1，实际: %+v", got)
	}

	// 连续失败 2 次触发 ch1 冷却，ch2 应排到前面
	app.recordChannelFailure(c1.ID)
	app.recordChannelFailure(c1.ID)
	if !app.isChannelCooling(c1.ID) {
		t.Fatal("ch1 应进入冷却状态")
	}
	got = app.candidates("gpt-4o", "/v1/chat/completions")
	if len(got) != 2 || got[0].ID != c2.ID {
		t.Fatalf("ch1 冷却后应优先 ch2，实际: %+v", got)
	}

	// 所有渠道都冷却时应兜底返回全部候选，避免无渠道可用
	app.recordChannelFailure(c2.ID)
	app.recordChannelFailure(c2.ID)
	got = app.candidates("gpt-4o", "/v1/chat/completions")
	if len(got) != 2 {
		t.Fatalf("全冷却时应兜底返回所有候选渠道，实际数量: %d", len(got))
	}

	app.clearChannelCooldown(c1.ID)
	if app.isChannelCooling(c1.ID) {
		t.Fatal("清除冷却后 ch1 应恢复正常")
	}
}

func TestKeyCooldown(t *testing.T) {
	app := newTestApp(t)
	app.recordKeyCooldown(1, "sk-bad", 401)
	if !app.isKeyCooling(1, "sk-bad") {
		t.Fatal("401 错误后 Key 应进入冷却")
	}
	if app.isKeyCooling(1, "sk-good") {
		t.Fatal("未失败的 Key 不应处于冷却")
	}
}

func TestDisableFailoverOnSetting(t *testing.T) {
	app := newTestApp(t)
	if err := app.SetSetting("disable_failover_on", "400,429"); err != nil {
		t.Fatal(err)
	}
	if !app.isFailoverDisabled(429) {
		t.Fatal("429 应被配置为禁止故障转移")
	}
	if app.isFailoverDisabled(502) {
		t.Fatal("502 不应被禁止故障转移")
	}

	rec := httptest.NewRecorder()
	rc := &relayCtx{}
	handled, retryable, _, status := app.writeUpstreamError(rec, rc, &Channel{ID: 1, Name: "test"}, 429, []byte(`{"error":"rate limit"}`))
	if !handled || retryable || status != 429 {
		t.Fatalf("禁止故障转移后应直接返回客户端，got handled=%v retryable=%v status=%d", handled, retryable, status)
	}
}

func TestAnthropicPathAndPromptEstimate(t *testing.T) {
	ch := &Channel{Type: "anthropic"}
	if !channelSupportsPath(ch, "/v1/chat/completions") {
		t.Fatal("Anthropic 渠道应支持 /v1/chat/completions")
	}
	if !channelSupportsPath(ch, "/v1/messages") {
		t.Fatal("Anthropic 渠道应支持原生 /v1/messages")
	}

	obj := map[string]any{
		"system": "你是一个专业助手",
		"messages": []any{
			map[string]any{"role": "user", "content": "请帮我详细分析这个 Go 项目的架构设计"},
		},
	}
	if n := estimatePromptFromObj(obj); n <= 10 {
		t.Fatalf("提示词估算 Token 过低: %d", n)
	}
	if _, err := convertToAnthropic(obj, "claude-3-5-sonnet-20241022", 4096); err != nil {
		t.Fatalf("convertToAnthropic 失败: %v", err)
	}
}

func TestSpliceStreamOptions(t *testing.T) {
	in := []byte(`{"model":"gpt-4o","stream":true}`)
	out, ok := spliceStreamOptions(in)
	if !ok {
		t.Fatal("合法 JSON 应注入成功")
	}
	var m map[string]any
	if err := json.Unmarshal(out, &m); err != nil {
		t.Fatalf("注入后不是合法 JSON: %v (%s)", err, string(out))
	}
	so, ok := m["stream_options"].(map[string]any)
	if !ok || so["include_usage"] != true {
		t.Fatalf("stream_options.include_usage 未正确注入: %s", string(out))
	}
	if _, ok := spliceStreamOptions([]byte(`{}`)); ok {
		t.Fatal("空对象不应注入")
	}
	if !strings.HasSuffix(string(out), `}`) {
		t.Fatal("输出应以 } 结尾")
	}
	_ = http.StatusOK
}

func TestBuildUpstreamURLWithQuery(t *testing.T) {
	ch := &Channel{Type: "openai", BaseURL: "https://api.example.com/v1"}
	prepareChannel(ch)
	u, err := buildUpstreamURL(ch, "/v1/files", "purpose=assistants", "", "")
	if err != nil {
		t.Fatal(err)
	}
	if u != "https://api.example.com/v1/files?purpose=assistants" {
		t.Fatalf("查询参数未正确透传: %s", u)
	}

	az := &Channel{Type: "azure", BaseURL: "https://my.openai.azure.com/openai", APIVersion: "2024-06-01"}
	prepareChannel(az)
	u2, err := buildUpstreamURL(az, "/v1/chat/completions", "", "gpt-4o", "")
	if err != nil {
		t.Fatal(err)
	}
	if u2 != "https://my.openai.azure.com/openai/deployments/gpt-4o/chat/completions?api-version=2024-06-01" {
		t.Fatalf("Azure URL 拼接异常: %s", u2)
	}
}

func TestReadBodyLimit(t *testing.T) {
	_, err := readBodyLimit(bytes.NewReader([]byte("abcdef")), -1, 5)
	if err != errBodyTooLarge {
		t.Fatalf("超出限制应返回 errBodyTooLarge，实际: %v", err)
	}
	b, err := readBodyLimit(bytes.NewReader([]byte("abcde")), 5, 5)
	if err != nil || string(b) != "abcde" {
		t.Fatalf("边界长度应正常读取，实际 err=%v body=%q", err, string(b))
	}
}

func TestAuthRelayAPIKeyHeader(t *testing.T) {
	app := newTestApp(t)
	tok, err := app.SaveToken(&Token{Name: "azure-sdk", Enabled: true})
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest("POST", "/v1/chat/completions", nil)
	req.Header.Set("api-key", tok.Key)
	got, hasKey, msg := app.authRelay(req)
	if !hasKey || got == nil || got.ID != tok.ID {
		t.Fatalf("api-key 请求头鉴权失败: got=%v hasKey=%v msg=%s", got, hasKey, msg)
	}
}

func TestAnthropicToolChoiceNoneAndThinking(t *testing.T) {
	obj := map[string]any{
		"messages": []any{
			map[string]any{"role": "user", "content": "hi"},
		},
		"tools": []any{
			map[string]any{"type": "function", "function": map[string]any{"name": "get_weather"}},
		},
		"tool_choice": "none",
	}
	b, err := convertToAnthropic(obj, "claude-3-5-sonnet-20241022", 1024)
	if err != nil {
		t.Fatal(err)
	}
	var req map[string]any
	if err := json.Unmarshal(b, &req); err != nil {
		t.Fatal(err)
	}
	tc, _ := req["tool_choice"].(map[string]any)
	if tc == nil || tc["type"] != "none" {
		t.Fatalf("tool_choice=none 转换失败: %s", string(b))
	}

	anthResp := []byte(`{
		"id":"msg_123",
		"model":"claude-3-7-sonnet",
		"content":[
			{"type":"thinking","thinking":"let me think"},
			{"type":"text","text":"hello"}
		],
		"stop_reason":"end_turn",
		"usage":{"input_tokens":10,"output_tokens":5}
	}`)
	out, _, err := convertFromAnthropic(anthResp, "claude-3-7-sonnet")
	if err != nil {
		t.Fatal(err)
	}
	var oai map[string]any
	_ = json.Unmarshal(out, &oai)
	choices := oai["choices"].([]any)
	msg := choices[0].(map[string]any)["message"].(map[string]any)
	if msg["reasoning_content"] != "let me think" || msg["content"] != "hello" {
		t.Fatalf("thinking 块转换失败: %s", string(out))
	}
}

func TestStatsSinglePassAndCache(t *testing.T) {
	app := newTestApp(t)
	ch, err := app.SaveChannel(&Channel{
		Name: "c1", Type: "openai", BaseURL: "https://a.example.com", Enabled: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	app.insertLogBatch([]*LogEntry{
		{
			CreatedAt:   nowMs(),
			TokenID:     1,
			TokenName:   "t1",
			ChannelID:   ch.ID,
			ChannelName: ch.Name,
			Model:       "gpt-4o",
			TotalTokens: 120,
			LatencyMs:   80,
			Status:      200,
		},
	})
	st, err := app.Stats()
	if err != nil {
		t.Fatal(err)
	}
	if st.Today.Requests != 1 || st.Today.Tokens != 120 {
		t.Fatalf("Stats 今日汇总异常: %+v", st.Today)
	}
	if len(st.Models) != 1 || st.Models[0].Name != "gpt-4o" {
		t.Fatalf("Stats 模型分布异常: %+v", st.Models)
	}
	if len(st.Health) != 1 || st.Health[0].Requests != 1 {
		t.Fatalf("Stats 渠道健康度异常: %+v", st.Health)
	}
}

func TestMissingAPIKeyNotLogged(t *testing.T) {
	app := newTestApp(t)
	mux := http.NewServeMux()
	app.Routes(mux)

	// 无 Key 访问 /v1/chat/completions 应返回 401，但不应污染日志表
	req := httptest.NewRequest("POST", "/v1/chat/completions", bytes.NewReader([]byte(`{"model":"gpt-4o"}`)))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != 401 {
		t.Fatalf("无 Key 请求应返回 401，实际: %d", rec.Code)
	}
	_, total, err := app.QueryLogs(LogQuery{Page: 1, Size: 20})
	if err != nil {
		t.Fatal(err)
	}
	if total != 0 {
		t.Fatalf("无 Key 探测请求不应记入日志，实际日志数: %d", total)
	}
}
