# AI Gateway

一个用 Go 写的 **AI API 中转站**（OpenAI 兼容网关）。单个二进制、内嵌控制台、SQLite 存储，不需要额外依赖。

首次打开控制台会引导你创建管理员账号和密码，之后即可添加上游渠道、签发下游 API Key，并把请求转发到 OpenAI / Azure / Claude 或任意兼容服务。

![控制台](docs/screenshot.png)

<sub>内置控制台：亮 / 暗双主题、24 小时流量曲线、渠道健康度、模型分布与失败追踪。</sub>

```
客户端 (OpenAI SDK / curl)
        │  Authorization: Bearer sk-xxx
        ▼
┌───────────────────────────────────┐
│  AI Gateway                       │
│  鉴权 → 配额/限流 → 选渠道 → 转发  │
│  失败自动切换 · 用量记账 · 日志     │
└───────────────────────────────────┘
        │  按优先级 / 权重
        ▼
  OpenAI · Azure · Claude · 自建模型
```

---

## 功能

**接入与转发**

- OpenAI 兼容接口：`/v1/chat/completions`、`/v1/completions`、`/v1/embeddings`、`/v1/models`，以及任意 `/v1/*` 路径透传（图像、音频、rerank 等）
- 完整支持 SSE 流式输出，边转发边解析用量，首字延迟单独记录
- 渠道类型：`openai`（官方及一切兼容服务）、`azure`（Azure OpenAI）、`anthropic`（自动做 OpenAI ↔ Messages 协议互转）、`custom`
- 多渠道负载：按 `优先级` 分组，组内按 `权重` 随机；请求失败自动切换到下一个渠道
- **单渠道多 Key**：一个渠道可填多个 API Key（换行分隔），请求按顺序轮询分摊；某个 Key 返回 401/403/429 时自动换下一个 Key 重试，不会直接把整个渠道判死
- 模型映射：把客户端请求的 `gpt-4o` 映射成上游实际部署名
- 模型白名单：支持精确、前缀通配（`gpt-*`）与全通配（`*`）
- 自定义请求头、单渠道超时、CORS（浏览器端可直接调用）

**安全与配额**

- 首次启动引导创建管理员，密码 bcrypt（cost 12）加盐哈希，登录失败限速防爆破
- 会话用 HttpOnly + SameSite Cookie，服务端存哈希、可随时失效；改密后其他设备自动退出
- 下游令牌：独立额度（按 token 计费）、过期时间、可用模型、每分钟请求数、启停
- 登录有效期可配置（默认 7 天），改密后其他设备立即失效
- 管理接口的跨站写操作校验 Origin

**控制台**

- 亮色 / 暗色双主题，跟随系统或手动切换，偏好本地保存
- 仪表盘：今日 KPI（对比昨日涨跌）、近 24 小时流量曲线（悬停查看明细）、渠道健康度、模型分布环形图、最近失败
- 渠道 / 令牌列表支持搜索、按类型与状态过滤、**行内一键启停**、**批量连通性检测**
- 内置**对话调试台**：选令牌与模型、调温度与最大 token、流式输出、实时显示耗时与用量，用来验证链路是否通
- 日志详情抽屉：一次请求的路由、用量、耗时与完整错误，可一键复制

**可观测性**

- 每次调用落库：令牌、渠道、模型、输入/输出 token、总耗时、首字耗时、状态码、重试次数、错误信息
- 日志支持按时间范围、令牌、渠道、状态、关键字筛选与分页，支持**导出 CSV**（带 BOM，Excel 直接打开）
- 日志自动按保留天数清理

---

## 快速开始

### 下载预编译包（推荐）

到 [Releases](../../releases) 页面下载对应平台的压缩包，解压即用：

| 平台 | 文件 |
| --- | --- |
| Linux x86_64（绝大多数云服务器） | `ai-gateway_<版本>_linux_amd64.tar.gz` |
| Linux ARM64（ARM 服务器、树莓派 4/5、Oracle 免费机型） | `ai-gateway_<版本>_linux_arm64.tar.gz` |
| Linux ARMv6/v7（树莓派 Zero、老款 32 位 ARM） | `ai-gateway_<版本>_linux_armv6.tar.gz` |
| macOS（Intel / Apple Silicon） | `..._darwin_amd64` / `..._darwin_arm64` |
| Windows x86_64 | `..._windows_amd64.tar.gz` |

```bash
tar -xzf ai-gateway_1.0.0_linux_amd64.tar.gz
cd ai-gateway_1.0.0_linux_amd64
chmod +x ai-gateway
./ai-gateway                 # 默认 :8080，数据在 ./data
```

全部产物都是**静态链接**（`CGO_ENABLED=0`，SQLite 驱动为纯 Go 实现），不依赖 glibc，
Alpine、Debian、Ubuntu、CentOS 乃至 scratch 镜像里都能直接跑。

### 自己编译

需要 Go 1.26+，无需 gcc：

```bash
go build -o gw . && ./gw          # 只编当前平台
./scripts/build-release.sh 1.0.0  # 一次生成 6 个平台的发布包到 dist/
```

交叉编译由 `make release` 或上面的脚本完成，版本号会通过 `-ldflags -X main.version=` 注入。

### 发布新版本（在 GitHub 上编译）

仓库自带 `.github/workflows/release.yml`：推一个 `v*` 标签，GitHub Actions 会自动编译
Linux（amd64 / arm64 / armv6）、macOS、Windows 共 6 个平台的静态二进制并创建 Release，
本地不需要装 Go 环境：

```bash
git tag v1.0.0
git push origin v1.0.0
```

构建完成后在仓库的 **Releases** 页面即可下载，附带 `checksums.txt`。

打开 <http://127.0.0.1:8080>，第一次会要求设置**管理员账号和密码**。

### 命令行参数

| 参数 | 环境变量 | 默认值 | 说明 |
|---|---|---|---|
| `-addr` | `GATEWAY_ADDR` | `:8080` | 监听地址 |
| `-data` | `GATEWAY_DATA` | `./data` | 数据目录（SQLite 文件所在处） |
| `-debug` | `GATEWAY_DEBUG=1` | `false` | 打印详细转发日志 |

其余参数（重试次数、超时、出站代理、登录有效期、日志保留天数）都在控制台「设置」里改，即时生效。

### Docker

```bash
docker build -t ai-gateway .
docker run -d --name ai-gateway -p 8080:8080 -v $PWD/data:/data ai-gateway
```

也可以直接把预编译的 Linux 二进制塞进任意基础镜像，无需装任何依赖。

### 三步用起来

1. **渠道管理 → 添加渠道**：填接口地址（如 `https://api.openai.com`）、API Key、支持的模型（如 `gpt-4o,gpt-4o-mini`），点「测试」确认连通。
2. **令牌管理 → 创建令牌**：设置额度/过期时间/限流，得到 `sk-` 开头的 Key。
3. **客户端改两行**：

```python
from openai import OpenAI

client = OpenAI(
    api_key="sk-你的令牌",
    base_url="http://127.0.0.1:8080/v1",
)
print(client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "你好"}],
).choices[0].message.content)
```

---

## 渠道配置说明

| 类型 | 接口地址写法 | 鉴权方式 | 备注 |
|---|---|---|---|
| `openai` | `https://api.openai.com` 或 `.../v1` | `Authorization: Bearer` | 一切 OpenAI 兼容服务都选这个 |
| `azure` | `https://<资源名>.openai.azure.com` | `api-key` | 模型名填**部署名**，`api_version` 留空则用 `2024-02-01` |
| `anthropic` | `https://api.anthropic.com` | `x-api-key` | 客户端仍用 OpenAI 格式，网关自动转换 |
| `custom` | 任意地址 | `Authorization: Bearer` | 适合自建 vLLM / Ollama / one-api |

**多个 API Key**：同一个上游有多把 Key（多账号、多项目）时，直接在「API Key」里一行一个填进去即可：

```
sk-aaaaaaaaaaaa
sk-bbbbbbbbbbbb
sk-cccccccccccc
```

- 每个请求按**轮询**顺序挑一把 Key，把并发与限流摊到多把 Key 上
- 某把 Key 返回 **401 / 403 / 429** 时，网关自动换本渠道的下一个 Key 重试；全部 Key 都失败才会切到下一个渠道
- 逗号、分号分隔也可以；重复的 Key 会自动去重
- 日志里的「重试」次数包含换 Key 的次数，方便定位是哪把 Key 出了问题

**模型字段**支持 `gpt-*` 前缀匹配与 `*` 全通配。留空时的行为：

- 配了模型映射 → 只接受映射左侧写到的那些模型名（避免把写错的模型名也转发出去）
- 没配映射 → 接受全部模型，适合「什么模型都往上游丢」的通用代理

映射左侧的模型名会自动算作该渠道支持的模型，**不需要在「支持的模型」里重复填写**。

**模型映射**用于上游部署名与对外模型名不一致的情况。控制台里是一行一对输入框（左边对外、右边上游），点「从上游获取模型」可以直接把上游的模型列表拉下来，右侧下拉选择，不用手写 JSON：

```
对外模型名            →  上游模型名
gpt-4o                →  gpt-4o-2024-08-06
claude-3-5-sonnet     →  claude-3-5-sonnet-20241022
```

走 API 时该字段仍然接受 JSON 对象或 JSON 字符串，等价于：

```json
{ "gpt-4o": "gpt-4o-2024-08-06", "claude-3-5-sonnet": "claude-3-5-sonnet-20241022" }
```

**负载与故障切换**：优先级数值大的先被选中；同优先级内按权重随机分摊。某个渠道返回 401/403/429/5xx 或连接失败时，自动换下一个渠道重试（次数由「失败重试次数」控制，默认 2）。返回 400 这类请求本身的错误则不重试，直接把上游错误透传给客户端。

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

`scripts/smoke_test.sh` 覆盖 17 项功能断言（配额、限流、禁用、过期、模型映射、通配、Azure、设置校验、CSRF、日志筛选、改密），初始化一个 `admin/admin12345` 的空实例后可直接运行：

```bash
bash scripts/smoke_test.sh
```

---

## 界面预览

| 调试台 | 暗色模式 |
| --- | --- |
| ![调试台](docs/screenshot-playground.png) | ![暗色](docs/screenshot-dark.png) |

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
scripts/       本地联调用的模拟上游
```

---

## 生产部署建议

- **一定要放在 HTTPS 后面**（Nginx / Caddy / Cloudflare），否则 Cookie 与 Key 会明文传输。反向代理时记得关闭缓冲，否则流式会被攒成一次性返回：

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

- **systemd**：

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

- 数据库文件 `data/gateway.db` 是全部资产（渠道、令牌、日志），**定期备份**即可。
- 令牌明文存储于本地 SQLite（便于后台随时复制），请限制数据目录权限（`chmod 700 data`）。
- 建议给对外令牌设置额度与限流，避免单个 Key 被打爆。

---

## 常见问题

**Q：流式响应没有逐字返回，而是一次性出来？**
反向代理开了缓冲。设置 `proxy_buffering off;`（Nginx）或 `--no-buffer`（Cloudflare 需关闭 Rocket Loader）。

**Q：上游没返回 usage，Token 统计准确吗？**
网关会做本地估算（CJK 按 1 字 1 token、其他按 4 字符 1 token）。OpenAI / Azure 渠道会自动注入 `stream_options.include_usage` 拿到精确值，若上游拒绝该参数会自动降级重试。

**Q：能用 Claude 的 `/v1/messages` 原生接口吗？**
当前对外的统一入口是 OpenAI 格式；Anthropic 渠道在网关内部完成转换。客户端使用 OpenAI SDK 即可调用 Claude。

**Q：忘记管理员密码怎么办？**
停止服务，删除 `data/gateway.db` 中的 `users` 表数据（`sqlite3 data/gateway.db "DELETE FROM users; DELETE FROM sessions;"`），重启后会重新进入初始化引导。渠道、令牌、日志都会保留。

---

MIT License
