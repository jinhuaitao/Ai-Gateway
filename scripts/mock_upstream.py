#!/usr/bin/env python3
"""模拟 OpenAI 兼容上游，用于本地联调测试"""
import json, sys, time
from urllib.parse import urlparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 19001
MODE = sys.argv[2] if len(sys.argv) > 2 else "ok"   # ok | fail | slow


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _json(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        auth = self.headers.get("Authorization") or self.headers.get("api-key") or ""
        if auth.strip().endswith("sk-bad"):
            return self._json(401, {"error": {"message": "Incorrect API key provided", "type": "invalid_request_error"}})

        if MODE == "fail":
            return self._json(500, {"error": {"message": "mock upstream down"}})
        if urlparse(self.path).path.endswith("/models"):
            return self._json(200, {"object": "list", "data": [
                {"id": "gpt-4o-mini", "object": "model"},
                {"id": "gpt-4o", "object": "model"},
                {"id": "text-embedding-3-small", "object": "model"},
            ]})
        self._json(404, {"error": "not found"})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n)
        try:
            req = json.loads(raw or b"{}")
        except Exception:
            req = {}

        auth = self.headers.get("Authorization") or self.headers.get("api-key") or ""
        if auth.strip().endswith("sk-bad"):
            return self._json(401, {"error": {"message": "Incorrect API key provided", "type": "invalid_request_error"}})

        if MODE == "fail":
            return self._json(503, {"error": {"message": "mock upstream down"}})

        if MODE == "slow":
            time.sleep(1.2)

        if MODE == "strict" and "stream_options" in req:
            return self._json(400, {"error": {"message": "Unrecognized request argument supplied: stream_options",
                                             "type": "invalid_request_error"}})

        if urlparse(self.path).path.endswith("/chat/completions"):
            stream = bool(req.get("stream"))
            model = req.get("model", "unknown")
            if stream:
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "close")
                self.end_headers()
                base = {"id": "chatcmpl-mock", "object": "chat.completion.chunk",
                        "created": int(time.time()), "model": model}
                for piece in ["你好", "，这是", "模拟上游", "的流式响应。"]:
                    chunk = dict(base)
                    chunk["choices"] = [{"index": 0, "delta": {"content": piece}, "finish_reason": None}]
                    self.wfile.write(("data: " + json.dumps(chunk, ensure_ascii=False) + "\n\n").encode())
                    self.wfile.flush()
                    time.sleep(0.05)
                if req.get("stream_options", {}).get("include_usage"):
                    chunk = dict(base)
                    chunk["choices"] = []
                    chunk["usage"] = {"prompt_tokens": 12, "completion_tokens": 20, "total_tokens": 32}
                    self.wfile.write(("data: " + json.dumps(chunk) + "\n\n").encode())
                    self.wfile.flush()
                self.wfile.write(b"data: [DONE]\n\n")
                self.wfile.flush()
                return
            return self._json(200, {
                "id": "chatcmpl-mock", "object": "chat.completion", "created": int(time.time()),
                "model": model,
                "choices": [{"index": 0, "message": {"role": "assistant", "content": "你好，我是模拟上游返回的内容。(key=" + auth.strip()[-6:] + ")"},
                             "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 9, "completion_tokens": 11, "total_tokens": 20},
            })

        if urlparse(self.path).path.endswith("/embeddings"):
            return self._json(200, {
                "object": "list",
                "data": [{"object": "embedding", "index": 0, "embedding": [0.1, 0.2, 0.3]}],
                "model": req.get("model", "unknown"),
                "usage": {"prompt_tokens": 5, "total_tokens": 5},
            })

        self._json(404, {"error": "not found"})


if __name__ == "__main__":
    print(f"mock upstream on :{PORT} mode={MODE}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
