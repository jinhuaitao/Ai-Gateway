# 使用指南

README 只讲「怎么快速跑起来」，这份文档讲细节。

- [安装与启动](#安装与启动)
- [渠道配置](#渠道配置)
- [接口](#接口)
- [部署](#部署)
- [本地联调与自测](#本地联调与自测)
- [目录结构](#目录结构)
- [常见问题](#常见问题)

---

## 安装与启动

### 一键脚本（Linux）

```bash
curl -o ai-gateway.sh https://raw.githubusercontent.com/jinhuaitao/Ai-Gateway/master/ai-gateway.sh && chmod +x ai-gateway.sh && ./ai-gateway.sh
```

脚本做的事情：

1. 检查依赖（wget/curl、tar），缺了就用 apt / apk / dnf / yum 补上；
2. 用 `uname -m` 判断架构，映射到 `linux_amd64` / `linux_arm64`（32 位 ARM 会提示自行编译）；
3. 读取 `releases/latest` 拿到最新 tag（直连失败会走加速节点，再失败用内置版本号）；
4. 下载二进制并用 `checksums.txt` 做 SHA256 校验，裸二进制不存在时回退到 `.tar.gz`；
5. 写入 systemd unit 或 Alpine 的 OpenRC 脚本，`enable` + `restart`，并轮询 `/healthz` 确认真的起来了；
6. 探测公网 IP，打印控制台地址与接口地址。

常用子命令：

```bash
./ai-gateway.sh            # 交互菜单（安装 / 卸载 / 状态）
./ai-gateway.sh install    # 直接安装或升级
./ai-gateway.sh status     # 运行状态 + 最近 20 行日志
./ai-gateway.sh uninstall  # 停止服务并删除二进制，数据目录需二次确认
```

端口用环境变量覆盖，其余路径写在脚本头部的变量里：

```bash
GATEWAY_PORT=9090 ./ai-gateway.sh install
```

| 项目 | 默认值 |
| --- | --- |
| 二进制 | `/usr/local/bin/ai-gateway` |
| 数据目录 | `/opt/ai-gateway/data`（`gateway.db` 在此，记得备份） |
| 服务名 | `ai-gateway` |
| 监听端口 | `8080` |
| 日志 | systemd 用 `journalctl -u ai-gateway`；Alpine 用 `/var/log/ai-gateway.log` |

### 预编译包

到 Releases 页面下载对应平台的**可执行二进制**，不需要解压：

| 平台 | 文件 |
| --- | --- |
| Linux x86_64 | `ai-gateway_<版本>_linux_amd64` |
| Linux ARM64（ARM 服务器、树莓派 4/5） | `ai-gateway_<版本>_linux_arm64` |

```bash
chmod +x ai-gateway_1.0.0_linux_amd64
mv ai-gateway_1.0.0_linux_amd64 ai-gateway
./ai-gateway                 # 默认 :8080，数据在 ./data
```

> GitHub 的 Release 附件不保留可执行权限，所以下载后需要 `chmod +x`。
> 也可以用 `curl -L -o ai-gateway <附件地址>` 直接下载到服务器。

所有产物都是**静态链接**（`CGO_ENABLED=0`，SQLite 驱动为纯 Go 实现），不依赖 glibc，
Alpine、Debian、Ubuntu、CentOS 乃至 scratch 镜像里都能直接跑。

### 从源码编译

需要 Go 1.26+，无需 gcc：

```bash
go build -o gw . && ./gw          # 只编当前平台
./scripts/build-release.sh 1.0.0  # 生成 linux amd64/arm64 两个二进制到 dist/
```

版本号通过 `-ldflags -X main.version=` 注入。

### 发布新版本（在 GitHub 上编译）

仓库自带 `.github/workflows/release.yml`：推一个 `v*` 标签，GitHub Actions 会自动编译
Linux amd64 / arm64 两个平台的静态二进制，直接作为 Release 附件（不是压缩包）：

```bash
git tag v1.0.0
git push origin v1.0.0
```

构建完成后在 **Releases** 页面即可下载，附带 `checksums.txt`。

### 命令行参数

| 参数 | 环境变量 | 默认值 | 说明 |
|---|---|---|---|
| `-addr` | `GATEWAY_ADDR` | `:8080` | 监听地址 |
| `-data` | `GATEWAY_DATA` | `./data` | 数据目录（SQLite 文件所在处） |
| `-debug` | `GATEWAY_DEBUG=1` | `false` | 打印详细转发日志 |
| `-no-banner` | — | `false` | 不打印启动横幅 |

其余参数（重试次数、超时、出站代理、登录有效期、日志保留天数）都在控制台「设置」里改，即时生效。

---

## 渠道配置

| 类型 | 接口地址写法 | 鉴权方式 | 备注 |
|---|---|---|---|
| `openai` | `https://api.openai.com` 或 `.../v1` | `Authorization: Bearer` | 一切 OpenAI 兼容服务都选这个 |
| `azure` | `https://<资源名>.openai.azure.com` | `api-key` | 模型名填**部署名**，`api_version` 留空则用 `2024-02-01` |
| `anthropic` | `https://api.anthropic.com` | `x-api-key` | 客户端仍用 OpenAI 格式，网关自动转换 |
| `custom` | 任意地址 | `Authorization: Bearer` | 适合自建 vLLM / Ollama / one-api |

### 多个 API Key

同一个上游有多把 Key（多账号、多项目）时，在「API Key」里一行一个：

```
sk-aaaaaaaaaaaa
sk-bbbbbbbbbbbb
sk-cccccccccccc
```

- 每个请求按**轮询**顺序挑一把 Key，把并发与限流摊到多把 Key 上
- 某把 Key 返回 **401 / 403 / 429** 时，自动换本渠道的下一个 Key 重试；全部 Key 都失败才会切到下一个渠道
- 逗号、分号分隔也可以；重复的 Key 会自动去重
- 日志里的「重试」次数包含换 Key 的次数，方便定位是哪把 Key 出了问题

### 支持的模型

在「高级设置 → 支持的模型」里填写，支持 `gpt-*` 前缀匹配与 `*` 全通配。留空时的行为：

- 配了模型映射 → 只接受映射左侧写到的那些模型名（避免把写错的模型名也转发出去）
- 没配映射 → 接受全部模型，适合「什么模型都往上游丢」的通用代理

映射左侧的模型名会自动算作该渠道支持的模型，**不需要在「支持的模型」里重复填写**。

### 模型映射

用于上游部署名与对外模型名不一致的情况。控制台里是一行一对输入框（左边对外、右边上游），
点「从上游获取模型」可以直接把上游的模型列表拉下来，右侧下拉选择，不用手写 JSON：

```
对外模型名            →  上游模型名
gpt-4o                →  gpt-4o-2024-08-06
claude-3-5-sonnet     →  claude-3-5-sonnet-20241022
```

走 API 时该字段仍然接受 JSON 对象或 JSON 字符串，等价于：

```json
{ "gpt-4o": "gpt-4o-2024-08-06", "claude-3-5-sonnet": "claude-3-5-sonnet-20241022" }
```

### 负载与故障切换

优先级数值大的先被选中；同优先级内按权重随机分摊。某个渠道返回 401/403/429/5xx 或连接失败时，
自动换下一个渠道重试（次数由「失败重试次数」控制，默认 2）。返回 400 这类请求本身的错误则不重试，
直接把上游错误透传给客户端。

---

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/v1/chat/completions` | 对话补全（支持 `stream`） |
| POST | `/v1/completions` | 文本补全 |
| POST | `/v1/embeddings` | 向量化 |
| GET | `/v1/models` | 汇总所有渠道可用模型 |
| ANY | `/v1/*` | 其余路径原样透传到上游 |
| GET | `/healthz` | 健康检查 |

错误响应遵循 OpenAI 格式，客户端 SDK 可正常识别：

```json
{ "error": { "message": "该令牌额度已用尽（100000/100000 tokens）", "type": "insufficient_quota", "code": 429 } }
```

管理接口（`/api/*`）使用 Cookie 会话鉴权，仅供控制台调用，不对外暴露。

---

## 部署

### Docker

```bash
docker build -t ai-gateway .
docker run -d --name ai-gateway -p 8080:8080 -v $PWD/data:/data ai-gateway
```

也可以直接把预编译的 Linux 二进制塞进任意基础镜像，无需装任何依赖。

### 反向代理

**一定要放在 HTTPS 后面**，否则 Cookie 与 Key 会明文传输。代理时记得关闭缓冲，否则流式会被攒成一次性返回：

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;          # 流式必需
    proxy_read_timeout 600s;
}
```

### systemd

```ini
[Unit]
Description=AI Gateway
After=network.target

[Service]
ExecStart=/opt/ai-gateway/gw -addr :8080 -data /opt/ai-gateway/data
Restart=always
RestartSec=3
User=www-data

[Install]
WantedBy=multi-user.target
```

### 数据与备份

数据库文件 `data/gateway.db` 是全部资产（账号、渠道、令牌、日志），**定期备份这一个文件即可**。

令牌以明文存储于本地 SQLite（便于后台随时复制查看），请限制数据目录权限：

```bash
chmod 700 data
```

---

## 本地联调与自测

`scripts/` 下自带两个模拟上游（不消耗任何真实额度）：

```bash
# 终端 1：正常上游
python3 scripts/mock_upstream.py 19001 ok
# 终端 2：故障上游（始终 5xx，用来验证故障切换）
python3 scripts/mock_upstream.py 19002 fail
# 终端 3：Anthropic 协议上游（验证协议转换）
python3 scripts/mock_anthropic.py 19003
# 终端 4：网关
./gw -addr :18080 -data /tmp/gwdata
```

渠道填 `http://127.0.0.1:19001`、模型填 `gpt-4o-mini` 即可跑通全流程。

`scripts/smoke_test.sh` 覆盖 17 项功能断言（配额、限流、禁用、过期、模型映射、通配、Azure、
设置校验、CSRF、日志筛选、改密），初始化一个 `admin/admin12345` 的空实例后可直接运行：

```bash
bash scripts/smoke_test.sh
```

---

## 目录结构

```
main.go        启动、参数、内嵌前端
app.go         App 装配、路由、中间件、静态资源
store.go       SQLite 建表与全部查询
auth.go        密码、会话、鉴权中间件、初始化/登录
admin.go       管理接口：渠道/令牌/日志/设置/连通性测试
relay.go       转发核心：选渠道、故障切换、流式、用量、限流
adapters.go    OpenAI ↔ Anthropic 协议转换
web/           内嵌控制台（原生 JS，无构建步骤）
scripts/       构建脚本 + 本地联调用的模拟上游
```

---

## 常见问题

**流式响应没有逐字返回，而是一次性出来？**
反向代理开了缓冲。设置 `proxy_buffering off;`（Nginx）或关闭 Cloudflare 的 Rocket Loader。

**上游没返回 usage，Token 统计准确吗？**
网关会做本地估算（CJK 按 1 字 1 token、其他按 4 字符 1 token）。OpenAI / Azure 渠道会自动注入
`stream_options.include_usage` 拿到精确值，若上游拒绝该参数会自动降级重试。

**能用 Claude 原生的 `/v1/messages` 接口吗？**
对外统一是 OpenAI 格式；Anthropic 渠道在网关内部完成转换。客户端用 OpenAI SDK 即可调用 Claude。

**忘记管理员密码怎么办？**
停止服务，清空用户表后重启，会重新进入初始化引导（渠道、令牌、日志都会保留）：

```bash
sqlite3 data/gateway.db "DELETE FROM users; DELETE FROM sessions;"
```

**日志会一直涨吗？**
默认保留 30 天，每小时自动清理；可在「设置 → 数据与日志」里调整或改成永久保留。
