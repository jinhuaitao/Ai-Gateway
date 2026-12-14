package main

import (
	"context"
	"embed"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

//go:embed web
var webFS embed.FS

var version = "1.0.0" // 可在编译时用 -ldflags "-X main.version=x.y.z" 覆盖

func main() {
	var (
		addr   = flag.String("addr", envOr("GATEWAY_ADDR", ":8080"), "监听地址，例如 :8080")
		data   = flag.String("data", envOr("GATEWAY_DATA", "./data"), "数据目录")
		debug  = flag.Bool("debug", envOr("GATEWAY_DEBUG", "") == "1", "输出详细日志")
		noOpen = flag.Bool("no-banner", false, "不打印启动横幅")
	)
	flag.Parse()

	if err := os.MkdirAll(*data, 0o755); err != nil {
		log.Fatalf("创建数据目录失败: %v", err)
	}

	app, err := NewApp(*data, *debug)
	if err != nil {
		log.Fatalf("初始化失败: %v", err)
	}
	defer app.Close()

	mux := http.NewServeMux()
	app.Routes(mux)
	handler := withRecover(withAccessLog(app.HTTPHandlerWithACME(mux), *debug))
	app.mainAddr = *addr
	app.rootHandler = handler

	srv := &http.Server{
		Addr:              *addr,
		Handler:           handler,
		ReadHeaderTimeout: 20 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	app.reloadTLS()

	initialized, _ := app.IsInitialized()
	if !*noOpen {
		banner(*addr, *data, initialized)
	}

	go func() {
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("服务启动失败: %v", err)
		}
	}()

	// 后台任务：会话/日志清理
	stop := make(chan struct{})
	go app.backgroundLoop(stop)

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	<-sig
	close(stop)
	log.Println("正在关闭服务...")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
	log.Println("已退出")
}

func banner(addr, data string, initialized bool) {
	host := addr
	if strings.HasPrefix(host, ":") {
		host = "127.0.0.1" + host
	}
	host = strings.Replace(host, "0.0.0.0", "127.0.0.1", 1)
	fmt.Printf(`
  ┌──────────────────────────────────────────────┐
  │   AI Gateway  ·  OpenAI 兼容中转站  v%-6s │
  └──────────────────────────────────────────────┘
   控制台   http://%s/
   接口地址 http://%s/v1
   数据目录 %s
`, version, host, host, absOr(data))

	if !initialized {
		fmt.Printf("   状态     ● 未初始化 —— 首次打开控制台会引导你设置管理员账号\n\n")
	} else {
		fmt.Printf("   状态     ● 已就绪\n\n")
	}
}

func absOr(p string) string {
	if a, err := filepath.Abs(p); err == nil {
		return a
	}
	return p
}

func envOr(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

// staticFS 返回内嵌前端文件系统
func staticFS() fs.FS {
	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		log.Fatalf("加载内嵌前端失败: %v", err)
	}
	return sub
}
