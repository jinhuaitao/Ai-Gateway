#!/usr/bin/env python3
"""模拟 Anthropic Messages 协议上游，用于验证协议转换"""
import json, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 19003


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        req = json.loads(self.rfile.read(n) or b"{}")
        if not self.path.endswith("/v1/messages"):
            b = json.dumps({"error": "not found"}).encode()
            self.send_response(404); self.send_header("Content-Length", str(len(b))); self.end_headers()
            self.wfile.write(b); return

        # 回显一下收到的 system / 消息数，方便确认转换正确
        nmsg = len(req.get("messages", []))
        has_system = "system" in req

        if req.get("stream"):
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Connection", "close")
            self.end_headers()

            def ev(name, obj):
                self.wfile.write(f"event: {name}\ndata: {json.dumps(obj, ensure_ascii=False)}\n\n".encode())
                self.wfile.flush()
                time.sleep(0.03)

            ev("message_start", {"type": "message_start", "message": {
                "id": "msg_mock", "model": req.get("model"), "usage": {"input_tokens": 15, "output_tokens": 1}}})
            ev("content_block_start", {"type": "content_block_start", "index": 0,
                                       "content_block": {"type": "text", "text": ""}})
            for piece in ["Claude ", "模拟", "流式", "输出"]:
                ev("content_block_delta", {"type": "content_block_delta", "index": 0,
                                           "delta": {"type": "text_delta", "text": piece}})
            ev("content_block_stop", {"type": "content_block_stop", "index": 0})
            ev("message_delta", {"type": "message_delta", "delta": {"stop_reason": "end_turn"},
                                 "usage": {"output_tokens": 24}})
            ev("message_stop", {"type": "message_stop"})
            return

        b = json.dumps({
            "id": "msg_mock",
            "type": "message",
            "role": "assistant",
            "model": req.get("model"),
            "content": [{"type": "text", "text": f"来自 Claude 的回复（收到 {nmsg} 条消息，system={'是' if has_system else '否'}）"}],
            "stop_reason": "end_turn",
            "usage": {"input_tokens": 15, "output_tokens": 22},
        }, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)


if __name__ == "__main__":
    print(f"mock anthropic on :{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
