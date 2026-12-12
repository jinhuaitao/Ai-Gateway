#!/bin/bash

# =========================================================
#  AI Gateway - One-Click Installer (Auto IP / Auto Arch)
#  Project: https://github.com/jinhuaitao/Ai-Gateway
#  System : Debian/Ubuntu (Systemd) & Alpine (OpenRC)
#  Usage  : bash ai-gateway.sh            # 交互菜单
#           bash ai-gateway.sh install    # 直接安装
#           bash ai-gateway.sh uninstall  # 直接卸载
# =========================================================

# --- 基础配置 ---
REPO="jinhuaitao/Ai-Gateway"
APP_NAME="ai-gateway"
BIN_PATH="/usr/local/bin/${APP_NAME}"
INSTALL_DIR="/opt/${APP_NAME}"
DATA_DIR="${INSTALL_DIR}/data"
SERVICE_NAME="${APP_NAME}"
PORT="${GATEWAY_PORT:-8080}"   # 监听端口，可用 GATEWAY_PORT=9090 bash ai-gateway.sh 覆盖
FALLBACK_VERSION="1.0.0.0"
GH_PROXY="https://jht126.eu.org/"

# --- 颜色与样式配置 ---
RED='\033[31m'
GREEN='\033[32m'
YELLOW='\033[33m'
BLUE='\033[34m'
CYAN='\033[36m'
BOLD='\033[1m'
PLAIN='\033[0m'

# 图标定义
ICON_SUCCESS="✅"
ICON_FAIL="❌"
ICON_WARN="⚠️"
ICON_INFO="ℹ️"
ICON_ROCKET="🚀"
ICON_TRASH="🗑️"
ICON_GLOBE="🌍"

# --- UI 辅助函数 ---

clear_screen() {
    clear
}

print_line() {
    echo -e "${BLUE}————————————————————————————————————————————————————${PLAIN}"
}

print_logo() {
    clear_screen
    echo -e "${CYAN}${BOLD}"
    echo "    _    ___     ____      _                            "
    echo "   / \  |_ _|   / ___| __ _| |_ _____      ____ _ _   _ "
    echo "  / _ \  | |   | |  _ / _\` | __/ _ \\ \ /\ / / _\` | | | |"
    echo " / ___ \ | |   | |_| | (_| | ||  __/ \ V  V / (_| | |_| |"
    echo "/_/   \_\___|  \____|\__,_|\__\___|  \_/\_/ \__,_|\__, |"
    echo "                                                  |___/ "
    echo -e "${PLAIN}"
    echo -e "   ${YELLOW}AI Gateway 一键安装脚本${PLAIN}"
    echo -e "   ${CYAN}OpenAI 兼容 · 多渠道路由 · 令牌计量 · 内置控制台${PLAIN}"
    print_line
}

log_info() {
    echo -e "${BLUE}[${ICON_INFO}] ${PLAIN} $1"
}

log_success() {
    echo -e "${GREEN}[${ICON_SUCCESS}] ${PLAIN} $1"
}

log_error() {
    echo -e "${RED}[${ICON_FAIL}] ${PLAIN} $1"
}

log_warn() {
    echo -e "${YELLOW}[${ICON_WARN}] ${PLAIN} $1"
}

# --- 系统检查 ---

check_root() {
    if [ "$(id -u)" != "0" ]; then
        log_error "请使用 root 用户运行此脚本！"
        exit 1
    fi
}

check_dependencies() {
    local missing=""
    command -v wget >/dev/null 2>&1 || command -v curl >/dev/null 2>&1 || missing="wget"
    command -v tar  >/dev/null 2>&1 || missing="$missing tar"

    if [ -n "$missing" ]; then
        log_info "正在安装必要组件 (${missing# })..."
        if [ -f /etc/alpine-release ]; then
            apk add --no-cache $missing >/dev/null 2>&1
        elif [ -f /etc/debian_version ]; then
            apt-get update >/dev/null 2>&1 && apt-get install -y $missing >/dev/null 2>&1
        elif command -v dnf >/dev/null 2>&1; then
            dnf install -y $missing >/dev/null 2>&1
        elif command -v yum >/dev/null 2>&1; then
            yum install -y $missing >/dev/null 2>&1
        fi
        log_success "组件安装完成"
    fi
}

# 统一 HTTP GET：优先 wget，回退 curl
http_get() {
    local url="$1"
    if command -v wget >/dev/null 2>&1; then
        wget -qO- --timeout=10 --tries=1 "$url" 2>/dev/null
    else
        curl -fsSL --max-time 10 "$url" 2>/dev/null
    fi
}

# 统一 HTTP 下载：成功返回 0
http_download() {
    local url="$1" dest="$2"
    if command -v wget >/dev/null 2>&1; then
        wget -q -O "$dest" --timeout=30 --tries=2 "$url" 2>/dev/null
    else
        curl -fsSL --max-time 300 -o "$dest" "$url" 2>/dev/null
    fi
}

# --- 版本与架构 ---

detect_arch() {
    local arch
    arch=$(uname -m)
    case "$arch" in
        x86_64|amd64)
            ARCH="amd64"
            ;;
        aarch64|arm64)
            ARCH="arm64"
            ;;
        armv6l|armv7l|armv7)
            ARCH="armv6"
            ;;
        *)
            log_error "不支持的系统架构: $arch（官方仅提供 linux amd64 / arm64）"
            return 1
            ;;
    esac
    return 0
}

fetch_latest_version() {
    local tag="" json=""
    local api="https://api.github.com/repos/${REPO}/releases/latest"

    json=$(http_get "$api")
    [ -z "$json" ] && json=$(http_get "${GH_PROXY}${api}")

    if [ -n "$json" ]; then
        tag=$(echo "$json" | grep -o '"tag_name"[[:space:]]*:[[:space:]]*"[^"]*"' | head -n1 | sed 's/.*"\([^"]*\)"$/\1/')
    fi

    if [ -z "$tag" ]; then
        log_warn "无法获取最新版本号，使用内置版本: v${FALLBACK_VERSION}"
        tag="v${FALLBACK_VERSION}"
    fi

    LATEST_TAG="$tag"
    # 资产名里的版本号不带 v 前缀
    LATEST_VERSION="${tag#v}"
    return 0
}

# --- 服务管理抽象 ---

service_exists() {
    [ -f "/etc/systemd/system/${SERVICE_NAME}.service" ] || [ -f "/etc/init.d/${SERVICE_NAME}" ]
}

is_running() {
    if [ -f /etc/alpine-release ]; then
        service "${SERVICE_NAME}" status >/dev/null 2>&1
    else
        systemctl is-active --quiet "${SERVICE_NAME}" 2>/dev/null
    fi
}

restart_service() {
    if [ -f /etc/alpine-release ]; then
        service "${SERVICE_NAME}" restart >/dev/null 2>&1
    else
        systemctl restart "${SERVICE_NAME}" >/dev/null 2>&1
    fi
}

# --- 核心功能 ---

write_service() {
    if [ -f /etc/alpine-release ]; then
        # Alpine OpenRC
        # 注意：command_background=true 时必须显式指定 output_log/error_log，
        # 否则 OpenRC 会把 stdout/stderr 丢进 /dev/null，日志文件永远不会生成。
        cat > /etc/init.d/${SERVICE_NAME} <<EOF
#!/sbin/openrc-run
name="${APP_NAME}"
command="${BIN_PATH}"
command_args="-addr :${PORT} -data ${DATA_DIR}"
command_background=true
pidfile="/run/${SERVICE_NAME}.pid"
output_log="/var/log/${APP_NAME}.log"
error_log="/var/log/${APP_NAME}.log"

depend() {
    need net
    after firewall
}
EOF
        touch "/var/log/${APP_NAME}.log"
        chmod +x /etc/init.d/${SERVICE_NAME}
        rc-update add ${SERVICE_NAME} default >/dev/null 2>&1
        service ${SERVICE_NAME} restart >/dev/null 2>&1
        log_success "Alpine OpenRC 服务配置完成（日志: /var/log/${APP_NAME}.log）"

    elif command -v systemctl >/dev/null 2>&1; then
        # Debian / Ubuntu / CentOS Systemd
        cat > /etc/systemd/system/${SERVICE_NAME}.service <<EOF
[Unit]
Description=AI Gateway (OpenAI-compatible LLM Gateway)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${INSTALL_DIR}
ExecStart=${BIN_PATH} -addr :${PORT} -data ${DATA_DIR}
Restart=always
RestartSec=3
User=root
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF
        systemctl daemon-reload
        systemctl enable ${SERVICE_NAME} >/dev/null 2>&1
        systemctl restart ${SERVICE_NAME}
        log_success "Systemd 服务配置完成"
    else
        log_warn "未识别的初始化系统，仅完成文件下载，未配置开机自启。"
        log_info "可手动前台运行: ${CYAN}${BIN_PATH} -addr :${PORT} -data ${DATA_DIR}${PLAIN}"
        return 1
    fi
    return 0
}

verify_checksum() {
    local file="$1" name="$2" sumfile="$3"
    [ -s "$sumfile" ] || return 0
    command -v sha256sum >/dev/null 2>&1 || return 0

    local expect actual
    # checksums.txt 的行格式为 "<sha256>  ./<文件名>"，两种写法都兼容
    expect=$(awk -v n="$name" '$2 == n || $2 == "./" n {print $1}' "$sumfile" 2>/dev/null | head -n1)
    [ -z "$expect" ] && return 0

    actual=$(sha256sum "$file" | awk '{print $1}')
    if [ "$expect" = "$actual" ]; then
        log_success "SHA256 校验通过"
        return 0
    fi
    log_error "SHA256 校验失败（期望 $expect，实际 $actual）"
    return 1
}

install_gateway() {
    print_logo
    echo -e "${BOLD}正在开始安装 AI Gateway...${PLAIN}\n"

    check_dependencies
    detect_arch || { read -p "按回车键返回..."; return; }

    log_info "检测到系统架构: ${CYAN}$(uname -m)${PLAIN} → 使用 ${CYAN}linux_${ARCH}${PLAIN} 版本"

    # 升级提示
    if [ -f "$BIN_PATH" ]; then
        log_warn "检测到已安装的 AI Gateway，本次操作将覆盖升级（数据目录保留）"
    fi

    # 1. 解析最新版本
    log_info "正在获取最新版本信息..."
    fetch_latest_version
    log_info "目标版本: ${CYAN}${LATEST_TAG}${PLAIN}"

    # 2. 准备目录
    mkdir -p "$INSTALL_DIR" "$DATA_DIR"
    chmod 700 "$DATA_DIR"

    # 3. 下载
    local asset="${APP_NAME}_${LATEST_VERSION}_linux_${ARCH}"
    local base="https://github.com/${REPO}/releases/download/${LATEST_TAG}"
    local tmp_bin="/tmp/${asset}.$$"
    local tmp_sum="/tmp/checksums.txt.$$"
    local ok=0

    log_info "正在下载二进制文件..."
    if http_download "${base}/${asset}" "$tmp_bin" && [ -s "$tmp_bin" ]; then
        ok=1
    else
        log_warn "直连下载失败，尝试使用加速节点..."
        if http_download "${GH_PROXY}${base}/${asset}" "$tmp_bin" && [ -s "$tmp_bin" ]; then
            ok=1
        fi
    fi

    # 部分版本以 .tar.gz 形式发布，做一次兜底
    if [ "$ok" -ne 1 ]; then
        log_warn "未找到裸二进制，尝试压缩包格式..."
        local tmp_tar="/tmp/${asset}.tar.gz.$$"
        if http_download "${GH_PROXY}${base}/${asset}.tar.gz" "$tmp_tar" && [ -s "$tmp_tar" ]; then
            if tar -xzf "$tmp_tar" -C /tmp >/dev/null 2>&1; then
                local extracted
                extracted=$(find /tmp -maxdepth 2 -type f -name "${APP_NAME}" -newer "$tmp_tar" 2>/dev/null | head -n1)
                if [ -n "$extracted" ]; then
                    cp -f "$extracted" "$tmp_bin"
                    rm -f "$extracted"
                    ok=1
                fi
            fi
        fi
        rm -f "$tmp_tar"
    fi

    if [ "$ok" -ne 1 ]; then
        log_error "下载失败，请检查网络连接或手动从 Releases 下载。"
        log_info "地址: ${CYAN}${base}/${asset}${PLAIN}"
        rm -f "$tmp_bin" "$tmp_sum"
        read -p "按回车键返回..."
        return
    fi
    log_success "下载完成"

    # 4. 校验
    if http_download "${base}/checksums.txt" "$tmp_sum" && [ -s "$tmp_sum" ]; then
        if ! verify_checksum "$tmp_bin" "$asset" "$tmp_sum"; then
            rm -f "$tmp_bin" "$tmp_sum"
            read -p "按回车键返回..."
            return
        fi
    else
        log_warn "未获取到 checksums.txt，跳过完整性校验"
    fi
    rm -f "$tmp_sum"

    # 5. 安装
    mv -f "$tmp_bin" "$BIN_PATH"
    chmod +x "$BIN_PATH"
    log_success "已安装至: ${CYAN}${BIN_PATH}${PLAIN}"

    # 6. 配置服务
    log_info "正在配置系统服务..."
    if ! write_service; then
        read -p "按回车键返回..."
        return
    fi

    # 7. 等待启动并自检（/healthz 无需鉴权，返回 {"status":"ok",...}）
    log_info "正在等待服务启动..."
    local i=0 resp=""
    while [ $i -lt 10 ]; do
        resp=$(http_get "http://127.0.0.1:${PORT}/healthz")
        if echo "$resp" | grep -q '"status"'; then
            log_success "健康检查通过: ${resp}"
            break
        fi
        sleep 1
        i=$((i + 1))
    done

    # 8. 获取 IP 地址
    log_info "正在检测服务器 IP 地址..."
    SERVER_IP=$(http_get "https://ipv4.icanhazip.com" | tr -d '[:space:]')
    [ -z "$SERVER_IP" ] && SERVER_IP=$(http_get "https://ifconfig.me" | tr -d '[:space:]')
    [ -z "$SERVER_IP" ] && SERVER_IP="[你的服务器IP]"

    echo ""
    print_line
    if is_running; then
        echo -e " ${ICON_ROCKET} ${GREEN}AI Gateway 安装并启动成功！${PLAIN}"
    else
        echo -e " ${ICON_WARN} ${YELLOW}AI Gateway 已安装，但服务可能未正常启动${PLAIN}"
        echo -e " 排查命令: ${CYAN}journalctl -u ${SERVICE_NAME} -n 50 --no-pager${PLAIN}"
    fi
    print_line
    echo -e " 版本号  : ${CYAN}${LATEST_TAG}${PLAIN}"
    echo -e " 程序路径: ${CYAN}${BIN_PATH}${PLAIN}"
    echo -e " 数据目录: ${CYAN}${DATA_DIR}${PLAIN}  ${YELLOW}(gateway.db 在此，记得备份)${PLAIN}"
    echo -e " ${ICON_GLOBE} 控制台  : ${CYAN}${BOLD}http://${SERVER_IP}:${PORT}${PLAIN}"
    echo -e " ${ICON_GLOBE} 接口地址: ${CYAN}http://${SERVER_IP}:${PORT}/v1${PLAIN}"
    print_line
    echo -e " ${YELLOW}首次访问请在网页上设置管理员账号和密码${PLAIN}"
    echo -e " ${YELLOW}生产环境请务必套一层 HTTPS 反向代理，否则 Cookie 与 Key 明文传输${PLAIN}"
    echo ""
    read -p "按回车键返回主菜单..."
}

uninstall_gateway() {
    print_logo
    echo -e "${BOLD}正在卸载 AI Gateway...${PLAIN}\n"

    # 停止并删除服务
    if [ -f /etc/alpine-release ]; then
        if [ -f "/etc/init.d/${SERVICE_NAME}" ]; then
            service ${SERVICE_NAME} stop >/dev/null 2>&1
            rc-update del ${SERVICE_NAME} default >/dev/null 2>&1
            rm -f "/etc/init.d/${SERVICE_NAME}"
            log_success "服务已停止并移除 (OpenRC)"
        fi
    elif command -v systemctl >/dev/null 2>&1; then
        if [ -f "/etc/systemd/system/${SERVICE_NAME}.service" ]; then
            systemctl stop ${SERVICE_NAME} >/dev/null 2>&1
            systemctl disable ${SERVICE_NAME} >/dev/null 2>&1
            rm -f "/etc/systemd/system/${SERVICE_NAME}.service"
            systemctl daemon-reload
            log_success "服务已停止并移除 (Systemd)"
        fi
    fi

    # 删除二进制
    if [ -f "$BIN_PATH" ]; then
        rm -f "$BIN_PATH"
        log_success "二进制文件已删除"
    else
        log_warn "未找到二进制文件 (可能已被删除)"
    fi

    # 数据目录（含渠道/令牌/日志）需二次确认
    if [ -d "$INSTALL_DIR" ]; then
        echo ""
        log_warn "数据目录 ${CYAN}${DATA_DIR}${PLAIN} 内含管理员账号、渠道、令牌与日志"
        read -p " 是否一并删除？不可恢复 [y/N]: " del_data
        if [ "$del_data" = "y" ] || [ "$del_data" = "Y" ]; then
            rm -rf "$INSTALL_DIR"
            log_success "数据目录已删除"
        else
            log_info "已保留数据目录，重装后可继续使用原有配置"
        fi
    fi

    echo ""
    print_line
    echo -e " ${ICON_TRASH} ${GREEN}AI Gateway 已卸载。${PLAIN}"
    print_line
    echo ""
    read -p "按回车键返回主菜单..."
}

show_status() {
    print_logo
    echo -e "${BOLD}AI Gateway 运行状态${PLAIN}\n"

    if [ ! -f "$BIN_PATH" ]; then
        log_warn "未检测到已安装的程序（${BIN_PATH}）"
        echo ""
        read -p "按回车键返回主菜单..."
        return
    fi

    if is_running; then
        echo -e " 服务状态: ${GREEN}运行中 (Active)${PLAIN}"
    else
        echo -e " 服务状态: ${RED}未运行 (Inactive)${PLAIN}"
    fi
    echo -e " 程序路径: ${CYAN}${BIN_PATH}${PLAIN}"
    echo -e " 数据目录: ${CYAN}${DATA_DIR}${PLAIN}"
    [ -f "${DATA_DIR}/gateway.db" ] && \
        echo -e " 数据库  : ${CYAN}${DATA_DIR}/gateway.db${PLAIN} ($(du -h "${DATA_DIR}/gateway.db" | awk '{print $1}'))"

    SERVER_IP=$(http_get "https://ipv4.icanhazip.com" | tr -d '[:space:]')
    [ -n "$SERVER_IP" ] && echo -e " ${ICON_GLOBE} 控制台  : ${CYAN}http://${SERVER_IP}:${PORT}${PLAIN}"

    echo ""
    print_line
    echo -e " ${BOLD}最近日志（末尾 20 行）${PLAIN}"
    print_line
    if [ -f /etc/alpine-release ]; then
        tail -n 20 "/var/log/${APP_NAME}.log" 2>/dev/null || echo "  (暂无日志)"
    else
        journalctl -u ${SERVICE_NAME} -n 20 --no-pager 2>/dev/null || echo "  (暂无日志)"
    fi
    print_line
    echo ""
    read -p "按回车键返回主菜单..."
}

# --- 菜单系统 ---

show_menu() {
    check_root
    while true; do
        print_logo
        echo -e " ${GREEN}1.${PLAIN} 安装 / 更新 AI Gateway ${YELLOW}(Install)${PLAIN}"
        echo -e " ${GREEN}2.${PLAIN} 卸载 AI Gateway ${YELLOW}(Uninstall)${PLAIN}"
        echo -e " ${GREEN}3.${PLAIN} 查看运行状态与日志 ${YELLOW}(Status)${PLAIN}"
        echo -e " ${GREEN}0.${PLAIN} 退出脚本 ${YELLOW}(Exit)${PLAIN}"
        echo ""
        print_line
        echo -e "${CYAN}提示: 自动识别系统架构与 Systemd / OpenRC，默认端口 ${PORT}${PLAIN}"
        echo ""
        read -p " 请输入选项 [0-3]: " choice

        case "$choice" in
            1) install_gateway ;;
            2) uninstall_gateway ;;
            3) show_status ;;
            0) exit 0 ;;
            *) echo -e "\n${RED}输入无效，请重新输入...${PLAIN}"; sleep 1 ;;
        esac
    done
}

# --- 入口处理 ---

if [ "$1" = "install" ]; then
    check_root
    install_gateway
    exit 0
elif [ "$1" = "uninstall" ]; then
    check_root
    uninstall_gateway
    exit 0
elif [ "$1" = "status" ]; then
    check_root
    show_status
    exit 0
else
    show_menu
fi
