/* =========================================================
   Settings View (Tabbed Infrastructure Settings)
   ========================================================= */
import { $, $$, S, api, esc, icon, toast, confirmDialog, initPasswordToggles } from './core.js';

export async function renderSettings() {
  const [r, health] = await Promise.all([
    api('/api/admin/settings'),
    fetch('/healthz').then(x => x.json()).catch(() => null),
  ]);
  S.settings = r.settings || {};
  const st = S.settings;
  const hours = Math.floor((r.uptime || 0) / 3600);
  const mins = Math.floor(((r.uptime || 0) % 3600) / 60);
  const tab = S.settingsTab || 'general';

  const tabs = [
    { id: 'general', label: '基础与路由', icon: 'settings' },
    { id: 'tls', label: '域名与 HTTPS', icon: 'globe' },
    { id: 'security', label: '账号安全', icon: 'shield' },
    { id: 'data', label: '数据与运行状态', icon: 'database' },
  ];

  $('#view').innerHTML = `
    <div class="settings-tabs">
      ${tabs.map(t => `<button type="button" class="settings-tab ${tab === t.id ? 'on' : ''}" data-stab="${t.id}">${icon(t.icon)}${t.label}</button>`).join('')}
    </div>

    <div class="${tab === 'general' ? '' : 'hidden'}" data-spanel="general">
      <div class="card" style="max-width:780px">
        <div class="card-head"><h3>${icon('settings')}基础与路由参数</h3><span class="aside">保存后立即生效</span></div>
        <div class="card-pad">
          <div class="form-row">
            <label class="field"><span>站点名称</span>
              <input id="set-site" value="${esc(st.site_name || 'AI Gateway')}" maxlength="40">
            </label>
            <label class="field"><span>出站代理地址 <em class="opt">可选</em></span>
              <input id="set-proxy" value="${esc(st.proxy_url || '')}" placeholder="http://127.0.0.1:7890 或 socks5://...">
            </label>
          </div>
          <div class="form-row-3">
            <label class="field"><span>失败重试次数</span>
              <input id="set-retries" type="number" min="0" max="10" value="${esc(st.max_retries || '2')}">
            </label>
            <label class="field"><span>请求超时（秒）</span>
              <input id="set-timeout" type="number" min="5" max="3600" value="${esc(st.request_timeout || '300')}">
            </label>
            <label class="field"><span>首字超时（秒）</span>
              <input id="set-header-timeout" type="number" min="5" max="300" value="${esc(st.header_timeout || '60')}">
            </label>
          </div>
          <div class="form-row-3">
            <label class="field"><span>默认最大 Token</span>
              <input id="set-max-tokens" type="number" min="1" max="128000" value="${esc(st.default_max_tokens || '4096')}">
            </label>
            <label class="field"><span>Azure API 版本</span>
              <input id="set-azure-ver" value="${esc(st.azure_api_version || '2024-02-01')}" maxlength="40">
            </label>
            <label class="field"><span>登录有效期（小时）</span>
              <input id="set-ttl" type="number" min="1" max="8760" value="${esc(st.session_ttl_hours || '168')}">
            </label>
          </div>
          <label style="display:flex;align-items:center;gap:9px;font-size:13px;color:var(--ink-2);cursor:pointer;margin-bottom:16px">
            <button type="button" class="switch" id="set-admin-relay" aria-checked="${st.allow_admin_relay === '1'}"></button>
            允许管理员会话直接调用 /v1（便于调试）
          </label>
          <div class="form-error" id="set-err"></div>
          <button class="btn btn-primary" id="save-settings">保存设置</button>
        </div>
      </div>
    </div>

    <div class="${tab === 'tls' ? '' : 'hidden'}" data-spanel="tls">
      <div class="card" style="max-width:780px">
        <div class="card-head">
          <h3>${icon('globe')}域名与自动 HTTPS 证书</h3>
          <span class="badge ${r.cert_status && r.cert_status.issued ? 'ok dot' : (r.cert_status && r.cert_status.enabled ? 'warn' : '')}" id="cert-badge">${r.cert_status && r.cert_status.issued ? '证书已签发' : (r.cert_status && r.cert_status.enabled ? '等待签发' : '未启用')}</span>
        </div>
        <div class="card-pad">
          <label class="field"><span>服务域名</span>
            <input id="set-domain" value="${esc(st.domain || '')}" placeholder="例如 gw.example.com（多个域名用逗号分隔）">
            <em class="hint">请先将域名 A/AAAA 记录解析到本机公网 IP，并放行 80 / 443 端口</em>
          </label>
          <div class="form-row-3">
            <label class="field"><span>通知邮箱 <em class="opt">可选</em></span>
              <input id="set-acme-email" type="email" value="${esc(st.acme_email || '')}" placeholder="admin@example.com">
            </label>
            <label class="field"><span>HTTPS 监听地址</span>
              <input id="set-https-addr" value="${esc(st.https_addr || ':443')}" placeholder=":443">
            </label>
            <label class="field"><span>HTTP-01 验证端口</span>
              <input id="set-http-chal-addr" value="${esc(st.http_challenge_addr || ':80')}" placeholder=":80（填 off 关闭）">
            </label>
          </div>
          <label style="display:flex;align-items:center;gap:9px;font-size:13px;color:var(--ink-2);cursor:pointer;margin-bottom:14px">
            <button type="button" class="switch" id="set-https-enabled" aria-checked="${st.https_enabled === '1'}"></button>
            启用自动 HTTPS（Let's Encrypt 自动申请与续期证书）
          </label>
          <div id="cert-status-box" class="kv" style="margin-bottom:14px"></div>
          <div class="form-error" id="tls-err"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" id="save-tls">保存并应用</button>
            <button class="btn" id="issue-cert">立即申请 / 续期证书</button>
          </div>
        </div>
      </div>
    </div>

    <div class="${tab === 'security' ? '' : 'hidden'}" data-spanel="security">
      <div class="card" style="max-width:560px">
        <div class="card-head"><h3>${icon('shield')}修改管理员密码</h3><span class="aside">其他设备会退出登录</span></div>
        <div class="card-pad">
          <label class="field"><span>当前密码</span>
            <input id="pw-old" type="password" autocomplete="current-password">
          </label>
          <div class="form-row">
            <label class="field"><span>新密码</span>
              <input id="pw-new" type="password" autocomplete="new-password">
            </label>
            <label class="field"><span>确认新密码</span>
              <input id="pw-new2" type="password" autocomplete="new-password">
            </label>
          </div>
          <div class="form-error" id="pw-err"></div>
          <button class="btn btn-primary" id="save-pw">更新密码</button>
        </div>
      </div>
    </div>

    <div class="${tab === 'data' ? '' : 'hidden'}" data-spanel="data">
      <div class="grid grid-even">
        <div class="card">
          <div class="card-head"><h3>${icon('database')}数据与备份</h3></div>
          <div class="card-pad">
            <label class="field"><span>日志保留天数</span>
              <input id="set-retention" type="number" min="0" max="3650" value="${esc(st.log_retention_days || '30')}">
              <em class="hint">0 表示永久保留；过期日志会定期自动清理</em>
            </label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
              <button class="btn btn-sm" id="save-retention">保存保留天数</button>
              <button class="btn btn-sm" id="export-all">${icon('download')}导出全部日志</button>
              <button class="btn btn-sm" id="export-cfg">${icon('download')}导出配置 (JSON)</button>
              <button class="btn btn-sm" id="import-cfg">${icon('plus')}导入配置</button>
              <input type="file" id="import-cfg-file" accept=".json,application/json" class="hidden">
              <button class="btn btn-danger btn-sm" id="wipe-logs">${icon('trash')}清空日志</button>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <h3>${icon('info')}运行信息</h3>
            ${health && health.status === 'ok' ? '<span class="badge ok dot">健康检查正常</span>' : '<span class="badge warn">未知</span>'}
          </div>
          <div class="card-pad">
            <div class="kv">
              <div class="kv-row"><span>版本</span><span class="mono">v${esc(r.version)}</span></div>
              <div class="kv-row"><span>运行时长</span><span>${hours} 小时 ${mins} 分</span></div>
              <div class="kv-row"><span>接口地址</span><span class="mono">${esc(location.origin)}/v1</span></div>
              <div class="kv-row"><span>健康端点</span><span class="mono">${esc(location.origin)}/healthz</span></div>
              <div class="kv-row"><span>数据文件</span><span class="mono">${esc(r.data_dir)}/gateway.db</span></div>
            </div>
            <div class="callout" style="margin-top:14px;margin-bottom:0">${icon('info')}<div>备份只需复制 <code>gateway.db</code> 一个文件，渠道、令牌与日志都在里面。</div></div>
          </div>
        </div>
      </div>
    </div>`;

  $$('[data-stab]').forEach(btn => {
    btn.onclick = () => {
      S.settingsTab = btn.dataset.stab;
      $$('[data-stab]').forEach(b => b.classList.toggle('on', b.dataset.stab === S.settingsTab));
      $$('[data-spanel]').forEach(p => p.classList.toggle('hidden', p.dataset.spanel !== S.settingsTab));
    };
  });

  initPasswordToggles($('#view'));
  const adminSwitch = $('#set-admin-relay');
  adminSwitch.onclick = () => {
    adminSwitch.setAttribute('aria-checked', String(adminSwitch.getAttribute('aria-checked') !== 'true'));
  };

  $('#save-settings').onclick = async () => {
    $('#set-err').textContent = '';
    const btn = $('#save-settings');
    btn.disabled = true;
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: {
          site_name: $('#set-site').value.trim(),
          proxy_url: $('#set-proxy').value.trim(),
          max_retries: $('#set-retries').value,
          request_timeout: $('#set-timeout').value,
          header_timeout: $('#set-header-timeout').value,
          default_max_tokens: $('#set-max-tokens').value,
          azure_api_version: $('#set-azure-ver').value.trim(),
          session_ttl_hours: $('#set-ttl').value,
          log_retention_days: $('#set-retention').value,
          allow_admin_relay: adminSwitch.getAttribute('aria-checked') === 'true' ? '1' : '0',
        },
      });
      S.site = $('#set-site').value.trim() || 'AI Gateway';
      $('#brand-name').textContent = S.site;
      document.title = S.site + ' 控制台';
      toast('设置已保存', 'ok');
    } catch (e) {
      $('#set-err').textContent = e.message;
    }
    btn.disabled = false;
  };

  const httpsSwitch = $('#set-https-enabled');
  httpsSwitch.onclick = () => {
    httpsSwitch.setAttribute('aria-checked', String(httpsSwitch.getAttribute('aria-checked') !== 'true'));
  };

  const renderCertBox = cs => {
    const box = $('#cert-status-box');
    const badge = $('#cert-badge');
    if (!cs) { box.innerHTML = ''; return; }
    if (cs.issued) {
      badge.className = 'badge ok dot';
      badge.textContent = '证书已签发';
    } else if (cs.enabled) {
      badge.className = 'badge warn';
      badge.textContent = '等待签发';
    } else {
      badge.className = 'badge';
      badge.textContent = '未启用';
    }
    const expStr = cs.not_after ? `${new Date(cs.not_after).toLocaleString()}（剩余 ${cs.days_left} 天）` : '尚未签发';
    box.innerHTML = `
      <div class="kv-row"><span>HTTPS 服务</span><span>${cs.https_active ? '<span class="badge ok dot">监听中 ' + esc(cs.https_addr) + '</span>' : '<span class="badge">未启动</span>'}</span></div>
      <div class="kv-row"><span>证书颁发者</span><span>${esc(cs.issuer || '—')}</span></div>
      <div class="kv-row"><span>证书有效期</span><span>${esc(expStr)}</span></div>
      <div class="kv-row"><span>证书目录</span><span class="mono">${esc(cs.cert_dir || '')}</span></div>`;
    $('#tls-err').textContent = cs.last_error || '';
  };
  renderCertBox(r.cert_status);

  const saveTLS = async () => {
    $('#tls-err').textContent = '';
    const res = await api('/api/admin/settings', {
      method: 'PUT',
      body: {
        domain: $('#set-domain').value.trim(),
        acme_email: $('#set-acme-email').value.trim(),
        https_addr: $('#set-https-addr').value.trim() || ':443',
        http_challenge_addr: $('#set-http-chal-addr').value.trim() || ':80',
        https_enabled: httpsSwitch.getAttribute('aria-checked') === 'true' ? '1' : '0',
      },
    });
    if (res.settings && res.settings.domain !== undefined) $('#set-domain').value = res.settings.domain;
    renderCertBox(res.cert_status);
    return res;
  };

  $('#save-tls').onclick = async () => {
    const btn = $('#save-tls');
    btn.disabled = true;
    try { await saveTLS(); toast('域名与 HTTPS 配置已保存', 'ok'); }
    catch (e) { $('#tls-err').textContent = e.message; }
    btn.disabled = false;
  };

  $('#issue-cert').onclick = async () => {
    const btn = $('#issue-cert');
    btn.disabled = true;
    btn.textContent = '正在向 Let\'s Encrypt 申请...';
    $('#tls-err').textContent = '';
    try {
      await saveTLS();
      const res = await api('/api/admin/cert/issue', { method: 'POST' });
      renderCertBox(res.cert_status);
      toast('证书申请成功', 'ok');
    } catch (e) {
      $('#tls-err').textContent = e.message;
      toast('证书申请失败：' + e.message, 'err');
    }
    btn.textContent = '立即申请 / 续期证书';
    btn.disabled = false;
  };

  $('#save-retention').onclick = async () => {
    try {
      await api('/api/admin/settings', { method: 'PUT', body: { log_retention_days: $('#set-retention').value } });
      toast('已保存', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  };

  $('#export-all').onclick = () => { window.location = '/api/admin/logs/export'; };
  $('#export-cfg').onclick = async () => {
    try {
      const [chs, tks] = await Promise.all([api('/api/admin/channels'), api('/api/admin/tokens')]);
      const data = {
        exported_at: new Date().toISOString(),
        version: r.version,
        channels: (chs.items || []).map(({ id, last_used_at, last_error, created_at, updated_at, ...rest }) => rest),
        tokens: (tks.items || []).map(({ id, key, used_quota, last_used_at, created_at, ...rest }) => rest),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ai-gateway-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast(`已导出 ${data.channels.length} 个渠道与 ${data.tokens.length} 个令牌`, 'ok');
    } catch (e) { toast(e.message, 'err'); }
  };
  $('#import-cfg').onclick = () => $('#import-cfg-file').click();
  $('#import-cfg-file').onchange = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const [chsRes, tksRes] = await Promise.all([api('/api/admin/channels'), api('/api/admin/tokens')]);
      const existCh = new Set((chsRes.items || []).map(c => c.name));
      const existTk = new Set((tksRes.items || []).map(t => t.name));
      let chAdd = 0, tkAdd = 0;
      for (const c of (data.channels || [])) {
        if (!c?.name || !c?.base_url || existCh.has(c.name)) continue;
        await api('/api/admin/channels', { method: 'POST', body: c });
        chAdd++;
      }
      for (const t of (data.tokens || [])) {
        if (!t?.name || existTk.has(t.name)) continue;
        await api('/api/admin/tokens', { method: 'POST', body: t });
        tkAdd++;
      }
      toast(`导入完成：新增 ${chAdd} 个渠道、${tkAdd} 个令牌（同名已跳过）`, 'ok');
    } catch (err) {
      toast('导入失败：' + (err.message || 'JSON 格式错误'), 'err');
    }
  };

  $('#wipe-logs').onclick = () => confirmDialog(
    '清空全部日志',
    '将删除所有调用记录，仪表盘统计会一并清零，此操作不可恢复。渠道与令牌不受影响。',
    '确认清空',
    async () => {
      await api('/api/admin/logs', { method: 'DELETE' });
      toast('日志已清空', 'ok');
    }
  );

  $('#save-pw').onclick = async () => {
    const err = $('#pw-err');
    err.textContent = '';
    const oldPw = $('#pw-old').value;
    const n1 = $('#pw-new').value;
    const n2 = $('#pw-new2').value;
    if (!oldPw) return (err.textContent = '请输入当前密码');
    if (n1.length < 8) return (err.textContent = '新密码至少 8 位');
    if (n1 !== n2) return (err.textContent = '两次输入的新密码不一致');
    const btn = $('#save-pw');
    btn.disabled = true;
    try {
      await api('/api/auth/password', { method: 'POST', body: { old_password: oldPw, new_password: n1 } });
      toast('密码已更新', 'ok');
      $('#pw-old').value = $('#pw-new').value = $('#pw-new2').value = '';
    } catch (e) {
      err.textContent = e.message;
    }
    btn.disabled = false;
  };
}
