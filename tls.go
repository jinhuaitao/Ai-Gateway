package main

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const letsEncryptDirectory = "https://acme-v02.api.letsencrypt.org/directory"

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

// HTTPHandlerWithACME 让主 HTTP 端口也能响应 ACME HTTP-01 验证请求
func (a *App) HTTPHandlerWithACME(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		const prefix = "/.well-known/acme-challenge/"
		if strings.HasPrefix(r.URL.Path, prefix) {
			token := strings.TrimPrefix(r.URL.Path, prefix)
			if v, ok := a.acmeChallenges.Load(token); ok {
				w.Header().Set("Content-Type", "application/octet-stream")
				w.WriteHeader(200)
				_, _ = io.WriteString(w, v.(string))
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
		a.tlsCert.Store(nil)
		a.tlsLastErr = ""
		return
	}

	certDir := filepath.Join(a.dataDir, "certs")
	if err := os.MkdirAll(certDir, 0o700); err != nil {
		a.tlsLastErr = "创建证书目录失败: " + err.Error()
		return
	}

	// 若本地已有未过期证书，先加载到内存
	certPath := filepath.Join(certDir, "cert.pem")
	keyPath := filepath.Join(certDir, "key.pem")
	if pair, err := tls.LoadX509KeyPair(certPath, keyPath); err == nil {
		a.tlsCert.Store(&pair)
	} else {
		a.tlsCert.Store(nil)
	}

	httpsAddr := strings.TrimSpace(a.Setting("https_addr"))
	if httpsAddr == "" {
		httpsAddr = ":443"
	}
	httpAddr := strings.TrimSpace(a.Setting("http_challenge_addr"))
	if httpAddr == "" {
		httpAddr = ":80"
	}

	a.tlsLastErr = ""
	handler := a.rootHandler
	if handler == nil {
		mux := http.NewServeMux()
		a.Routes(mux)
		handler = withRecover(withAccessLog(a.HTTPHandlerWithACME(mux), a.debug))
	}

	tlsCfg := &tls.Config{
		MinVersion: tls.VersionTLS12,
		NextProtos: []string{"h2", "http/1.1"},
		GetCertificate: func(hello *tls.ClientHelloInfo) (*tls.Certificate, error) {
			if c := a.tlsCert.Load(); c != nil {
				return c, nil
			}
			return nil, fmt.Errorf("HTTPS 证书尚未签发")
		},
	}

	lnTLS, err := net.Listen("tcp", httpsAddr)
	if err != nil {
		a.tlsLastErr = fmt.Sprintf("HTTPS 端口 %s 监听失败: %v", httpsAddr, err)
		log.Printf("[tls] %s", a.tlsLastErr)
	} else {
		srv := &http.Server{
			Addr:              httpsAddr,
			Handler:           handler,
			TLSConfig:         tlsCfg,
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

	if httpAddr != "off" && httpAddr != a.mainAddr && httpAddr != httpsAddr {
		lnHTTP, err := net.Listen("tcp", httpAddr)
		if err != nil {
			log.Printf("[tls] HTTP-01 端口 %s 监听跳过: %v", httpAddr, err)
		} else {
			redirect := a.HTTPHandlerWithACME(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				target := "https://" + r.Host + r.URL.RequestURI()
				http.Redirect(w, r, target, http.StatusMovedPermanently)
			}))
			srv80 := &http.Server{
				Addr:              httpAddr,
				Handler:           redirect,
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

	if issuer, notAfter, ok := readCachedCertInfo(filepath.Join(certDir, "cert.pem")); ok {
		st.Issued = true
		st.Issuer = issuer
		st.NotAfter = notAfter.UnixMilli()
		st.DaysLeft = int(time.Until(notAfter).Hours() / 24)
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

// maybeRenewCert 在后台维护周期检查证书是否临近过期（< 30 天）并自动续期
func (a *App) maybeRenewCert() {
	if a.Setting("https_enabled") != "1" || len(normalizeDomains(a.Setting("domain"))) == 0 {
		return
	}
	st := a.CertStatus()
	if st.Issued && st.DaysLeft >= 30 {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	if _, err := a.IssueCertNow(ctx); err != nil {
		log.Printf("[tls] 自动申请/续期证书失败: %v", err)
	} else {
		log.Printf("[tls] 证书已自动申请/续期成功")
	}
}

// IssueCertNow 使用纯标准库 ACME v2 (HTTP-01) 向 Let's Encrypt 申请或续期证书
func (a *App) IssueCertNow(ctx context.Context) (CertStatus, error) {
	domains := normalizeDomains(a.Setting("domain"))
	if len(domains) == 0 {
		return a.CertStatus(), fmt.Errorf("请先设置并保存域名")
	}
	if a.Setting("https_enabled") != "1" {
		return a.CertStatus(), fmt.Errorf("请先启用自动 HTTPS 证书")
	}

	certDir := filepath.Join(a.dataDir, "certs")
	if err := os.MkdirAll(certDir, 0o700); err != nil {
		return a.CertStatus(), err
	}

	err := a.obtainACMECert(ctx, certDir, domains, strings.TrimSpace(a.Setting("acme_email")))
	a.tlsMu.Lock()
	if err != nil {
		a.tlsLastErr = err.Error()
	} else {
		a.tlsLastErr = ""
	}
	a.tlsMu.Unlock()

	if err != nil {
		return a.CertStatus(), err
	}
	pair, err := tls.LoadX509KeyPair(filepath.Join(certDir, "cert.pem"), filepath.Join(certDir, "key.pem"))
	if err == nil {
		a.tlsCert.Store(&pair)
	}
	return a.CertStatus(), nil
}

// ---------- 纯标准库 ACME v2 客户端（无额外第三方依赖） ----------

type acmeClient struct {
	httpc      *http.Client
	newNonce   string
	newAccount string
	newOrder   string
	acctKey    *ecdsa.PrivateKey
	kid        string
	nonceMu    sync.Mutex
	nonce      string
}

func (a *App) obtainACMECert(ctx context.Context, certDir string, domains []string, email string) error {
	acctKey, err := loadOrCreateECKey(filepath.Join(certDir, "account.key"))
	if err != nil {
		return fmt.Errorf("加载账户密钥失败: %w", err)
	}
	c := &acmeClient{
		httpc:   &http.Client{Timeout: 20 * time.Second},
		acctKey: acctKey,
	}

	// 1. 拉取 ACME 目录
	var dir struct {
		NewNonce   string `json:"newNonce"`
		NewAccount string `json:"newAccount"`
		NewOrder   string `json:"newOrder"`
	}
	req, err := http.NewRequestWithContext(ctx, "GET", letsEncryptDirectory, nil)
	if err != nil {
		return err
	}
	resp, err := c.httpc.Do(req)
	if err != nil {
		return fmt.Errorf("连接 Let's Encrypt 失败: %w", err)
	}
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	resp.Body.Close()
	if resp.StatusCode >= 400 || json.Unmarshal(body, &dir) != nil || dir.NewOrder == "" {
		return fmt.Errorf("读取 ACME 目录失败: HTTP %d", resp.StatusCode)
	}
	c.newNonce, c.newAccount, c.newOrder = dir.NewNonce, dir.NewAccount, dir.NewOrder

	// 2. 注册/获取账户 kid
	acctPayload := map[string]any{"termsOfServiceAgreed": true}
	if email != "" {
		acctPayload["contact"] = []string{"mailto:" + email}
	}
	_, hdr, status, err := c.signedPost(ctx, c.newAccount, acctPayload, true)
	if err != nil {
		return fmt.Errorf("ACME 账户注册失败: %w", err)
	}
	if status >= 400 {
		return fmt.Errorf("ACME 账户注册被拒绝: HTTP %d", status)
	}
	c.kid = hdr.Get("Location")
	if c.kid == "" {
		return fmt.Errorf("ACME 未返回账户 Location")
	}

	// 3. 创建订单
	ids := make([]map[string]string, 0, len(domains))
	for _, d := range domains {
		ids = append(ids, map[string]string{"type": "dns", "value": d})
	}
	ordResp, ordHdr, status, err := c.signedPost(ctx, c.newOrder, map[string]any{"identifiers": ids}, false)
	if err != nil || status >= 400 {
		return fmt.Errorf("创建证书订单失败: HTTP %d %v", status, err)
	}
	orderURL := ordHdr.Get("Location")
	var ord struct {
		Status         string   `json:"status"`
		Authorizations []string `json:"authorizations"`
		Finalize       string   `json:"finalize"`
		Certificate    string   `json:"certificate"`
	}
	if err := json.Unmarshal(ordResp, &ord); err != nil {
		return err
	}

	thumb, err := jwkThumbprint(&c.acctKey.PublicKey)
	if err != nil {
		return err
	}

	// 4. 完成所有域名的 HTTP-01 挑战
	var tokensToClean []string
	defer func() {
		for _, tok := range tokensToClean {
			a.acmeChallenges.Delete(tok)
		}
	}()

	for _, authURL := range ord.Authorizations {
		authRaw, _, st, err := c.signedPost(ctx, authURL, nil, false)
		if err != nil || st >= 400 {
			return fmt.Errorf("查询域名授权失败: HTTP %d %v", st, err)
		}
		var authz struct {
			Status     string `json:"status"`
			Identifier struct {
				Value string `json:"value"`
			} `json:"identifier"`
			Challenges []struct {
				Type   string `json:"type"`
				URL    string `json:"url"`
				Token  string `json:"token"`
				Status string `json:"status"`
			} `json:"challenges"`
		}
		if err := json.Unmarshal(authRaw, &authz); err != nil {
			return err
		}
		if authz.Status == "valid" {
			continue
		}
		var chalURL, chalToken string
		for _, ch := range authz.Challenges {
			if ch.Type == "http-01" {
				chalURL, chalToken = ch.URL, ch.Token
				break
			}
		}
		if chalURL == "" {
			return fmt.Errorf("域名 %s 未提供 http-01 挑战", authz.Identifier.Value)
		}
		a.acmeChallenges.Store(chalToken, chalToken+"."+thumb)
		tokensToClean = append(tokensToClean, chalToken)

		if _, _, st, err := c.signedPost(ctx, chalURL, map[string]any{}, false); err != nil || st >= 400 {
			return fmt.Errorf("提交挑战验证失败: HTTP %d %v", st, err)
		}

		// 轮询授权结果
		for {
			select {
			case <-ctx.Done():
				return fmt.Errorf("等待域名 %s 验证超时", authz.Identifier.Value)
			case <-time.After(1500 * time.Millisecond):
			}
			pollRaw, _, st, err := c.signedPost(ctx, authURL, nil, false)
			if err != nil || st >= 400 {
				continue
			}
			var cur struct {
				Status string `json:"status"`
			}
			_ = json.Unmarshal(pollRaw, &cur)
			if cur.Status == "valid" {
				break
			}
			if cur.Status == "invalid" {
				return fmt.Errorf("域名 %s HTTP-01 验证失败，请确认域名已解析到本机且 80 端口公网可达", authz.Identifier.Value)
			}
		}
	}

	// 5. 生成证书私钥与 CSR 并提交 Finalize
	domKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return err
	}
	csrDER, err := x509.CreateCertificateRequest(rand.Reader, &x509.CertificateRequest{
		Subject:  pkix.Name{CommonName: domains[0]},
		DNSNames: domains,
	}, domKey)
	if err != nil {
		return err
	}
	finRaw, _, st, err := c.signedPost(ctx, ord.Finalize, map[string]any{
		"csr": base64.RawURLEncoding.EncodeToString(csrDER),
	}, false)
	if err != nil || st >= 400 {
		return fmt.Errorf("提交 CSR 失败: HTTP %d %v", st, err)
	}
	_ = json.Unmarshal(finRaw, &ord)

	for ord.Status != "valid" || ord.Certificate == "" {
		if ord.Status == "invalid" {
			return fmt.Errorf("证书签发失败（order invalid）")
		}
		select {
		case <-ctx.Done():
			return fmt.Errorf("等待证书签发超时")
		case <-time.After(1500 * time.Millisecond):
		}
		if orderURL == "" {
			break
		}
		pRaw, _, st, err := c.signedPost(ctx, orderURL, nil, false)
		if err == nil && st < 400 {
			_ = json.Unmarshal(pRaw, &ord)
		}
	}
	if ord.Certificate == "" {
		return fmt.Errorf("ACME 未返回证书下载地址")
	}

	// 6. 下载证书链并持久化
	certPEM, _, st, err := c.signedPost(ctx, ord.Certificate, nil, false)
	if err != nil || st >= 400 || len(certPEM) == 0 {
		return fmt.Errorf("下载证书失败: HTTP %d %v", st, err)
	}
	keyDER, err := x509.MarshalECPrivateKey(domKey)
	if err != nil {
		return err
	}
	keyPEM := pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: keyDER})

	if err := os.WriteFile(filepath.Join(certDir, "cert.pem"), certPEM, 0o600); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(certDir, "key.pem"), keyPEM, 0o600); err != nil {
		return err
	}
	return nil
}

func (c *acmeClient) getNonce(ctx context.Context) (string, error) {
	c.nonceMu.Lock()
	n := c.nonce
	c.nonce = ""
	c.nonceMu.Unlock()
	if n != "" {
		return n, nil
	}
	req, err := http.NewRequestWithContext(ctx, "HEAD", c.newNonce, nil)
	if err != nil {
		return "", err
	}
	resp, err := c.httpc.Do(req)
	if err != nil {
		return "", err
	}
	resp.Body.Close()
	return resp.Header.Get("Replay-Nonce"), nil
}

func (c *acmeClient) signedPost(ctx context.Context, targetURL string, payload any, useJWK bool) ([]byte, http.Header, int, error) {
	nonce, err := c.getNonce(ctx)
	if err != nil {
		return nil, nil, 0, err
	}
	var payloadB64 string
	if payload != nil {
		pb, err := json.Marshal(payload)
		if err != nil {
			return nil, nil, 0, err
		}
		payloadB64 = base64.RawURLEncoding.EncodeToString(pb)
	}

	prot := map[string]any{
		"alg":   "ES256",
		"nonce": nonce,
		"url":   targetURL,
	}
	if useJWK {
		prot["jwk"] = ecJWKMap(&c.acctKey.PublicKey)
	} else {
		prot["kid"] = c.kid
	}
	protBytes, err := json.Marshal(prot)
	if err != nil {
		return nil, nil, 0, err
	}
	protB64 := base64.RawURLEncoding.EncodeToString(protBytes)

	signingInput := protB64 + "." + payloadB64
	sum := sha256.Sum256([]byte(signingInput))
	r, s, err := ecdsa.Sign(rand.Reader, c.acctKey, sum[:])
	if err != nil {
		return nil, nil, 0, err
	}
	var sig [64]byte
	r.FillBytes(sig[:32])
	s.FillBytes(sig[32:])

	bodyBytes, _ := json.Marshal(map[string]string{
		"protected": protB64,
		"payload":   payloadB64,
		"signature": base64.RawURLEncoding.EncodeToString(sig[:]),
	})

	req, err := http.NewRequestWithContext(ctx, "POST", targetURL, bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, nil, 0, err
	}
	req.Header.Set("Content-Type", "application/jose+json")
	resp, err := c.httpc.Do(req)
	if err != nil {
		return nil, nil, 0, err
	}
	defer resp.Body.Close()
	if rn := resp.Header.Get("Replay-Nonce"); rn != "" {
		c.nonceMu.Lock()
		c.nonce = rn
		c.nonceMu.Unlock()
	}
	rb, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	return rb, resp.Header, resp.StatusCode, err
}

func ecJWKMap(pub *ecdsa.PublicKey) map[string]string {
	var xb, yb [32]byte
	pub.X.FillBytes(xb[:])
	pub.Y.FillBytes(yb[:])
	return map[string]string{
		"kty": "EC",
		"crv": "P-256",
		"x":   base64.RawURLEncoding.EncodeToString(xb[:]),
		"y":   base64.RawURLEncoding.EncodeToString(yb[:]),
	}
}

func jwkThumbprint(pub *ecdsa.PublicKey) (string, error) {
	var xb, yb [32]byte
	pub.X.FillBytes(xb[:])
	pub.Y.FillBytes(yb[:])
	canonical := fmt.Sprintf(`{"crv":"P-256","kty":"EC","x":"%s","y":"%s"}`,
		base64.RawURLEncoding.EncodeToString(xb[:]),
		base64.RawURLEncoding.EncodeToString(yb[:]),
	)
	sum := sha256.Sum256([]byte(canonical))
	return base64.RawURLEncoding.EncodeToString(sum[:]), nil
}

func loadOrCreateECKey(path string) (*ecdsa.PrivateKey, error) {
	if data, err := os.ReadFile(path); err == nil {
		if block, _ := pem.Decode(data); block != nil {
			if k, err := x509.ParseECPrivateKey(block.Bytes); err == nil {
				return k, nil
			}
		}
	}
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	der, err := x509.MarshalECPrivateKey(k)
	if err != nil {
		return nil, err
	}
	_ = os.WriteFile(path, pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: der}), 0o600)
	return k, nil
}
