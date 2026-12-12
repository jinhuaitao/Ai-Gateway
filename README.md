<div align="center">
  <img src="docs/logo.svg" width="88" height="88" alt="AI Gateway">
  <h1>AI Gateway</h1>
  <p><b>一个二进制，把 OpenAI、Azure、Claude 收进同一个入口</b></p>
  <p><sub>OpenAI 兼容 · 多渠道路由 · 令牌计量 · 内置控制台 · 单文件部署</sub></p>

  <p>
    <img src="https://img.shields.io/badge/Go-1.26+-00ADD8?style=flat-square&logo=go&logoColor=white" alt="Go">
    <img src="https://img.shields.io/badge/License-MIT-4f46e5?style=flat-square" alt="License">
    <img src="https://img.shields.io/badge/Platform-Linux%20%7C%20macOS%20%7C%20Windows-64748b?style=flat-square" alt="Platform">
    <img src="https://img.shields.io/badge/Deploy-single%20binary-16a34a?style=flat-square" alt="Single binary">
  </p>
</div>

<img src="docs/screenshot.png" alt="控制台">

## 为什么用它

| 能力 | 说明 |
|---|---|
| 🔌 **零改动接入** | 任何 OpenAI SDK 改个 `base_url` 就能用，业务代码不用动 |
| 🧭 **多渠道路由** | 优先级 + 权重分摊，401 / 403 / 429 / 5xx 自动切换下一个渠道 |
| 🔑 **多 Key 轮换** | 一个渠道可挂多把 Key，坏 Key 自动跳过并重试 |
| 📊 **按令牌计量** | 额度、限流、过期、可用模型，每次调用都可审计 |
| 🎛 **内置控制台** | 亮 / 暗主题、24 小时流量曲线、对话调试台、日志导出 CSV |
| 📦 **单文件部署** | 静态编译零依赖，SQLite 落地，`./ai-gateway` 就跑起来 |

## 快速开始

**1 · 一键安装（Linux，推荐）**

```bash
curl -o ai-gateway.sh https://raw.githubusercontent.com/jinhuaitao/Ai-Gateway/master/ai-gateway.sh && chmod +x ai-gateway.sh && ./ai-gateway.sh
```

脚本会自动识别 CPU 架构、拉取最新 Release、校验 SHA256、注册 systemd / OpenRC 服务，
最后打印控制台地址。装完再执行一次即是升级（数据目录保留）。

```bash
./ai-gateway.sh install              # 跳过菜单，直接安装
./ai-gateway.sh status               # 查看运行状态与最近日志
./ai-gateway.sh uninstall            # 卸载（会二次确认是否删数据）
GATEWAY_PORT=9090 ./ai-gateway.sh    # 换端口，默认 8080
```

> 需要 root 权限，支持 Debian / Ubuntu / CentOS / Alpine（amd64、arm64）。
> 安装位置：二进制 `/usr/local/bin/ai-gateway`，数据 `/opt/ai-gateway/data`。

**2 · 手动跑起来（任意平台）**

```bash
# 从 Releases 下载对应平台的二进制（这里是 Linux x86_64）
chmod +x ai-gateway_1.0.0_linux_amd64
mv ai-gateway_1.0.0_linux_amd64 ai-gateway
./ai-gateway
```

> 没有预编译包？`go build -o gw . && ./gw` 即可，需要 Go 1.26+。

**3 · 初始化** — 打开 <http://127.0.0.1:8080>，设置管理员账号和密码。

**4 · 接上模型** — 控制台里「渠道」加一个上游，「令牌」生成一个 `sk-` 密钥。

**5 · 改一行代码**

```python
from openai import OpenAI

client = OpenAI(api_key="sk-你的令牌", base_url="http://127.0.0.1:8080/v1")
print(client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "你好"}],
).choices[0].message.content)
```

## 支持的渠道

| 类型 | 接口地址 | 鉴权 | 说明 |
|---|---|---|---|
| OpenAI 兼容 | `https://api.openai.com` | `Bearer` | 一切兼容服务都选它 |
| Azure OpenAI | `https://xxx.openai.azure.com` | `api-key` | 模型名填部署名 |
| Anthropic | `https://api.anthropic.com` | `x-api-key` | 客户端仍用 OpenAI 格式，自动转换 |
| 自定义 | 任意地址 | `Bearer` | vLLM / Ollama / one-api |

## 界面

| 暗色模式 | 对话调试台 |
|:--:|:--:|
| <img src="docs/screenshot-dark.png" width="440"> | <img src="docs/screenshot-playground.png" width="440"> |

## 部署

```bash
docker build -t ai-gateway .
docker run -d --name ai-gateway -p 8080:8080 -v $PWD/data:/data ai-gateway
```

反向代理记得关掉缓冲（`proxy_buffering off;`），否则流式响应会被攒成一次性返回。

## 文档

| | |
|---|---|
| 📘 [使用指南](docs/guide.md) | 安装、命令行参数、渠道详解、Nginx / systemd 部署、常见问题 |
| 🧪 [本地联调](docs/guide.md#本地联调与自测) | 模拟上游 + 17 项回归测试，不消耗真实额度 |
| 🚀 [发布新版本](docs/guide.md#发布新版本在-github-上编译) | 推一个 tag，GitHub Actions 自动编译 6 个平台 |

---

<div align="center">
  <sub>MIT License · 数据全部留在你自己的机器上</sub>
</div>
