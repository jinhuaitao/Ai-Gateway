package main

import (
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
