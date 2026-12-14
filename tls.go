package main

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/pem"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/crypto/acme/autocert"
)

type CertStatus struct {
	Enabled     bool     `json:"enabled"`
	Domains     []string `json:"domains"`
	HTTPSAddr   string   `json:"https_addr"`
	HTTPAddr    string   `json:"http_addr"`
	HTTPSActive bool     `json:"https_active"`
	HTTPActive  bool     `json:"http_active"`
	Issued      bool     `json:"issued"`
	Issuer      string   `json:"issuer,omitempty"`
	NotAfter    int64    `json:"not_after,omitempty"`
	DaysLeft    int      `json:"days_left,omitempty"`
	LastError   string   `json:"last_error,omitempty"`
	CertDir     string   `json:"cert_dir"`
}

func normalizeDomains(raw string) []string {
	parts := strings.FieldsFunc(raw, func(r rune) bool {
		return r == ',' || r == '\n' || r == '\r' || r == ' ' || r == ';' || r == '，'
	})
	seen := map[string]bool{}
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(strings.ToLower(p))
		p = strings.TrimPrefix(p, "https://")
		p = strings.TrimPrefix(p, "http://")
		if i := strings.IndexByte(p, '/'); i >= 0 {
			p = p[:i]
		}
		if host, _, err := net.SplitHostPort(p); err == nil && host != "" {
			p = host
		}
		p = strings.TrimSuffix(p, ".")
		if p == "" || seen[p] {
			continue
		}
		seen[p] = true
		out = append(out, p)
	}
	return out
}

func isValidDomain(d string) bool {
	if len(d) < 3 || len(d) > 253 || !strings.Contains(d, ".") {
		return false
	}
	for i := 0; i < len(d); i++ {
		c := d[i]
		if !((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '.' || c == '-') {
			return false
		}
	}
	return !strings.HasPrefix(d, ".") && !strings.HasPrefix(d, "-") && !strings.HasSuffix(d, "-")
}

// HTTPHandlerWithACME 让主 HTTP 端口也能响应 ACME HTTP-01 验证请求（便于 80 端口反代或端口映射场景）
func (a *App) HTTPHandlerWithACME(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/.well-known/acme-challenge/") {
			a.tlsMu.Lock()
			mgr := a.acmeMgr
			a.tlsMu.Unlock()
			if mgr != nil {
				mgr.HTTPHandler(next).ServeHTTP(w, r)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (a *App) reloadTLS() {
	a.tlsMu.Lock()
	defer a.tlsMu.Unlock()

	a.stopTLSLocked()

	enabled := a.Setting("https_enabled") == "1"
	domains := normalizeDomains(a.Setting("domain"))
	if !enabled || len(domains) == 0 {
		a.acmeMgr = nil
		a.tlsLastErr = ""
		return
	}

	certDir := filepath.Join(a.dataDir, "certs")
	if err := os.MkdirAll(certDir, 0o700); err != nil {
		a.tlsLastErr = "创建证书目录失败: " + err.Error()
		return
	}

	httpsAddr := strings.TrimSpace(a.Setting("https_addr"))
	if httpsAddr == "" {
		httpsAddr = ":443"
	}
	httpAddr := strings.TrimSpace(a.Setting("http_challenge_addr"))
	if httpAddr == "" {
		httpAddr = ":80"
	}

	m := &autocert.Manager{
		Prompt:     autocert.AcceptTOS,
		HostPolicy: autocert.HostWhitelist(domains...),
		Cache:      autocert.DirCache(certDir),
		Email:      strings.TrimSpace(a.Setting("acme_email")),
	}
	a.acmeMgr = m
	a.tlsLastErr = ""

	handler := a.rootHandler
	if handler == nil {
		mux := http.NewServeMux()
		a.Routes(mux)
		handler = withRecover(withAccessLog(a.HTTPHandlerWithACME(mux), a.debug))
	}

	lnTLS, err := net.Listen("tcp", httpsAddr)
	if err != nil {
		a.tlsLastErr = fmt.Sprintf("HTTPS 端口 %s 监听失败: %v", httpsAddr, err)
		log.Printf("[tls] %s", a.tlsLastErr)
	} else {
		srv := &http.Server{
			Addr:              httpsAddr,
			Handler:           handler,
			TLSConfig:         m.TLSConfig(),
			ReadHeaderTimeout: 20 * time.Second,
			IdleTimeout:       120 * time.Second,
		}
		a.httpsSrv = srv
		a.tlsHTTPSActive = true
		go func() {
			if err := srv.ServeTLS(lnTLS, "", ""); err != nil && err != http.ErrServerClosed {
				log.Printf("[tls] HTTPS 服务异常退出: %v", err)
			}
		}()
		log.Printf("[tls] HTTPS 已启动，监听 %s，域名: %s", httpsAddr, strings.Join(domains, ", "))
	}

	// 启动 HTTP-01 挑战与 HTTPS 跳转监听（若与主监听端口不同且未禁用）
	if httpAddr != "off" && httpAddr != a.mainAddr && httpAddr != httpsAddr {
		lnHTTP, err := net.Listen("tcp", httpAddr)
		if err != nil {
			log.Printf("[tls] HTTP-01 端口 %s 监听跳过: %v", httpAddr, err)
		} else {
			redirect := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				target := "https://" + r.Host + r.URL.RequestURI()
				http.Redirect(w, r, target, http.StatusMovedPermanently)
			})
			srv80 := &http.Server{
				Addr:              httpAddr,
				Handler:           m.HTTPHandler(redirect),
				ReadHeaderTimeout: 10 * time.Second,
				IdleTimeout:       60 * time.Second,
			}
			a.httpChalSrv = srv80
			a.tlsHTTPActive = true
			go func() {
				if err := srv80.Serve(lnHTTP); err != nil && err != http.ErrServerClosed {
					log.Printf("[tls] HTTP-01 服务异常退出: %v", err)
				}
			}()
		}
	}
}

func (a *App) stopTLSLocked() {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if a.httpsSrv != nil {
		_ = a.httpsSrv.Shutdown(ctx)
		a.httpsSrv = nil
	}
	if a.httpChalSrv != nil {
		_ = a.httpChalSrv.Shutdown(ctx)
		a.httpChalSrv = nil
	}
	a.tlsHTTPSActive = false
	a.tlsHTTPActive = false
}

func (a *App) StopTLS() {
	a.tlsMu.Lock()
	defer a.tlsMu.Unlock()
	a.stopTLSLocked()
}

func (a *App) CertStatus() CertStatus {
	a.tlsMu.Lock()
	httpsActive := a.tlsHTTPSActive
	httpActive := a.tlsHTTPActive
	lastErr := a.tlsLastErr
	a.tlsMu.Unlock()

	domains := normalizeDomains(a.Setting("domain"))
	httpsAddr := strings.TrimSpace(a.Setting("https_addr"))
	if httpsAddr == "" {
		httpsAddr = ":443"
	}
	httpAddr := strings.TrimSpace(a.Setting("http_challenge_addr"))
	if httpAddr == "" {
		httpAddr = ":80"
	}
	certDir := filepath.Join(a.dataDir, "certs")

	st := CertStatus{
		Enabled:     a.Setting("https_enabled") == "1",
		Domains:     domains,
		HTTPSAddr:   httpsAddr,
		HTTPAddr:    httpAddr,
		HTTPSActive: httpsActive,
		HTTPActive:  httpActive,
		LastError:   lastErr,
		CertDir:     certDir,
	}

	if len(domains) > 0 {
		if issuer, notAfter, ok := readCachedCertInfo(filepath.Join(certDir, domains[0])); ok {
			st.Issued = true
			st.Issuer = issuer
			st.NotAfter = notAfter.UnixMilli()
			st.DaysLeft = int(time.Until(notAfter).Hours() / 24)
		}
	}
	return st
}

func readCachedCertInfo(path string) (issuer string, notAfter time.Time, ok bool) {
	data, err := os.ReadFile(path)
	if err != nil {
		return "", time.Time{}, false
	}
	for len(data) > 0 {
		var block *pem.Block
		block, data = pem.Decode(data)
		if block == nil {
			break
		}
		if block.Type == "CERTIFICATE" {
			cert, err := x509.ParseCertificate(block.Bytes)
			if err == nil {
				iss := cert.Issuer.CommonName
				if iss == "" && len(cert.Issuer.Organization) > 0 {
					iss = cert.Issuer.Organization[0]
				}
				return iss, cert.NotAfter, true
			}
		}
	}
	return "", time.Time{}, false
}

// IssueCertNow 主动向 Let's Encrypt 触发证书申请/续期检查
func (a *App) IssueCertNow(ctx context.Context) (CertStatus, error) {
	domains := normalizeDomains(a.Setting("domain"))
	if len(domains) == 0 {
		return a.CertStatus(), fmt.Errorf("请先设置并保存域名")
	}
	if a.Setting("https_enabled") != "1" {
		return a.CertStatus(), fmt.Errorf("请先启用自动 HTTPS 证书")
	}

	a.tlsMu.Lock()
	mgr := a.acmeMgr
	a.tlsMu.Unlock()
	if mgr == nil {
		a.reloadTLS()
		a.tlsMu.Lock()
		mgr = a.acmeMgr
		a.tlsMu.Unlock()
	}
	if mgr == nil {
		return a.CertStatus(), fmt.Errorf("ACME 管理器初始化失败")
	}

	type res struct {
		cert *tls.Certificate
		err  error
	}
	ch := make(chan res, 1)
	go func() {
		c, err := mgr.GetCertificate(&tls.ClientHelloInfo{ServerName: domains[0]})
		ch <- res{cert: c, err: err}
	}()

	select {
	case <-ctx.Done():
		err := fmt.Errorf("证书申请超时（请确认域名已解析到本机且 80/443 端口可从公网访问）")
		a.tlsMu.Lock()
		a.tlsLastErr = err.Error()
		a.tlsMu.Unlock()
		return a.CertStatus(), err
	case r := <-ch:
		a.tlsMu.Lock()
		if r.err != nil {
			a.tlsLastErr = r.err.Error()
		} else {
			a.tlsLastErr = ""
		}
		a.tlsMu.Unlock()
		if r.err != nil {
			return a.CertStatus(), r.err
		}
		return a.CertStatus(), nil
	}
}
