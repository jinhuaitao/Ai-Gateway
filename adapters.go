package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync/atomic"
	"time"
)

// 本文件实现 OpenAI <-> Anthropic 协议互转，让 Claude 渠道也能对外提供 /v1/chat/completions

func convertToAnthropic(obj map[string]any, model string, defaultMax int) ([]byte, error) {
	if obj == nil {
		return nil, fmt.Errorf("请求体为空")
	}
	maxTokens := defaultMax
	if v, ok := obj["max_tokens"].(float64); ok && v > 0 {
		maxTokens = int(v)
	} else if v, ok := obj["max_completion_tokens"].(float64); ok && v > 0 {
		maxTokens = int(v)
	}
	if maxTokens <= 0 {
		maxTokens = 4096
	}

	out := map[string]any{
		"model":      model,
		"max_tokens": maxTokens,
	}
	if v, ok := obj["temperature"].(float64); ok {
		out["temperature"] = v
	}
	if v, ok := obj["top_p"].(float64); ok {
		out["top_p"] = v
	}
	if v, ok := obj["stream"].(bool); ok && v {
		out["stream"] = true
	}
	if v, ok := obj["stop"].(string); ok && v != "" {
		out["stop_sequences"] = []string{v}
	} else if arr, ok := obj["stop"].([]any); ok {
		seqs := []string{}
		for _, x := range arr {
			if s, ok := x.(string); ok && s != "" {
				seqs = append(seqs, s)
			}
		}
		if len(seqs) > 0 {
			out["stop_sequences"] = seqs
		}
	}

	var systemParts []string
	var messages []map[string]any

	if rawMsgs, ok := obj["messages"].([]any); ok {
		for _, raw := range rawMsgs {
			m, ok := raw.(map[string]any)
			if !ok {
				continue
			}
			role, _ := m["role"].(string)
			switch role {
			case "system", "developer":
				if t := contentToText(m["content"]); t != "" {
					systemParts = append(systemParts, t)
				}
			case "user", "assistant":
				blocks := anthropicContent(m["content"])
				if role == "assistant" {
					if tcs, ok := m["tool_calls"].([]any); ok {
						for _, tcRaw := range tcs {
							tc, ok := tcRaw.(map[string]any)
							if !ok {
								continue
							}
							fn, _ := tc["function"].(map[string]any)
							if fn == nil {
								continue
							}
							var inputObj any = map[string]any{}
							if argStr, ok := fn["arguments"].(string); ok && strings.TrimSpace(argStr) != "" {
								var parsed any
								if json.Unmarshal([]byte(argStr), &parsed) == nil && parsed != nil {
									inputObj = parsed
								}
							}
							id, _ := tc["id"].(string)
							blocks = append(blocks, map[string]any{
								"type":  "tool_use",
								"id":    id,
								"name":  fn["name"],
								"input": inputObj,
							})
						}
					}
				}
				if len(blocks) == 0 {
					continue
				}
				messages = append(messages, map[string]any{"role": role, "content": blocks})
			case "tool":
				t := contentToText(m["content"])
				tcid, _ := m["tool_call_id"].(string)
				if tcid != "" {
					messages = append(messages, map[string]any{
						"role": "user",
						"content": []any{map[string]any{
							"type":        "tool_result",
							"tool_use_id": tcid,
							"content":     t,
						}},
					})
				} else {
					messages = append(messages, map[string]any{
						"role": "user",
						"content": []any{map[string]any{
							"type": "text",
							"text": "工具返回结果：" + t,
						}},
					})
				}
			}
		}
	}
	if len(messages) == 0 {
		return nil, fmt.Errorf("至少需要一条 user 消息")
	}
	// Anthropic 要求 user/assistant 交替，合并连续同角色消息
	merged := []map[string]any{}
	for _, m := range messages {
		if n := len(merged); n > 0 && merged[n-1]["role"] == m["role"] {
			prev := merged[n-1]["content"].([]any)
			merged[n-1]["content"] = append(prev, m["content"].([]any)...)
			continue
		}
		merged = append(merged, m)
	}
	if merged[0]["role"] != "user" {
		merged = append([]map[string]any{{"role": "user", "content": []any{map[string]any{"type": "text", "text": "继续"}}}}, merged...)
	}
	out["messages"] = merged

	if len(systemParts) > 0 {
		out["system"] = strings.Join(systemParts, "\n\n")
	}

	// tools 转换
	if tools, ok := obj["tools"].([]any); ok && len(tools) > 0 {
		conv := []any{}
		for _, t := range tools {
			tm, ok := t.(map[string]any)
			if !ok {
				continue
			}
			fn, _ := tm["function"].(map[string]any)
			if fn == nil {
				continue
			}
			item := map[string]any{"name": fn["name"]}
			if d, ok := fn["description"].(string); ok && d != "" {
				item["description"] = d
			}
			if p, ok := fn["parameters"]; ok && p != nil {
				item["input_schema"] = p
			} else {
				item["input_schema"] = map[string]any{"type": "object", "properties": map[string]any{}}
			}
			conv = append(conv, item)
		}
		if len(conv) > 0 {
			out["tools"] = conv
			switch tc := obj["tool_choice"].(type) {
			case string:
				switch tc {
				case "auto":
					out["tool_choice"] = map[string]any{"type": "auto"}
				case "required":
					out["tool_choice"] = map[string]any{"type": "any"}
				case "none":
					out["tool_choice"] = map[string]any{"type": "none"}
				}
			case map[string]any:
				if fn, ok := tc["function"].(map[string]any); ok {
					if name, ok := fn["name"].(string); ok && name != "" {
						out["tool_choice"] = map[string]any{"type": "tool", "name": name}
					}
				}
			}
		}
	}

	return json.Marshal(out)
}

func anthropicContent(v any) []any {
	switch t := v.(type) {
	case string:
		if t == "" {
			return nil
		}
		return []any{map[string]any{"type": "text", "text": t}}
	case []any:
		out := []any{}
		for _, item := range t {
			m, ok := item.(map[string]any)
			if !ok {
				continue
			}
			typ, _ := m["type"].(string)
			switch typ {
			case "text", "":
				if s, ok := m["text"].(string); ok && s != "" {
					out = append(out, map[string]any{"type": "text", "text": s})
				}
			case "image_url":
				if iu, ok := m["image_url"].(map[string]any); ok {
					if u, ok := iu["url"].(string); ok {
						if src := parseImageURL(u); src != nil {
							out = append(out, map[string]any{"type": "image", "source": src})
						}
					}
				}
			}
		}
		return out
	}
	return nil
}

func parseImageURL(u string) map[string]any {
	if strings.HasPrefix(u, "data:") {
		// data:image/png;base64,xxxx
		rest := strings.TrimPrefix(u, "data:")
		semi := strings.Index(rest, ";base64,")
		if semi < 0 {
			return nil
		}
		return map[string]any{
			"type":       "base64",
			"media_type": rest[:semi],
			"data":       rest[semi+len(";base64,"):],
		}
	}
	if strings.HasPrefix(u, "http") {
		return map[string]any{"type": "url", "url": u}
	}
	return nil
}

// convertFromAnthropic 把 Anthropic 响应转换为 OpenAI 格式
func convertFromAnthropic(body []byte, model string) ([]byte, usageInfo, error) {
	var ar struct {
		ID      string `json:"id"`
		Model   string `json:"model"`
		Content []struct {
			Type     string          `json:"type"`
			Text     string          `json:"text"`
			Thinking string          `json:"thinking"`
			ID       string          `json:"id"`
			Name     string          `json:"name"`
			Input    json.RawMessage `json:"input"`
		} `json:"content"`
		StopReason string `json:"stop_reason"`
		Usage      struct {
			InputTokens  int `json:"input_tokens"`
			OutputTokens int `json:"output_tokens"`
		} `json:"usage"`
	}
	if err := json.Unmarshal(body, &ar); err != nil {
		return nil, usageInfo{}, err
	}
	if ar.ID == "" {
		// 可能是错误响应，原样返回
		return body, usageInfo{}, fmt.Errorf("非标准响应")
	}

	var text strings.Builder
	var reasoning strings.Builder
	toolCalls := []any{}
	for _, c := range ar.Content {
		switch c.Type {
		case "text":
			text.WriteString(c.Text)
		case "thinking":
			reasoning.WriteString(c.Thinking)
		case "tool_use":
			args := "{}"
			if len(c.Input) > 0 {
				args = string(c.Input)
			}
			toolCalls = append(toolCalls, map[string]any{
				"id":   c.ID,
				"type": "function",
				"function": map[string]any{
					"name":      c.Name,
					"arguments": args,
				},
			})
		}
	}

	msg := map[string]any{"role": "assistant", "content": text.String()}
	if reasoning.Len() > 0 {
		msg["reasoning_content"] = reasoning.String()
	}
	finish := mapStopReason(ar.StopReason)
	if len(toolCalls) > 0 {
		msg["tool_calls"] = toolCalls
		if text.Len() == 0 {
			msg["content"] = nil
		}
		if finish == "stop" {
			finish = "tool_calls"
		}
	}

	out := map[string]any{
		"id":      "chatcmpl-" + strings.TrimPrefix(ar.ID, "msg_"),
		"object":  "chat.completion",
		"created": time.Now().Unix(),
		"model":   model,
		"choices": []any{map[string]any{
			"index":         0,
			"message":       msg,
			"finish_reason": finish,
		}},
		"usage": map[string]any{
			"prompt_tokens":     ar.Usage.InputTokens,
			"completion_tokens": ar.Usage.OutputTokens,
			"total_tokens":      ar.Usage.InputTokens + ar.Usage.OutputTokens,
		},
	}
	b, err := json.Marshal(out)
	return b, usageInfo{
		PromptTokens:     ar.Usage.InputTokens,
		CompletionTokens: ar.Usage.OutputTokens,
		TotalTokens:      ar.Usage.InputTokens + ar.Usage.OutputTokens,
	}, err
}

func mapStopReason(s string) string {
	switch s {
	case "end_turn", "stop_sequence", "stop":
		return "stop"
	case "max_tokens":
		return "length"
	case "tool_use":
		return "tool_calls"
	case "refusal":
		return "content_filter"
	}
	return "stop"
}

type openaiStreamFn struct {
	Name      string `json:"name,omitempty"`
	Arguments string `json:"arguments"`
}

type openaiStreamToolCall struct {
	Index    int            `json:"index"`
	ID       string         `json:"id,omitempty"`
	Type     string         `json:"type,omitempty"`
	Function openaiStreamFn `json:"function"`
}

type openaiStreamDelta struct {
	Role             string                 `json:"role,omitempty"`
	Content          *string                `json:"content,omitempty"`
	ReasoningContent string                 `json:"reasoning_content,omitempty"`
	ToolCalls        []openaiStreamToolCall `json:"tool_calls,omitempty"`
}

type openaiStreamChoice struct {
	Index        int               `json:"index"`
	Delta        openaiStreamDelta `json:"delta"`
	FinishReason *string           `json:"finish_reason"`
}

type openaiStreamUsage struct {
	PromptTokens     int `json:"prompt_tokens"`
	CompletionTokens int `json:"completion_tokens"`
	TotalTokens      int `json:"total_tokens"`
}

type openaiStreamChunk struct {
	ID      string               `json:"id"`
	Object  string               `json:"object"`
	Created int64                `json:"created"`
	Model   string               `json:"model"`
	Choices []openaiStreamChoice `json:"choices"`
	Usage   *openaiStreamUsage   `json:"usage,omitempty"`
}

type anthropicStreamEvent struct {
	Type         string `json:"type"`
	Index        int    `json:"index"`
	ContentBlock struct {
		Type string `json:"type"`
		ID   string `json:"id"`
		Name string `json:"name"`
	} `json:"content_block"`
	Delta struct {
		Type        string `json:"type"`
		Text        string `json:"text"`
		Thinking    string `json:"thinking"`
		PartialJSON string `json:"partial_json"`
		StopReason  string `json:"stop_reason"`
	} `json:"delta"`
	Message struct {
		Usage struct {
			InputTokens  int `json:"input_tokens"`
			OutputTokens int `json:"output_tokens"`
		} `json:"usage"`
	} `json:"message"`
	Usage struct {
		InputTokens  int `json:"input_tokens"`
		OutputTokens int `json:"output_tokens"`
	} `json:"usage"`
}

var (
	sseLineEnd  = []byte("\n\n")
	sseDoneLine = []byte("data: [DONE]\n\n")
)

// streamAnthropic 把 Anthropic 的流式事件转换为 OpenAI SSE
func (a *App) streamAnthropic(w http.ResponseWriter, resp *http.Response, rc *relayCtx, cancel context.CancelFunc, idleTimeout time.Duration) (bool, bool, string) {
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

	var timedOut atomic.Bool
	var timer *time.Timer
	if idleTimeout > 0 && cancel != nil {
		timer = time.AfterFunc(idleTimeout, func() {
			timedOut.Store(true)
			cancel()
		})
		defer timer.Stop()
	}

	lineBuf := getRespBuf(1024, 64*1024)
	defer putRespBuf(lineBuf)
	enc := json.NewEncoder(lineBuf)
	enc.SetEscapeHTML(false)

	chunk := openaiStreamChunk{
		ID:      "chatcmpl-" + randomHex(12),
		Object:  "chat.completion.chunk",
		Created: time.Now().Unix(),
		Model:   rc.model,
		Choices: []openaiStreamChoice{{Index: 0}},
	}
	started := false
	emptyStr := ""

	writeChunk := func(delta openaiStreamDelta, finish *string, usage *openaiStreamUsage) {
		chunk.Choices[0].Delta = delta
		chunk.Choices[0].FinishReason = finish
		chunk.Usage = usage
		lineBuf.Reset()
		lineBuf.WriteString("data: ")
		_ = enc.Encode(&chunk) // Encode 自带末尾 \n
		lineBuf.WriteByte('\n')
		_, _ = bw.Write(lineBuf.Bytes())
		if reader.Buffered() == 0 {
			_ = bw.Flush()
			if flusher != nil {
				flusher.Flush()
			}
		}
		if rc.firstByte == 0 {
			rc.firstByte = time.Since(rc.start).Milliseconds()
		}
	}
	// 首个真实数据帧到达才提交响应头，并补发 OpenAI 标准的 role 首帧。
	send := func(delta openaiStreamDelta, finish *string, usage *openaiStreamUsage) {
		if !started {
			w.WriteHeader(200)
			started = true
			writeChunk(openaiStreamDelta{Role: "assistant", Content: &emptyStr}, nil, nil)
		}
		writeChunk(delta, finish, usage)
	}

	var est tokenEstimator
	finishReason := "stop"
	streamErr := ""
	var ev anthropicStreamEvent
	toolIndexMap := map[int]int{}
	nextToolIdx := 0

	for {
		line, err := readLine(reader)
		if len(line) > 0 {
			if timer != nil {
				timer.Reset(idleTimeout)
			}
			trimmed := bytes.TrimSpace(line)
			if bytes.HasPrefix(trimmed, sseDataPrefix) {
				payload := bytes.TrimSpace(trimmed[5:])
				if len(payload) > 0 {
					ev = anthropicStreamEvent{}
					if json.Unmarshal(payload, &ev) == nil {
						switch ev.Type {
						case "message_start":
							if ev.Message.Usage.InputTokens > 0 {
								rc.promptTokens = ev.Message.Usage.InputTokens
							}
						case "content_block_start":
							if ev.ContentBlock.Type == "tool_use" {
								tIdx := nextToolIdx
								toolIndexMap[ev.Index] = tIdx
								nextToolIdx++
								send(openaiStreamDelta{
									ToolCalls: []openaiStreamToolCall{{
										Index: tIdx,
										ID:    ev.ContentBlock.ID,
										Type:  "function",
										Function: openaiStreamFn{
											Name:      ev.ContentBlock.Name,
											Arguments: "",
										},
									}},
								}, nil, nil)
							}
						case "content_block_delta":
							if ev.Delta.Text != "" {
								est.AddString(ev.Delta.Text)
								txt := ev.Delta.Text
								send(openaiStreamDelta{Content: &txt}, nil, nil)
							} else if ev.Delta.Thinking != "" {
								est.AddString(ev.Delta.Thinking)
								send(openaiStreamDelta{ReasoningContent: ev.Delta.Thinking}, nil, nil)
							} else if ev.Delta.PartialJSON != "" {
								tIdx, ok := toolIndexMap[ev.Index]
								if !ok {
									tIdx = ev.Index
								}
								send(openaiStreamDelta{
									ToolCalls: []openaiStreamToolCall{{
										Index: tIdx,
										Function: openaiStreamFn{
											Arguments: ev.Delta.PartialJSON,
										},
									}},
								}, nil, nil)
							}
						case "message_delta":
							if ev.Delta.StopReason != "" {
								finishReason = mapStopReason(ev.Delta.StopReason)
							}
							if ev.Usage.OutputTokens > 0 {
								rc.completionTokens = ev.Usage.OutputTokens
							}
						case "error":
							streamErr = shortBody(payload)
							rc.errMsg = streamErr
						}
					}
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
		if streamErr != "" {
			return false, true, streamErr
		}
		return false, true, "上游返回空流"
	}
	if streamErr != "" {
		rc.status = 502
	}

	if rc.completionTokens == 0 {
		rc.completionTokens = est.Tokens()
	}
	if rc.promptTokens == 0 {
		rc.promptTokens = estimatePromptFromObj(rc.parsedObj)
	}
	rc.totalTokens = rc.promptTokens + rc.completionTokens
	rc.usageFromUpstream = true

	usage := &openaiStreamUsage{
		PromptTokens:     rc.promptTokens,
		CompletionTokens: rc.completionTokens,
		TotalTokens:      rc.totalTokens,
	}
	send(openaiStreamDelta{}, &finishReason, usage)
	_, _ = bw.Write(sseDoneLine)
	_ = bw.Flush()
	if flusher != nil {
		flusher.Flush()
	}
	if rc.status == 0 {
		rc.status = 200
	}
	return true, false, ""
}

// estimatePromptFromObj 在上游未返回 input_tokens 时，根据请求消息估算提示词 Token 数
func estimatePromptFromObj(obj map[string]any) int {
	if obj == nil {
		return 0
	}
	var est tokenEstimator
	if sys, ok := obj["system"].(string); ok {
		est.AddString(sys)
	}
	if msgs, ok := obj["messages"].([]any); ok {
		for _, raw := range msgs {
			if m, ok := raw.(map[string]any); ok {
				est.AddString(contentToText(m["content"]))
			}
		}
	}
	return est.Tokens()
}
