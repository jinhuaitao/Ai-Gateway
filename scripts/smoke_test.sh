#!/bin/bash
# 功能回归测试：配额 / 限流 / 禁用 / 过期 / 模型映射 / 通配 / Azure / 设置校验 / CSRF
set -u
BASE=http://127.0.0.1:18080
CJ=/tmp/cj_test.txt
rm -f $CJ
pass=0; fail=0

ok() { echo "  ✅ $1"; pass=$((pass+1)); }
no() { echo "  ❌ $1  (期望:$2 实际:$3)"; fail=$((fail+1)); }
chk() { if [ "$2" = "$3" ]; then ok "$1"; else no "$1" "$2" "$3"; fi; }

echo "== 登录 =="
curl -s -c $CJ -X POST $BASE/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin12345"}' > /dev/null
code=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ $BASE/api/admin/stats)
chk "管理员登录后访问受保护接口" 200 "$code"

echo "== 配额耗尽 =="
K1=$(curl -s -b $CJ -X POST $BASE/api/admin/tokens -H 'Content-Type: application/json' \
  -d '{"name":"配额测试","quota":5}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["key"])')
c1=$(curl -s -o /dev/null -w '%{http_code}' $BASE/v1/chat/completions -H "Authorization: Bearer $K1" \
  -H 'Content-Type: application/json' -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}')
chk "首次调用成功" 200 "$c1"
c2=$(curl -s -o /dev/null -w '%{http_code}' $BASE/v1/chat/completions -H "Authorization: Bearer $K1" \
  -H 'Content-Type: application/json' -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}')
chk "额度用尽后拒绝(429)" 429 "$c2"

echo "== 限流 =="
K2=$(curl -s -b $CJ -X POST $BASE/api/admin/tokens -H 'Content-Type: application/json' \
  -d '{"name":"限流测试","rate_limit":2}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["key"])')
for i in 1 2; do curl -s -o /dev/null $BASE/v1/chat/completions -H "Authorization: Bearer $K2" \
  -H 'Content-Type: application/json' -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}'; done
c3=$(curl -s -o /dev/null -w '%{http_code}' $BASE/v1/chat/completions -H "Authorization: Bearer $K2" \
  -H 'Content-Type: application/json' -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}')
chk "超出每分钟次数被限流(429)" 429 "$c3"

echo "== 禁用令牌 =="
TID=$(curl -s -b $CJ -X POST $BASE/api/admin/tokens -H 'Content-Type: application/json' \
  -d '{"name":"待禁用","quota":0}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["id"])')
K3=$(curl -s -b $CJ $BASE/api/admin/tokens | python3 -c "import sys,json;print([t['key'] for t in json.load(sys.stdin)['items'] if t['id']==$TID][0])")
curl -s -b $CJ -X PUT $BASE/api/admin/tokens/$TID -H 'Content-Type: application/json' \
  -d '{"name":"待禁用","quota":0,"enabled":false}' > /dev/null
c4=$(curl -s -o /dev/null -w '%{http_code}' $BASE/v1/chat/completions -H "Authorization: Bearer $K3" \
  -H 'Content-Type: application/json' -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}')
chk "禁用后拒绝(403)" 403 "$c4"

echo "== 过期令牌 =="
K4=$(curl -s -b $CJ -X POST $BASE/api/admin/tokens -H 'Content-Type: application/json' \
  -d '{"name":"过期测试","expires_at":1000000000000}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["key"])')
c5=$(curl -s -o /dev/null -w '%{http_code}' $BASE/v1/chat/completions -H "Authorization: Bearer $K4" \
  -H 'Content-Type: application/json' -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}')
chk "过期后拒绝(403)" 403 "$c5"

echo "== 模型映射 =="
curl -s -b $CJ -X POST $BASE/api/admin/channels -H 'Content-Type: application/json' -d '{
  "name":"映射渠道","type":"openai","base_url":"http://127.0.0.1:19001","api_key":"k",
  "models":"my-gpt","model_mapping":"{\"my-gpt\":\"gpt-4o-mini\"}","priority":99}' > /dev/null
K5=$(curl -s -b $CJ -X POST $BASE/api/admin/tokens -H 'Content-Type: application/json' \
  -d '{"name":"映射测试","quota":0}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["key"])')
up=$(curl -s $BASE/v1/chat/completions -H "Authorization: Bearer $K5" -H 'Content-Type: application/json' \
  -d '{"model":"my-gpt","messages":[{"role":"user","content":"hi"}]}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["model"])')
chk "客户端模型名 my-gpt 映射为上游 gpt-4o-mini" "gpt-4o-mini" "$up"

echo "== 通配模型 =="
curl -s -b $CJ -X POST $BASE/api/admin/channels -H 'Content-Type: application/json' -d '{
  "name":"通配渠道","type":"openai","base_url":"http://127.0.0.1:19001","api_key":"k",
  "models":"wild-*","priority":99}' > /dev/null
c6=$(curl -s -o /dev/null -w '%{http_code}' $BASE/v1/chat/completions -H "Authorization: Bearer $K5" \
  -H 'Content-Type: application/json' -d '{"model":"wild-anything-v2","messages":[{"role":"user","content":"hi"}]}')
chk "wild-* 通配匹配成功" 200 "$c6"

echo "== Azure 渠道 URL 拼装 =="
curl -s -b $CJ -X POST $BASE/api/admin/channels -H 'Content-Type: application/json' -d '{
  "name":"Azure测试","type":"azure","base_url":"http://127.0.0.1:19001","api_key":"k",
  "api_version":"2024-02-01","models":"az-gpt","priority":99}' > /dev/null
az=$(curl -s $BASE/v1/chat/completions -H "Authorization: Bearer $K5" -H 'Content-Type: application/json' \
  -d '{"model":"az-gpt","messages":[{"role":"user","content":"hi"}]}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["model"])')
chk "Azure 部署名作为模型转发成功" "az-gpt" "$az"

echo "== 设置校验 =="
c7=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ -X PUT $BASE/api/admin/settings \
  -H 'Content-Type: application/json' -d '{"max_retries":"99"}')
chk "非法重试次数被拒绝(400)" 400 "$c7"
c8=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ -X PUT $BASE/api/admin/settings \
  -H 'Content-Type: application/json' -d '{"site_name":"回归测试站"}')
chk "合法设置保存成功(200)" 200 "$c8"

echo "== CSRF 来源校验 =="
c9=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ -X POST $BASE/api/admin/channels \
  -H 'Content-Type: application/json' -H 'Origin: http://evil.example.com' -d '{"name":"x","base_url":"http://a.com"}')
chk "跨站来源的写操作被拒绝(403)" 403 "$c9"

echo "== 日志筛选 =="
errs=$(curl -s -b $CJ "$BASE/api/admin/logs?status=error&size=50" | python3 -c 'import sys,json;print(json.load(sys.stdin)["total"])')
if [ "$errs" -ge 1 ]; then ok "按失败状态筛选到 $errs 条"; else no "按失败状态筛选" ">=1" "$errs"; fi

echo "== 修改密码 =="
c10=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ -c $CJ -X POST $BASE/api/auth/password \
  -H 'Content-Type: application/json' -d '{"old_password":"admin12345","new_password":"newpass2026"}')
chk "改密成功(200)" 200 "$c10"
c11=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ $BASE/api/admin/stats)
chk "改密后新会话仍有效(200)" 200 "$c11"
curl -s -c $CJ -X POST $BASE/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin12345"}' > /dev/null
c12=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ $BASE/api/admin/stats)
chk "旧密码已失效(401)" 401 "$c12"
curl -s -c $CJ -X POST $BASE/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"newpass2026"}' > /dev/null
c13=$(curl -s -o /dev/null -w '%{http_code}' -b $CJ $BASE/api/admin/stats)
chk "新密码可登录(200)" 200 "$c13"

echo
echo "结果：通过 $pass 项，失败 $fail 项"
[ $fail -eq 0 ] || exit 1
