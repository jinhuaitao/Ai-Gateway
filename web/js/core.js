/* =========================================================
   Core: Icons, State, Formatters, API, Theme, Feedback UI
   ========================================================= */

export const P = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  layers: '<path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 8.3-8.3"/><path d="m16 5 3 3"/><path d="m13 8 2 2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  terminal: '<path d="m4 17 6-5-6-5"/><path d="M12 19h8"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  download: '<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  arrowRight: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  zap: '<path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="m3 3 18 18"/><path d="M10.6 6.2A9.7 9.7 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3 3.7"/><path d="M6.6 6.7A16.7 16.7 0 0 0 2 12s3.5 6 10 6a9.6 9.6 0 0 0 3.9-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  up: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  down: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  play: '<path d="m6 4 14 8-14 8V4Z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4 20-7Z"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  box: '<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"/><path d="m3 7 9 5 9-5"/><path d="M12 22V12"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.5 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.5A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.5Z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  clone: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',
  sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
};

export function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

export const S = {
  user: null,
  site: 'AI Gateway',
  version: '1.0.0',
  page: 'dashboard',
  channels: [],
  tokens: [],
  stats: null,
  logItems: [],
  dashRange: '24h',
  dashMetric: 'requests',
  codeTab: 'curl',
  logs: { page: 1, size: 20, status: '', q: '', token_id: '', channel_id: '', model: '', range: '7d' },
  logModels: [],
  settings: {},
  settingsTab: 'general',
  autoTimer: null,
  play: { tokenId: '', model: '', messages: [], system: '', temperature: 0.7, maxTokens: 1024, stream: true, busy: false, abortCtrl: null, models: [] },
};

export const CH_TYPES = {
  openai: 'OpenAI 兼容',
  azure: 'Azure OpenAI',
  anthropic: 'Anthropic',
  custom: '自定义',
};

export const CH_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#ef4444', '#64748b'];

export const NAV = [
  { group: '概览', items: [{ key: 'dashboard', label: '仪表盘', icon: 'dashboard' }] },
  {
    group: '网关资源',
    items: [
      { key: 'channels', label: '渠道管理', icon: 'layers' },
      { key: 'tokens', label: '调用令牌', icon: 'key' },
      { key: 'logs', label: '调用日志', icon: 'list' },
    ],
  },
  {
    group: '工作台',
    items: [
      { key: 'playground', label: '对话调试台', icon: 'terminal' },
      { key: 'settings', label: '系统设置', icon: 'settings' },
    ],
  },
];

export const PAGE_META = {
  dashboard: ['仪表盘', '实时流量、模型分布与渠道健康状态'],
  channels: ['渠道管理', '上游供应商接入、优先级权重与故障自动切换'],
  tokens: ['调用令牌', '分发给业务方的 API Key、配额限制与速率控制'],
  logs: ['调用日志', '逐次请求明细、首字耗时与异常追踪'],
  playground: ['对话调试台', '真实走通网关链路的在线模型调试工作台'],
  settings: ['系统设置', '路由参数、网络代理、自动 HTTPS 与数据备份'],
};

export const VALID_PAGES = NAV.flatMap(g => g.items.map(it => it.key));

let _go = () => {};
export function registerRouter(fn) { _go = fn; }
export function go(page, push = false) { return _go(page, push); }

export function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export function fmtNum(n) {
  n = Number(n) || 0;
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (Math.abs(n) >= 1e4) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n * 100) / 100);
}

export function fmtTime(ms) {
  if (!ms) return '—';
  const d = new Date(Number(ms));
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function fmtDate(ms) {
  if (!ms) return '—';
  const d = new Date(Number(ms));
  const p = x => String(x).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function ago(ms) {
  if (!ms) return '从未';
  const diff = Date.now() - Number(ms);
  if (diff < 45e3) return '刚刚';
  if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
  if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
  if (diff < 30 * 86400e3) return Math.floor(diff / 86400e3) + ' 天前';
  return fmtDate(ms);
}

export function toLocalInput(ms) {
  if (!ms) return '';
  const d = new Date(Number(ms));
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function rangeFrom(range) {
  const now = Date.now();
  if (range === 'today') return startOfToday();
  if (range === '7d') return now - 7 * 864e5;
  if (range === '30d') return now - 30 * 864e5;
  return 0;
}

export function mdRender(s) {
  const blocks = [];
  let text = String(s || '').replace(/\r\n/g, '\n');
  text = text.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = blocks.length;
    const clean = code.replace(/\n$/, '');
    blocks.push(`<div class="code-block"><div class="code-block-head"><span>${esc(lang || 'text')}</span><button type="button" class="code-block-copy" data-copycode="${idx}">复制</button></div><pre>${esc(clean)}</pre></div>`);
    return `\n@@CODEBLOCK_${idx}@@\n`;
  });

  const inline = str => {
    let out = esc(str);
    out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    return out;
  };

  const lines = text.split('\n');
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const mBlock = line.trim().match(/^@@CODEBLOCK_(\d+)@@$/);
    if (mBlock) { html.push(blocks[Number(mBlock[1])]); i++; continue; }
    if (!line.trim()) { i++; continue; }
    if (/^#{1,3}\s+/.test(line)) {
      const lvl = line.match(/^(#{1,3})/)[1].length;
      html.push(`<h${lvl}>${inline(line.replace(/^#{1,3}\s+/, ''))}</h${lvl}>`);
      i++; continue;
    }
    if (/^>\s?/.test(line)) {
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(inline(lines[i].replace(/^>\s?/, ''))); i++; }
      html.push(`<blockquote>${q.join('<br>')}</blockquote>`);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) { items.push(`<li>${inline(lines[i].replace(/^[-*]\s+/, ''))}</li>`); i++; }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) { items.push(`<li>${inline(lines[i].replace(/^\d+\.\s+/, ''))}</li>`); i++; }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^#{1,3}\s+/.test(lines[i]) && !/^>\s?/.test(lines[i]) && !/^[-*]\s+/.test(lines[i]) && !/^\d+\.\s+/.test(lines[i]) && !/^@@CODEBLOCK_\d+@@$/.test(lines[i].trim())) {
      para.push(inline(lines[i]));
      i++;
    }
    html.push(`<p>${para.join('<br>')}</p>`);
  }
  return `<div class="md-body">${html.join('')}</div>`;
}

export async function api(path, { method = 'GET', body } = {}) {
  const opt = { method, headers: {}, credentials: 'same-origin' };
  if (body !== undefined) {
    opt.headers['Content-Type'] = 'application/json';
    opt.body = JSON.stringify(body);
  }
  const res = await fetch(path, opt);
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
  if (!res.ok) {
    let msg = '';
    if (data && typeof data.error === 'string') msg = data.error;
    else if (data && data.error && data.error.message) msg = data.error.message;
    else msg = `请求失败 (HTTP ${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function currentTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('gw-theme', t); } catch (e) {}
  const btn = $('#theme-btn');
  if (btn) btn.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#09090b' : '#f6f7f9');
}

export function toggleTheme(onAfter) {
  applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  if (onAfter) onAfter();
}

export function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = `${icon(type === 'err' ? 'alert' : type === 'ok' ? 'check' : 'info')}<span>${esc(msg)}</span>`;
  $('#toast-root').appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .2s, transform .2s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 220);
  }, type === 'err' ? 4200 : 2400);
}

export function copy(text, tip = '已复制到剪贴板') {
  const done = () => toast(tip, 'ok');
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请手动选择', 'err'); }
  ta.remove();
}

export function openModal({ title, body, footer = '', wide = false, onMount }) {
  const root = $('#modal-root');
  root.innerHTML = `
    <div class="overlay">
      <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h3>${esc(title)}</h3>
          <button class="icon-btn" data-close aria-label="关闭">${icon('x')}</button>
        </div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>
    </div>`;
  const overlay = root.firstElementChild;
  const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
  $('[data-close]', overlay).onclick = close;
  if (onMount) onMount(overlay, close);
  return { el: overlay, close };
}

export function confirmDialog(title, text, okText, onOk) {
  return openModal({
    title,
    body: `<p style="color:var(--ink-2);font-size:13.2px;line-height:1.75">${text}</p>`,
    footer: `<button class="btn" data-cancel>取消</button><button class="btn btn-danger" data-ok>${esc(okText)}</button>`,
    onMount(el, close) {
      $('[data-cancel]', el).onclick = close;
      $('[data-ok]', el).onclick = async () => {
        const btn = $('[data-ok]', el);
        btn.disabled = true;
        try { await onOk(); close(); } catch (e) { toast(e.message, 'err'); btn.disabled = false; }
      };
    },
  });
}

export function openDrawer({ title, body }) {
  const root = $('#drawer-root');
  root.innerHTML = `
    <div class="drawer-overlay">
      <div class="drawer" role="dialog" aria-modal="true">
        <div class="drawer-head">
          <h3>${esc(title)}</h3>
          <button class="icon-btn" data-close aria-label="关闭">${icon('x')}</button>
        </div>
        <div class="drawer-body">${body}</div>
      </div>
    </div>`;
  const overlay = root.firstElementChild;
  const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
  $('[data-close]', overlay).onclick = close;
  return close;
}

export function initPasswordToggles(root = document) {
  root.querySelectorAll('input[type="password"]').forEach(inp => {
    if (inp.closest('.pw-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'pw-wrap';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pw-toggle';
    btn.setAttribute('aria-label', '显示密码');
    btn.innerHTML = icon('eye');
    btn.onclick = () => {
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.innerHTML = icon(show ? 'eyeOff' : 'eye');
      btn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    };
    wrap.appendChild(btn);
  });
}

export function bindCommon() {
  $$('[data-goto]').forEach(el => {
    el.onclick = e => { e.preventDefault(); go(el.dataset.goto, true); };
  });
  $$('[data-copy]').forEach(el => {
    el.onclick = e => { e.preventDefault(); copy(el.dataset.copy); };
  });
}

export function skeletonView() {
  return `<div class="kpi-grid">
    ${[0, 1, 2, 3].map(() => `<div class="kpi"><div class="skeleton" style="height:12px;width:55%"></div>
      <div class="skeleton" style="height:26px;width:45%;margin-top:10px"></div></div>`).join('')}
  </div>
  <div class="grid grid-main">
    <div class="card"><div class="card-head"><div class="skeleton" style="height:14px;width:120px"></div></div>
      <div style="padding:18px"><div class="skeleton" style="height:200px"></div></div></div>
    <div class="card"><div class="card-head"><div class="skeleton" style="height:14px;width:90px"></div></div>
      <div style="padding:18px"><div class="skeleton" style="height:160px"></div></div></div>
  </div>`;
}

/* ---- 自绘模型选择下拉 ---- */
export const pickCtx = {
  upstreamModels: [],
  menuEl: null,
  state: null,
  muteUntil: 0,
};

const PICK_MAX_H = 264;
const PICK_MIN_W = 210;
const PICK_MAX_ITEMS = 300;

export function closePickMenu() {
  if (pickCtx.menuEl) { pickCtx.menuEl.remove(); pickCtx.menuEl = null; }
  pickCtx.state = null;
}

function pickSetActive(i) {
  if (!pickCtx.menuEl || !pickCtx.state || !pickCtx.state.btns.length) return;
  const n = pickCtx.state.btns.length;
  pickCtx.state.i = ((i % n) + n) % n;
  pickCtx.state.btns.forEach((b, k) => b.classList.toggle('act', k === pickCtx.state.i));
  const btn = pickCtx.state.btns[pickCtx.state.i];
  const top = btn.offsetTop;
  const bottom = top + btn.offsetHeight;
  if (top < pickCtx.menuEl.scrollTop) pickCtx.menuEl.scrollTop = top - 6;
  else if (bottom > pickCtx.menuEl.scrollTop + pickCtx.menuEl.clientHeight) pickCtx.menuEl.scrollTop = bottom - pickCtx.menuEl.clientHeight + 6;
}

function pickChoose(v) {
  const st = pickCtx.state;
  if (!st) return;
  const input = st.input;
  pickCtx.muteUntil = Date.now() + 220;
  closePickMenu();
  input.value = v;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
}

export function openPickMenu(input, models, opts = {}) {
  const silent = !!opts.silent;
  const all = models || [];
  const kw = opts.filter === false ? '' : (input.value || '').trim().toLowerCase();
  const list = all.filter(m => !kw || m.toLowerCase().includes(kw));

  closePickMenu();
  if (!list.length) {
    if (!silent) toast(all.length ? '没有匹配的模型' : '先点「从上游获取模型」拉取列表', 'err');
    return;
  }

  const shown = list.slice(0, PICK_MAX_ITEMS);
  const menu = document.createElement('div');
  menu.className = 'mm-menu';
  menu.innerHTML = shown.map(m =>
    `<button type="button" class="mm-opt${m === input.value ? ' on' : ''}" data-v="${esc(m)}">${esc(m)}</button>`
  ).join('') + (list.length > shown.length
    ? `<div class="mm-more">共 ${list.length} 个，已显示前 ${shown.length} 个，继续输入可筛选</div>`
    : '');
  document.body.appendChild(menu);
  pickCtx.menuEl = menu;

  const rect = input.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight, pad = 8, gap = 4;
  const width = Math.min(Math.max(rect.width, PICK_MIN_W), Math.max(vw - pad * 2, 120));
  const below = vh - rect.bottom - gap - pad;
  const above = rect.top - gap - pad;
  const goDown = below >= Math.min(PICK_MAX_H, 180) || below >= above;
  let maxH = Math.min(PICK_MAX_H, goDown ? below : above);
  maxH = Math.max(Math.min(maxH, vh - pad * 2), 96);

  menu.style.width = width + 'px';
  menu.style.maxHeight = maxH + 'px';
  menu.style.left = Math.min(Math.max(pad, rect.left), Math.max(pad, vw - width - pad)) + 'px';

  const h = menu.offsetHeight;
  let top = goDown ? rect.bottom + gap : rect.top - gap - h;
  top = Math.min(Math.max(pad, top), Math.max(pad, vh - h - pad));
  menu.style.top = top + 'px';

  const btns = Array.from(menu.querySelectorAll('.mm-opt'));
  const cur = shown.findIndex(m => m === input.value);
  pickCtx.state = { input, btns, i: cur >= 0 ? cur : 0 };
  pickSetActive(pickCtx.state.i);

  btns.forEach((btn, idx) => {
    btn.addEventListener('mouseenter', () => {
      if (pickCtx.state && pickCtx.state.btns[idx] === btn) pickSetActive(idx);
    });
    btn.addEventListener('mousedown', e => {
      e.preventDefault();
      pickChoose(btn.dataset.v);
    });
  });

  if (opts.focus) {
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
  }
}

document.addEventListener('keydown', e => {
  if (!pickCtx.menuEl || !pickCtx.state) return;
  const st = pickCtx.state;
  switch (e.key) {
    case 'ArrowDown': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i + 1); break;
    case 'ArrowUp': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i - 1); break;
    case 'Home': e.preventDefault(); e.stopPropagation(); pickSetActive(0); break;
    case 'End': e.preventDefault(); e.stopPropagation(); pickSetActive(st.btns.length - 1); break;
    case 'PageDown': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i + 8); break;
    case 'PageUp': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i - 8); break;
    case 'Enter':
      e.preventDefault(); e.stopPropagation();
      if (st.btns[st.i]) pickChoose(st.btns[st.i].dataset.v);
      break;
    case 'Escape': e.preventDefault(); e.stopPropagation(); closePickMenu(); break;
    case 'Tab': closePickMenu(); break;
  }
}, true);

document.addEventListener('mousedown', e => {
  if (!pickCtx.menuEl) return;
  if (pickCtx.menuEl.contains(e.target)) return;
  if (e.target.closest && (e.target.closest('.mm-pick') || e.target.closest('.mm-to'))) return;
  closePickMenu();
}, true);

window.addEventListener('scroll', e => {
  if (!pickCtx.menuEl) return;
  const t = e.target;
  if (t === pickCtx.menuEl || (t && t.nodeType === 1 && pickCtx.menuEl.contains(t))) return;
  closePickMenu();
}, true);

window.addEventListener('resize', closePickMenu);
