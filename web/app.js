'use strict';

/* =========================================================
   1. 图标
   ========================================================= */
const P = {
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
};

function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

/* =========================================================
   2. 工具
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const S = {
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
  autoTimer: null,
  play: { tokenId: '', model: '', messages: [], system: '', temperature: 0.7, maxTokens: 1024, stream: true, busy: false, abortCtrl: null, models: [] },
};

const CH_TYPES = {
  openai: 'OpenAI 兼容',
  azure: 'Azure OpenAI',
  anthropic: 'Anthropic',
  custom: '自定义',
};

const CH_COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7', '#ef4444', '#64748b'];

function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function fmtNum(n) {
  n = Number(n) || 0;
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (Math.abs(n) >= 1e4) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n * 100) / 100);
}

function fmtTime(ms) {
  if (!ms) return '—';
  const d = new Date(Number(ms));
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function fmtDate(ms) {
  if (!ms) return '—';
  const d = new Date(Number(ms));
  const p = x => String(x).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function ago(ms) {
  if (!ms) return '从未';
  const diff = Date.now() - Number(ms);
  if (diff < 45e3) return '刚刚';
  if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
  if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
  if (diff < 30 * 86400e3) return Math.floor(diff / 86400e3) + ' 天前';
  return fmtDate(ms);
}

function toLocalInput(ms) {
  if (!ms) return '';
  const d = new Date(Number(ms));
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function rangeFrom(range) {
  const now = Date.now();
  if (range === 'today') return startOfToday();
  if (range === '7d') return now - 7 * 864e5;
  if (range === '30d') return now - 30 * 864e5;
  return 0;
}

function mdLite(s) {
  let out = esc(s || '');
  out = out.replace(/```[a-zA-Z0-9]*\n?([\s\S]*?)```/g, (m, code) => `<pre>${code.replace(/\n$/, '')}</pre>`);
  out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  return out;
}

function mdRender(s) {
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
    if (mBlock) {
      html.push(blocks[Number(mBlock[1])]);
      i++;
      continue;
    }
    if (!line.trim()) { i++; continue; }
    if (/^#{1,3}\s+/.test(line)) {
      const lvl = line.match(/^(#{1,3})/)[1].length;
      html.push(`<h${lvl}>${inline(line.replace(/^#{1,3}\s+/, ''))}</h${lvl}>`);
      i++; continue;
    }
    if (/^>\s?/.test(line)) {
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        q.push(inline(lines[i].replace(/^>\s?/, '')));
        i++;
      }
      html.push(`<blockquote>${q.join('<br>')}</blockquote>`);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^[-*]\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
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

/* =========================================================
   3. 接口
   ========================================================= */
async function api(path, { method = 'GET', body } = {}) {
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

/* =========================================================
   4. 主题
   ========================================================= */
function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('gw-theme', t); } catch (e) { }
  const btn = $('#theme-btn');
  if (btn) btn.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#07090e' : '#f5f6f9');
}

function toggleTheme() {
  applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  if (S.page === 'dashboard' && S.stats) renderDashboard(true).catch(() => { });
}

/* =========================================================
   5. 反馈组件
   ========================================================= */
function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = `${icon(type === 'err' ? 'alert' : type === 'ok' ? 'check' : 'info')}<span>${esc(msg)}</span>`;
  $('#toast-root').appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .22s, transform .22s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 240);
  }, type === 'err' ? 4200 : 2400);
}

function copy(text, tip = '已复制到剪贴板') {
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

function openModal({ title, body, footer = '', wide = false, onMount }) {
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

function confirmDialog(title, text, okText, onOk) {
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


function initPasswordToggles(root = document) {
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

function openCommandPalette() {
  const root = $('#cmd-root');
  if (!root || $('#app').classList.contains('hidden')) return;
  if (root.innerHTML) { root.innerHTML = ''; return; }

  const items = [
    ...NAV.flatMap(g => g.items.map(it => ({
      group: '页面导航',
      icon: it.icon,
      title: it.label,
      sub: PAGE_META[it.key]?.[1] || '',
      kw: `${it.label} ${it.key}`,
      run: () => go(it.key, true),
    }))),
    {
      group: '快捷操作',
      icon: 'plus',
      title: '新建上游渠道',
      sub: '添加渠道',
      kw: '新建 添加 渠道 channel',
      run: async () => { await go('channels', true); channelModal(null); },
    },
    {
      group: '快捷操作',
      icon: 'key',
      title: '新建调用令牌',
      sub: '签发 Key',
      kw: '新建 添加 令牌 token key',
      run: async () => { await go('tokens', true); tokenModal(null); },
    },
    {
      group: '快捷操作',
      icon: 'zap',
      title: '测试全部渠道连通性',
      sub: '健康检查',
      kw: '测试 渠道 连通性 test',
      run: async () => { await go('channels', true); testAllChannels(); },
    },
    {
      group: '快捷操作',
      icon: currentTheme() === 'dark' ? 'sun' : 'moon',
      title: currentTheme() === 'dark' ? '切换到浅色模式' : '切换到深色模式',
      sub: '外观主题',
      kw: '主题 深色 浅色 theme dark light',
      run: () => toggleTheme(),
    },
    ...(S.channels || []).map(c => ({
      group: '渠道（查看日志）',
      icon: 'server',
      title: c.name,
      sub: CH_TYPES[c.type] || c.type,
      kw: `${c.name} ${c.type} ${c.base_url}`,
      run: () => { S.logs.channel_id = String(c.id); S.logs.page = 1; go('logs', true); },
    })),
    ...(S.tokens || []).map(t => ({
      group: '令牌（查看日志）',
      icon: 'key',
      title: t.name,
      sub: t.enabled ? '正常' : '已禁用',
      kw: `${t.name} token`,
      run: () => { S.logs.token_id = String(t.id); S.logs.page = 1; go('logs', true); },
    })),
  ];

  root.innerHTML = `
    <div class="cmd-overlay">
      <div class="cmd-box" role="dialog" aria-modal="true" aria-label="快捷命令">
        <div class="cmd-input-row">
          ${icon('search')}
          <input id="cmd-input" placeholder="输入页面名称、操作、渠道或令牌..." autocomplete="off" spellcheck="false">
          <kbd>ESC</kbd>
        </div>
        <div class="cmd-list" id="cmd-list"></div>
      </div>
    </div>`;

  const overlay = root.firstElementChild;
  const input = $('#cmd-input', overlay);
  const listEl = $('#cmd-list', overlay);
  let filtered = items;
  let activeIdx = 0;

  const close = () => {
    root.innerHTML = '';
    document.removeEventListener('keydown', onKey);
  };

  const runIdx = idx => {
    const it = filtered[idx];
    if (!it) return;
    close();
    it.run();
  };

  const renderList = () => {
    const q = input.value.trim().toLowerCase();
    filtered = q
      ? items.filter(it => (it.title + ' ' + it.sub + ' ' + it.kw).toLowerCase().includes(q))
      : items;
    if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);
    if (!filtered.length) {
      listEl.innerHTML = `<div class="cmd-empty">没有匹配的命令或资源</div>`;
      return;
    }
    let lastGroup = '';
    let html = '';
    filtered.forEach((it, i) => {
      if (it.group !== lastGroup) {
        lastGroup = it.group;
        html += `<div class="cmd-group">${esc(it.group)}</div>`;
      }
      html += `<button type="button" class="cmd-item ${i === activeIdx ? 'active' : ''}" data-cidx="${i}">
        ${icon(it.icon)}
        <span class="cmd-title">${esc(it.title)}</span>
        <span class="cmd-sub">${esc(it.sub)}</span>
      </button>`;
    });
    listEl.innerHTML = html;
    $$('.cmd-item', listEl).forEach(btn => {
      btn.onclick = () => runIdx(Number(btn.dataset.cidx));
    });
    const activeEl = $('.cmd-item.active', listEl);
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  };

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length) { activeIdx = (activeIdx + 1) % filtered.length; renderList(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length) { activeIdx = (activeIdx - 1 + filtered.length) % filtered.length; renderList(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runIdx(activeIdx);
    }
  };

  overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
  input.addEventListener('input', () => { activeIdx = 0; renderList(); });
  document.addEventListener('keydown', onKey);
  renderList();
  input.focus();
}

function openDrawer({ title, body }) {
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

/* ---- 模型选择下拉（自绘，避免 datalist 在各浏览器表现不一致） ---- */
let upstreamModels = [];
let pickMenuEl = null;
let pickState = null;   // { input, btns, i }
let pickMuteUntil = 0;  // 选中后短暂忽略 focus/input，避免下拉被自己重新弹开

const PICK_MAX_H = 264;     // 下拉最大高度
const PICK_MIN_W = 210;     // 下拉最小宽度
const PICK_MAX_ITEMS = 300; // 一次最多渲染多少项

function closePickMenu() {
  if (pickMenuEl) {
    pickMenuEl.remove();
    pickMenuEl = null;
  }
  pickState = null;
}

// 高亮某一项，并把它滚进可视区域（键盘上下移动、打开时定位当前值都靠它）
function pickSetActive(i) {
  if (!pickMenuEl || !pickState || !pickState.btns.length) return;
  const n = pickState.btns.length;
  pickState.i = ((i % n) + n) % n;
  pickState.btns.forEach((b, k) => b.classList.toggle('act', k === pickState.i));
  const btn = pickState.btns[pickState.i];
  const top = btn.offsetTop;
  const bottom = top + btn.offsetHeight;
  if (top < pickMenuEl.scrollTop) {
    pickMenuEl.scrollTop = top - 6;
  } else if (bottom > pickMenuEl.scrollTop + pickMenuEl.clientHeight) {
    pickMenuEl.scrollTop = bottom - pickMenuEl.clientHeight + 6;
  }
}

function pickChoose(v) {
  const st = pickState;
  if (!st) return;
  const input = st.input;
  pickMuteUntil = Date.now() + 220;
  closePickMenu();
  input.value = v;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
}

function openPickMenu(input, models, opts = {}) {
  const silent = !!opts.silent;
  const all = models || [];
  // 只有「正在输入」时才按输入框内容过滤；点箭头/聚焦时展示完整列表，
  // 否则已填好模型名再打开下拉就只剩一条，等于选不了别的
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
  pickMenuEl = menu;

  // 定位：优先向下展开，下方空间不足则向上；高度限制在可视区域内，
  // 保证任何一项都能通过滚动/键盘到达（之前直接顶到窗口外，底部选项永远点不到）
  const rect = input.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;
  const gap = 4;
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
  pickState = { input, btns, i: cur >= 0 ? cur : 0 };
  pickSetActive(pickState.i);

  btns.forEach((btn, idx) => {
    btn.addEventListener('mouseenter', () => {
      if (pickState && pickState.btns[idx] === btn) pickSetActive(idx);
    });
    btn.addEventListener('mousedown', e => {
      e.preventDefault(); // 保持输入框焦点，选完可以接着输入
      pickChoose(btn.dataset.v);
    });
  });

  if (opts.focus) {
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
  }
}

// 键盘交互挂在 document 上（捕获阶段）：焦点可能停在右侧箭头上，
// 只绑在 input 上会导致 ↑↓ 变成滚动页面、进而把下拉关掉
document.addEventListener('keydown', e => {
  if (!pickMenuEl || !pickState) return;
  const st = pickState;
  switch (e.key) {
    case 'ArrowDown': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i + 1); break;
    case 'ArrowUp': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i - 1); break;
    case 'Home': e.preventDefault(); e.stopPropagation(); pickSetActive(0); break;
    case 'End': e.preventDefault(); e.stopPropagation(); pickSetActive(st.btns.length - 1); break;
    case 'PageDown': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i + 8); break;
    case 'PageUp': e.preventDefault(); e.stopPropagation(); pickSetActive(st.i - 8); break;
    case 'Enter':
      e.preventDefault();
      e.stopPropagation();
      if (st.btns[st.i]) pickChoose(st.btns[st.i].dataset.v);
      break;
    case 'Escape':
      e.preventDefault();
      e.stopPropagation();
      closePickMenu();
      break;
    case 'Tab':
      closePickMenu();
      break;
  }
}, true);

document.addEventListener('mousedown', e => {
  if (!pickMenuEl) return;
  if (pickMenuEl.contains(e.target)) return;
  if (e.target.closest && (e.target.closest('.mm-pick') || e.target.closest('.mm-to'))) return;
  closePickMenu();
}, true);

// 只有「下拉之外」发生滚动时才收起；下拉自身滚动必须放行，
// 否则鼠标滚轮一滚就触发 scroll 把菜单关掉，表现就是「列表不能上下移动」
window.addEventListener('scroll', e => {
  if (!pickMenuEl) return;
  const t = e.target;
  if (t === pickMenuEl || (t && t.nodeType === 1 && pickMenuEl.contains(t))) return;
  closePickMenu();
}, true);

window.addEventListener('resize', closePickMenu);

/* =========================================================
   6. 图表
   ========================================================= */
function smoothPath(pts) {
  if (!pts.length) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const cx = (x0 + x1) / 2;
    d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

// 让 Y 轴刻度落在整数上（0/5/10/15/20 这种）
function niceMax(v) {
  if (v <= 4) return 4;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * exp;
}

let chartSeq = 0;

function mountAreaChart(el, data, opts = {}) {
  if (!el) return;
  const metric = opts.metric === 'tokens' ? 'tokens' : 'requests';
  const W = 780, H = opts.height || 216, padL = 44, padR = 16, padT = 16, padB = 28;
  const vals = data.map(d => Number(d[metric]) || 0);
  const max = niceMax(Math.max(...vals, 0));
  const n = data.length || 1;
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const X = i => n <= 1 ? padL + innerW / 2 : padL + innerW * i / (n - 1);
  const Y = v => padT + innerH * (1 - v / max);
  const pts = vals.map((v, i) => [X(i), Y(v)]);
  const line = smoothPath(pts);
  const area = `${line} L${X(n - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${X(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;
  const gid = 'ag' + (++chartSeq);
  const strokeCol = metric === 'tokens' ? 'var(--brand-2)' : 'var(--brand)';

  let grid = '', xl = '', errDots = '';
  for (let i = 0; i <= 4; i++) {
    const gy = padT + innerH * i / 4;
    grid += `<line class="chart-grid-line" x1="${padL}" x2="${W - padR}" y1="${gy.toFixed(1)}" y2="${gy.toFixed(1)}"/>`;
    grid += `<text class="chart-axis" x="${padL - 9}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end">${fmtNum(Math.round(max * (1 - i / 4)))}</text>`;
  }
  const step = Math.max(1, Math.ceil(n / 7));
  data.forEach((pt, i) => {
    const lbl = pt.label || (pt.date ? pt.date.slice(5) : '');
    if (i % step === 0 || i === n - 1) {
      xl += `<text class="chart-axis" x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(lbl)}</text>`;
    }
    if (pt.errors > 0) {
      errDots += `<circle cx="${X(i).toFixed(1)}" cy="${(padT + innerH - 3).toFixed(1)}" r="2.6" fill="var(--err)" opacity=".85"/>`;
    }
  });

  el.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${strokeCol}" stop-opacity=".28"/>
          <stop offset="100%" stop-color="${strokeCol}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      <path d="${area}" fill="url(#${gid})"/>
      <path d="${line}" fill="none" stroke="${strokeCol}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${errDots}
      ${xl}
      <line data-cursor x1="0" x2="0" y1="${padT}" y2="${padT + innerH}" stroke="var(--line-strong)" stroke-dasharray="3 3" opacity="0"/>
      <circle data-dot r="4" fill="${strokeCol}" stroke="var(--surface)" stroke-width="2" opacity="0"/>
    </svg>
    <div class="chart-tip"></div>`;

  const svg = el.querySelector('svg');
  const tip = el.querySelector('.chart-tip');
  const cursor = el.querySelector('[data-cursor]');
  const dot = el.querySelector('[data-dot]');

  svg.addEventListener('mousemove', ev => {
    const r = svg.getBoundingClientRect();
    const vx = ((ev.clientX - r.left) / r.width) * W;
    let idx = 0, best = Infinity;
    pts.forEach((p, i) => { const d = Math.abs(p[0] - vx); if (d < best) { best = d; idx = i; } });
    const p = pts[idx], item = data[idx];
    const lbl = item.label || item.date || '';
    cursor.setAttribute('x1', p[0]); cursor.setAttribute('x2', p[0]); cursor.setAttribute('opacity', '1');
    dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]); dot.setAttribute('opacity', '1');
    tip.innerHTML = `<b>${esc(lbl)}</b>
      <div class="row"><span>请求</span><span>${fmtNum(item.requests)}</span></div>
      <div class="row"><span>Token</span><span>${fmtNum(item.tokens)}</span></div>
      ${item.errors ? `<div class="row"><span>失败</span><span style="color:var(--err)">${item.errors}</span></div>` : ''}`;
    const px = p[0] / W * r.width;
    const py = p[1] / H * r.height;
    tip.style.left = Math.min(Math.max(62, svg.offsetLeft + px), r.width - 62) + 'px';
    tip.style.top = (svg.offsetTop + py - 12) + 'px';
    tip.style.opacity = '1';
  });
  svg.addEventListener('mouseleave', () => {
    tip.style.opacity = '0';
    cursor.setAttribute('opacity', '0');
    dot.setAttribute('opacity', '0');
  });
}

function sparkline(values, color = 'var(--brand)') {
  const W = 74, H = 26, max = Math.max(1, ...values), n = values.length;
  if (!n) return '';
  const pts = values.map((v, i) => [n <= 1 ? W / 2 : i * W / (n - 1), H - 2 - (v / max) * (H - 6)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" fill="none" aria-hidden="true">
    <path d="${d} L${W},${H} L0,${H} Z" fill="${color}" opacity=".1"/>
    <path d="${d}" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function donutChart(items, total) {
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0, segs = '';
  items.forEach((it, i) => {
    const frac = total ? it.requests / total : 0;
    const len = frac * C;
    if (len > 0) {
      segs += `<circle cx="66" cy="66" r="${R}" fill="none" stroke="${CH_COLORS[i % CH_COLORS.length]}"
        stroke-width="15" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}"
        stroke-dashoffset="${(-acc).toFixed(2)}"/>`;
    }
    acc += len;
  });
  return `<div class="donut">
    <svg viewBox="0 0 132 132" width="132" height="132">
      <circle cx="66" cy="66" r="${R}" fill="none" stroke="var(--surface-3)" stroke-width="15"/>
      ${segs}
    </svg>
    <div class="donut-center"><b>${fmtNum(total)}</b><span>次调用</span></div>
  </div>`;
}

function trendChip(cur, prev, invert = false) {
  if (!prev && !cur) return `<span class="trend flat">—</span>`;
  if (!prev) return `<span class="trend flat">—</span>`;
  const pct = ((cur - prev) / prev) * 100;
  const up = pct >= 0;
  const good = invert ? !up : up;
  const cls = Math.abs(pct) < 0.05 ? 'flat' : good ? 'up' : 'down';
  return `<span class="trend ${cls}">${icon(up ? 'up' : 'down')}${Math.abs(pct).toFixed(Math.abs(pct) >= 10 ? 0 : 1)}%</span>`;
}

/* =========================================================
   7. 启动 / 认证
   ========================================================= */
async function boot() {
  applyTheme(currentTheme());
  try {
    const st = await api('/api/status');
    S.site = st.site_name || 'AI Gateway';
    S.version = st.version || S.version;
    document.title = S.site + ' 控制台';
    if (!st.initialized) return showAuth('setup');
    if (!st.user) return showAuth('login');
    enterApp(st.user);
  } catch (e) {
    document.body.innerHTML = `<div style="padding:80px 24px;text-align:center">
      <div style="font-size:15px;font-weight:600;margin-bottom:8px">无法连接服务</div>
      <div style="color:var(--muted);font-size:13px">${esc(e.message)}</div></div>`;
  }
}

function showAuth(which) {
  $('#setup').classList.toggle('hidden', which !== 'setup');
  $('#login').classList.toggle('hidden', which !== 'login');
  $('#app').classList.add('hidden');
  initPasswordToggles($('#' + which));
  if (which === 'login') $('#login-brand').textContent = S.site;
  const form = which === 'setup' ? $('#setup-form') : $('#login-form');
  if (form.dataset.bound) return;
  form.dataset.bound = '1';
  form.addEventListener('submit', e => {
    e.preventDefault();
    which === 'setup' ? doSetup(form) : doLogin(form);
  });
}

async function doSetup(form) {
  const fd = new FormData(form);
  const err = $('#setup-error');
  err.textContent = '';
  if (fd.get('password') !== fd.get('password2')) {
    err.textContent = '两次输入的密码不一致';
    return;
  }
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  btn.textContent = '正在创建...';
  try {
    const r = await api('/api/setup', {
      method: 'POST',
      body: {
        username: fd.get('username').trim(),
        password: fd.get('password'),
        site_name: fd.get('site_name').trim(),
      },
    });
    if (fd.get('site_name').trim()) S.site = fd.get('site_name').trim();
    enterApp(r.user);
    toast('管理员账号已创建', 'ok');
  } catch (e) {
    err.textContent = e.message;
    btn.disabled = false;
    btn.textContent = '创建并进入控制台';
  }
}

async function doLogin(form) {
  const fd = new FormData(form);
  const err = $('#login-error');
  err.textContent = '';
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  btn.textContent = '登录中...';
  try {
    const r = await api('/api/auth/login', {
      method: 'POST',
      body: { username: fd.get('username').trim(), password: fd.get('password') },
    });
    enterApp(r.user);
  } catch (e) {
    err.textContent = e.message;
    btn.disabled = false;
    btn.textContent = '登录';
  }
}

/* =========================================================
   8. 外壳与路由
   ========================================================= */
const NAV = [
  { group: '总览', items: [{ key: 'dashboard', label: '仪表盘', icon: 'dashboard' }] },
  {
    group: '资源', items: [
      { key: 'channels', label: '渠道', icon: 'layers' },
      { key: 'tokens', label: '令牌', icon: 'key' },
      { key: 'logs', label: '调用日志', icon: 'list' },
    ]
  },
  {
    group: '工具', items: [
      { key: 'playground', label: '调试台', icon: 'terminal' },
      { key: 'settings', label: '设置', icon: 'settings' },
    ]
  },
];

const PAGE_META = {
  dashboard: ['仪表盘', '今日用量、24 小时流量与渠道健康'],
  channels: ['渠道', '上游供应商接入、优先级与故障切换'],
  tokens: ['令牌', '分发给调用方的密钥、额度与限流'],
  logs: ['调用日志', '每一次请求的明细、耗时与错误'],
  playground: ['调试台', '直接在这里验证模型与令牌是否可用'],
  settings: ['设置', '站点参数、网络代理与安全'],
};

const VALID_PAGES = NAV.flatMap(g => g.items.map(it => it.key));

// 从地址栏 hash 读取当前页面，非法或为空时回落到仪表盘
function pageFromHash() {
  const p = (location.hash || '').replace(/^#\/?/, '').split(/[?/]/)[0];
  return VALID_PAGES.includes(p) ? p : 'dashboard';
}

function enterApp(user) {
  S.user = user;
  $('#setup').classList.add('hidden');
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');

  $('#brand-name').textContent = S.site;
  $('#brand-ver').textContent = 'v' + S.version;
  $('#side-user').textContent = user.username;
  $('#avatar').textContent = (user.username || 'A').slice(0, 1);
  document.title = S.site + ' 控制台';

  $('#nav').innerHTML = NAV.map(g => `
    <div class="nav-label">${g.group}</div>
    ${g.items.map(it => `<div class="nav-item" data-page="${it.key}" title="${it.label}">${icon(it.icon)}<span>${it.label}</span></div>`).join('')}
  `).join('');

  $$('.nav-item').forEach(el => { el.onclick = () => go(el.dataset.page, true); });
  $('#theme-btn').innerHTML = icon(currentTheme() === 'dark' ? 'sun' : 'moon');
  $('#theme-btn').onclick = toggleTheme;
  $('#logout').innerHTML = icon('logout');
  $('#logout').onclick = async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) { }
    location.reload();
  };
  if ($('#cmd-kbd') && !/Mac|iPhone|iPad/i.test(navigator.platform || '')) {
    $('#cmd-kbd').textContent = 'Ctrl K';
  }
  if ($('#cmd-trigger')) $('#cmd-trigger').onclick = openCommandPalette;
  if (!window.__cmdBound) {
    window.__cmdBound = true;
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
      }
    });
  }

  go(pageFromHash());
}

async function go(page, push = false) {
  if (!VALID_PAGES.includes(page)) page = 'dashboard';
  S.page = page;
  // 同步到地址栏：真正切页用 pushState（支持前进/后退），原地刷新/筛选/翻页用 replaceState
  const target = '#/' + page;
  if (location.hash !== target) {
    try {
      if (push) history.pushState({ page }, '', target);
      else history.replaceState({ page }, '', target);
    } catch (e) { location.hash = '/' + page; }
  }
  if (S.autoTimer) { clearInterval(S.autoTimer); S.autoTimer = null; }
  $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  const [title, sub] = PAGE_META[page] || ['', ''];
  $('#page-title').textContent = title;
  $('#page-sub').textContent = sub;
  $('#topbar-actions').innerHTML = '';
  $('#view').innerHTML = skeletonView();
  try {
    if (page === 'dashboard') await renderDashboard();
    else if (page === 'channels') await renderChannels();
    else if (page === 'tokens') await renderTokens();
    else if (page === 'logs') await renderLogs();
    else if (page === 'playground') await renderPlayground();
    else if (page === 'settings') await renderSettings();
  } catch (e) {
    if (e.status === 401) return location.reload();
    $('#view').innerHTML = `<div class="card card-pad" style="color:var(--err)">加载失败：${esc(e.message)}</div>`;
  }
}

// 浏览器前进/后退：仅在已进入控制台时响应，避免影响登录/初始化页
window.addEventListener('popstate', () => {
  if ($('#app').classList.contains('hidden')) return;
  const page = pageFromHash();
  if (page !== S.page) go(page);
});

function skeletonView() {
  return `<div class="kpi-grid">
    ${[0, 1, 2, 3].map(() => `<div class="kpi"><div class="skeleton" style="height:12px;width:60%"></div>
      <div class="skeleton" style="height:24px;width:45%;margin-top:12px"></div></div>`).join('')}
  </div>
  <div class="grid grid-main">
    <div class="card"><div class="card-head"><div class="skeleton" style="height:14px;width:120px"></div></div>
      <div style="padding:18px"><div class="skeleton" style="height:190px"></div></div></div>
    <div class="card"><div class="card-head"><div class="skeleton" style="height:14px;width:90px"></div></div>
      <div style="padding:18px"><div class="skeleton" style="height:150px"></div></div></div>
  </div>`;
}

/* =========================================================
   9. 仪表盘
   ========================================================= */
function quickSnippet(tab, origin) {
  if (tab === 'python') {
    return `from openai import OpenAI

client = OpenAI(
    api_key="sk-你的令牌",
    base_url="${origin}/v1",
)
resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "你好"}],
)
print(resp.choices[0].message.content)`;
  }
  if (tab === 'node') {
    return `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: "sk-你的令牌",
  baseURL: "${origin}/v1",
});
const res = await client.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [{ role: "user", content: "你好" }],
});
console.log(res.choices[0].message.content);`;
  }
  if (tab === 'claude') {
    return `# 环境变量配置（OpenAI 兼容客户端 / Cherry Studio / Cursor 等）
export OPENAI_BASE_URL="${origin}/v1"
export OPENAI_API_KEY="sk-你的令牌"`;
  }
  return `curl ${origin}/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-你的令牌" \
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"你好"}]}'`;
}

function renderBarsCard(title, iconName, items, emptyText, kind = '') {
  const max = Math.max(1, ...(items || []).map(x => Number(x.requests) || 0));
  return `<div class="card">
    <div class="card-head"><h3>${icon(iconName)}${title}</h3><span class="aside">近 7 天</span></div>
    ${items && items.length ? `<div class="bars">
      ${items.slice(0, 6).map((it, i) => `
        <div class="bar-row ${kind ? 'clickable' : ''}" ${kind ? `data-dash-${kind}="${esc(it.name)}" title="点击查看相关日志"` : ''}>
          <div class="bar-label"><span class="bar-rank">${i + 1}</span><span class="name" title="${esc(it.name)}">${esc(it.name)}</span></div>
          <span class="val">${fmtNum(it.requests)} 次 · ${fmtNum(it.tokens)} tok</span>
          <div class="bar-track"><i style="width:${Math.max(4, (it.requests / max) * 100).toFixed(1)}%"></i></div>
        </div>`).join('')}
    </div>` : `<div class="empty-sm">${emptyText}</div>`}
  </div>`;
}

async function renderDashboard(silent = false) {
  const st = await api('/api/admin/stats');
  S.stats = st;
  const t = st.today, y = st.yesterday;
  const rate = t.requests ? ((t.requests - t.errors) / t.requests) * 100 : null;
  const yRate = y.requests ? ((y.requests - y.errors) / y.requests) * 100 : null;

  const actions = $('#topbar-actions');
  if (actions && !silent) {
    actions.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;font-size:12.3px;color:var(--muted)">
        <button class="switch" id="auto-switch" aria-checked="${S.autoTimer ? 'true' : 'false'}" title="每 30 秒自动刷新"></button>
        <span>自动刷新</span>
      </div>
      <button class="btn btn-sm" id="dash-refresh">${icon('refresh')}刷新</button>`;
    $('#dash-refresh').onclick = () => go('dashboard');
    $('#auto-switch').onclick = e => {
      const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
      e.currentTarget.setAttribute('aria-checked', String(on));
      if (S.autoTimer) { clearInterval(S.autoTimer); S.autoTimer = null; }
      if (on) {
        S.autoTimer = setInterval(() => {
          if (S.page !== 'dashboard') return;
          renderDashboard(true).catch(() => { });
        }, 30000);
      }
    };
  }

  const tips = [];
  if (!st.channel_count) {
    tips.push(`<div class="callout warn">${icon('alert')}<div>还没有配置渠道，先去 <a href="#" data-goto="channels">渠道</a> 接入一个上游 API。</div></div>`);
  }
  if (!st.token_count) {
    tips.push(`<div class="callout">${icon('info')}<div>还没有调用令牌，去 <a href="#" data-goto="tokens">令牌</a> 生成一个 <code>sk-</code> 开头的 Key。</div></div>`);
  }

  const hourly = st.hourly || [];
  const daily = st.daily || [];
  const series = S.dashRange === '7d' ? daily : hourly;
  const sparkReq = hourly.slice(-12).map(h => h.requests);
  const sparkTok = hourly.slice(-12).map(h => h.tokens);
  const snippet = quickSnippet(S.codeTab, location.origin);

  $('#view').innerHTML = `
    ${tips.join('')}
    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-top">
          <div class="kpi-label"><span class="kpi-icon">${icon('activity')}</span>今日请求</div>
          ${sparkline(sparkReq)}
        </div>
        <div class="kpi-value">${fmtNum(t.requests)}<small>次</small></div>
        <div class="kpi-foot">
          ${trendChip(t.requests, y.requests)}
          <span class="kpi-note">累计 ${fmtNum(st.total.requests)} 次</span>
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <div class="kpi-label"><span class="kpi-icon cyan">${icon('cpu')}</span>今日 Token</div>
          ${sparkline(sparkTok, 'var(--brand-2)')}
        </div>
        <div class="kpi-value">${fmtNum(t.tokens)}</div>
        <div class="kpi-foot">
          ${trendChip(t.tokens, y.tokens)}
          <span class="kpi-note">累计 ${fmtNum(st.total.tokens)}</span>
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <div class="kpi-label"><span class="kpi-icon ok">${icon('shield')}</span>成功率</div>
        </div>
        <div class="kpi-value">${rate === null ? '—' : rate.toFixed(1)}${rate === null ? '' : '<small>%</small>'}</div>
        <div class="kpi-foot">
          ${rate === null ? '<span class="trend flat">—</span>' : trendChip(rate, yRate)}
          <span class="kpi-note">失败 ${fmtNum(t.errors)} 次</span>
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <div class="kpi-label"><span class="kpi-icon warn">${icon('clock')}</span>平均延迟</div>
        </div>
        <div class="kpi-value">${t.avg_latency || 0}<small>ms</small></div>
        <div class="kpi-foot">
          ${trendChip(t.avg_latency, y.avg_latency, true)}
          <span class="kpi-note">${st.channel_enabled}/${st.channel_count} 渠道启用</span>
        </div>
      </div>
    </div>

    <div class="grid grid-main">
      <div class="card">
        <div class="card-head">
          <h3>${icon('activity')}${S.dashRange === '7d' ? '近 7 天流量趋势' : '近 24 小时流量'}</h3>
          <div class="aside">
            <div class="segmented" id="dash-range">
              <button data-drange="24h" class="${S.dashRange === '24h' ? 'on' : ''}">24小时</button>
              <button data-drange="7d" class="${S.dashRange === '7d' ? 'on' : ''}">7天</button>
            </div>
            <div class="segmented" id="dash-metric">
              <button data-dmetric="requests" class="${S.dashMetric === 'requests' ? 'on' : ''}">请求</button>
              <button data-dmetric="tokens" class="${S.dashMetric === 'tokens' ? 'on' : ''}">Token</button>
            </div>
          </div>
        </div>
        <div class="chart-wrap" id="chart-24h"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>${icon('server')}渠道健康</h3>
          <a href="#" class="aside" data-goto="channels">管理</a>
        </div>
        ${st.health && st.health.length ? `<div class="health-list">
          ${st.health.slice(0, 6).map(h => {
            const errRate = h.requests ? (h.errors / h.requests) * 100 : 0;
            const cls = !h.enabled ? 'off' : (h.last_error || errRate > 50 ? 'err' : '');
            return `<div class="health-item clickable" data-health-ch="${h.id}" title="点击查看该渠道日志">
              <i class="health-dot ${cls}"></i>
              <div class="health-name">${esc(h.name)}<small>${esc(CH_TYPES[h.type] || h.type)} · ${ago(h.last_used_at)}</small></div>
              <div class="health-meta"><b>${fmtNum(h.requests)}</b>${h.errors ? `<span style="color:var(--err)">${h.errors} 失败</span>` : '近 7 天'}</div>
            </div>`;
          }).join('')}
        </div>` : `<div class="empty-sm">还没有渠道</div>`}
      </div>
    </div>

    <div class="grid grid-even mt">
      <div class="card">
        <div class="card-head"><h3>${icon('box')}模型分布</h3><span class="aside">近 7 天</span></div>
        ${st.models && st.models.length ? `
          <div class="donut-wrap">
            ${donutChart(st.models, st.models.reduce((a, b) => a + b.requests, 0))}
            <div class="legend">
              ${st.models.slice(0, 6).map((m, i) => `<div class="legend-item clickable" data-dash-model="${esc(m.name)}" title="点击查看该模型日志">
                <i style="background:${CH_COLORS[i % CH_COLORS.length]}"></i>
                <span class="name" title="${esc(m.name)}">${esc(m.name)}</span>
                <span class="val">${fmtNum(m.requests)}</span>
              </div>`).join('')}
            </div>
          </div>` : `<div class="empty-sm">近 7 天还没有调用</div>`}
      </div>

      <div class="card">
        <div class="card-head">
          <h3>${icon('alert')}最近失败</h3>
          <a href="#" class="aside" data-goto="logs">全部日志</a>
        </div>
        ${st.recent_errors && st.recent_errors.length ? `<div class="err-list">
          ${st.recent_errors.map(l => `<div class="err-item" data-log="${l.id}">
            <div class="err-top">
              <span class="badge err">${l.status || 'ERR'}</span>
              <span class="model">${esc(l.model || '—')}</span>
              <span class="time">${ago(l.created_at)}</span>
            </div>
            <div class="err-msg" title="${esc(l.error)}">${esc(l.error || '无错误信息')}</div>
          </div>`).join('')}
        </div>` : `<div class="empty-sm">近期没有失败请求</div>`}
      </div>
    </div>

    <div class="grid grid-even mt">
      ${renderBarsCard('渠道用量排行', 'layers', st.channels, '近 7 天暂无渠道调用', 'chname')}
      ${renderBarsCard('令牌用量排行', 'key', st.tokens, '近 7 天暂无令牌调用', 'tkname')}
    </div>

    <div class="card mt">
      <div class="card-head">
        <h3>${icon('code')}快速接入</h3>
        <span class="aside">任意 OpenAI SDK 改 base_url 即可</span>
      </div>
      <div class="card-pad">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap">
          <span class="mono" style="background:var(--surface-3);padding:5px 10px;border-radius:7px">${esc(location.origin)}/v1</span>
          <button class="btn btn-sm" data-copy="${esc(location.origin)}/v1">${icon('copy')}复制地址</button>
          <button class="btn btn-sm" data-goto="playground">${icon('terminal')}打开调试台</button>
        </div>
        <div class="code-tabs" id="code-tabs">
          ${[['curl', 'cURL'], ['python', 'Python SDK'], ['node', 'Node.js'], ['claude', '环境变量']].map(([k, v]) =>
            `<button type="button" class="code-tab ${S.codeTab === k ? 'on' : ''}" data-ctab="${k}">${v}</button>`
          ).join('')}
        </div>
        <div class="code" id="quick-code"><button class="code-copy" id="quick-copy" data-copy="${esc(snippet)}">复制</button>${esc(snippet)}</div>
      </div>
    </div>`;

  mountAreaChart($('#chart-24h'), series, { height: 216, metric: S.dashMetric });
  bindCommon();
  $$('[data-drange]').forEach(b => b.onclick = () => {
    S.dashRange = b.dataset.drange;
    renderDashboard(true);
  });
  $$('[data-dmetric]').forEach(b => b.onclick = () => {
    S.dashMetric = b.dataset.dmetric;
    renderDashboard(true);
  });
  $$('[data-ctab]').forEach(b => b.onclick = () => {
    S.codeTab = b.dataset.ctab;
    $$('[data-ctab]').forEach(x => x.classList.toggle('on', x.dataset.ctab === S.codeTab));
    const code = quickSnippet(S.codeTab, location.origin);
    const box = $('#quick-code');
    box.innerHTML = `<button class="code-copy" id="quick-copy" data-copy="${esc(code)}">复制</button>${esc(code)}`;
    $('#quick-copy').onclick = e => { e.preventDefault(); copy(code); };
  });
  $$('[data-log]').forEach(el => {
    el.onclick = () => {
      const item = (S.stats.recent_errors || []).find(x => String(x.id) === el.dataset.log);
      if (item) openLogDrawer(item);
    };
  });
  $$('[data-health-ch]').forEach(el => {
    el.onclick = () => {
      S.logs.channel_id = String(el.dataset.healthCh);
      S.logs.page = 1;
      go('logs', true);
    };
  });
  $$('[data-dash-model]').forEach(el => {
    el.onclick = () => {
      S.logs.model = el.dataset.dashModel;
      S.logs.page = 1;
      go('logs', true);
    };
  });
  $$('[data-dash-chname]').forEach(el => {
    el.onclick = () => {
      const ch = (S.stats.health || []).find(x => x.name === el.dataset.dashChname);
      if (ch) S.logs.channel_id = String(ch.id);
      else S.logs.q = el.dataset.dashChname;
      S.logs.page = 1;
      go('logs', true);
    };
  });
  $$('[data-dash-tkname]').forEach(el => {
    el.onclick = () => {
      S.logs.q = el.dataset.dashTkname;
      S.logs.page = 1;
      go('logs', true);
    };
  });
}

function bindCommon() {
  $$('[data-goto]').forEach(el => {
    el.onclick = e => { e.preventDefault(); go(el.dataset.goto); };
  });
  $$('[data-copy]').forEach(el => {
    el.onclick = e => { e.preventDefault(); e.stopPropagation(); copy(el.dataset.copy); };
  });
}

/* =========================================================
   10. 渠道
   ========================================================= */
function channelBadge(ch) {
  if (!ch.enabled) return '<span class="badge dot">已停用</span>';
  if (ch.last_error) return `<span class="badge err dot" title="${esc(ch.last_error)}">异常</span>`;
  return '<span class="badge ok dot">正常</span>';
}

function keyCount(ch) {
  return String(ch.api_key || '').split(/[\n,;，；]+/).map(s => s.trim()).filter(Boolean).length;
}

// 渠道实际支持的模型 = 模型列表 + 映射左侧的名字
function channelModels(ch) {
  const set = new Set();
  String(ch.models || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean).forEach(m => set.add(m));
  try {
    Object.keys(JSON.parse(ch.model_mapping || '{}') || {}).forEach(k => set.add(k));
  } catch (e) { }
  return Array.from(set);
}

function modelChips(ch) {
  const list = channelModels(ch);
  if (!list.length) return '<span class="badge">全部模型</span>';
  const shown = list.slice(0, 2).map(m => `<span class="badge accent">${esc(m)}</span>`).join(' ');
  const more = list.length > 2 ? ` <span class="badge">+${list.length - 2}</span>` : '';
  return shown + more;
}

async function renderChannels() {
  const { items } = await api('/api/admin/channels');
  S.channels = items || [];
  const healthMap = {};
  ((S.stats && S.stats.health) || []).forEach(h => { healthMap[h.id] = h; });

  $('#topbar-actions').innerHTML = `
    <button class="btn btn-sm" id="route-test">${icon('activity')}路由模拟</button>
    <button class="btn btn-sm" id="test-all">${icon('zap')}全部检测</button>
    <button class="btn btn-primary btn-sm" id="add-channel">${icon('plus')}添加渠道</button>`;
  $('#route-test').onclick = openRouteTestModal;
  $('#test-all').onclick = testAllChannels;
  $('#add-channel').onclick = () => channelModal(null);

  if (!S.channels.length) {
    $('#view').innerHTML = `<div class="card"><div class="empty">
      <div class="icon">${icon('layers')}</div>
      <h4>还没有渠道</h4>
      <p>添加一个上游 API（OpenAI、Azure、Claude 或任意兼容服务），中转站才能真正开始工作。</p>
      <button class="btn btn-primary" id="empty-add">${icon('plus')}添加第一个渠道</button>
    </div></div>`;
    $('#empty-add').onclick = () => channelModal(null);
    return;
  }

  const chOk = S.channels.filter(c => c.enabled && !c.last_error).length;
  const chErr = S.channels.filter(c => c.enabled && c.last_error).length;
  const chOff = S.channels.filter(c => !c.enabled).length;

  $('#view').innerHTML = `
    <div class="stat-strip">
      <div class="stat-mini clickable active" data-ch-stat=""><span>总渠道</span><b>${S.channels.length}</b></div>
      <div class="stat-mini ok clickable" data-ch-stat="on"><span>正常在线</span><b>${chOk}</b></div>
      <div class="stat-mini err clickable" data-ch-stat="err"><span>异常告警</span><b>${chErr}</b></div>
      <div class="stat-mini clickable" data-ch-stat="off"><span>已停用</span><b>${chOff}</b></div>
    </div>
    <div class="card">
      <div class="toolbar">
        <div class="search-wrap">${icon('search')}<input id="ch-q" placeholder="搜索名称、地址或模型"></div>
        <select id="ch-type">
          <option value="">全部类型</option>
          ${Object.entries(CH_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
        </select>
        <select id="ch-status">
          <option value="">全部状态</option>
          <option value="on">已启用</option>
          <option value="off">已停用</option>
          <option value="err">异常</option>
        </select>
        <div class="spacer"></div>
        <span style="font-size:12.3px;color:var(--muted)">优先级高者优先，同级按权重分摊</span>
      </div>
      <div class="bulk-bar hidden" id="ch-bulk">
        <span>已选 <b id="ch-bulk-cnt">0</b> 个渠道</span>
        <button class="btn btn-sm" id="ch-bulk-on">${icon('check')}批量启用</button>
        <button class="btn btn-sm" id="ch-bulk-off">${icon('x')}批量停用</button>
        <button class="btn btn-danger btn-sm" id="ch-bulk-del">${icon('trash')}批量删除</button>
        <div class="spacer"></div>
        <button class="btn btn-ghost btn-sm" id="ch-bulk-clear">取消选择</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr>
            <th style="width:36px"><input type="checkbox" class="chk" id="ch-all" title="全选"></th>
            <th style="width:44px">启用</th><th>渠道</th><th>接口地址</th><th>模型</th>
            <th>优先级 / 权重</th><th>近 7 天</th><th>状态</th><th class="th-right">操作</th>
          </tr></thead>
          <tbody id="ch-body">${channelsRows(S.channels, healthMap)}</tbody>
        </table>
      </div>
    </div>`;

  const selected = new Set();
  const syncBulk = () => {
    const chks = $$('.ch-chk');
    const checked = chks.filter(c => c.checked).length;
    $('#ch-all').checked = chks.length > 0 && checked === chks.length;
    $('#ch-all').indeterminate = checked > 0 && checked < chks.length;
    $('#ch-bulk-cnt').textContent = String(selected.size);
    $('#ch-bulk').classList.toggle('hidden', selected.size === 0);
  };
  const bindBulkChecks = () => {
    $$('.ch-chk').forEach(c => {
      c.checked = selected.has(c.dataset.chid);
      c.onchange = () => {
        if (c.checked) selected.add(c.dataset.chid);
        else selected.delete(c.dataset.chid);
        syncBulk();
      };
    });
    syncBulk();
  };
  $('#ch-all').onchange = e => {
    const on = e.target.checked;
    $$('.ch-chk').forEach(c => {
      c.checked = on;
      if (on) selected.add(c.dataset.chid);
      else selected.delete(c.dataset.chid);
    });
    syncBulk();
  };
  $('#ch-bulk-clear').onclick = () => { selected.clear(); bindBulkChecks(); };
  const bulkToggle = async enabled => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    await Promise.all(ids.map(id => api(`/api/admin/channels/${id}/toggle`, { method: 'POST', body: { enabled } })));
    toast(enabled ? `已启用 ${ids.length} 个渠道` : `已停用 ${ids.length} 个渠道`, 'ok');
    go('channels');
  };
  $('#ch-bulk-on').onclick = () => bulkToggle(true).catch(e => toast(e.message, 'err'));
  $('#ch-bulk-off').onclick = () => bulkToggle(false).catch(e => toast(e.message, 'err'));
  $('#ch-bulk-del').onclick = () => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    confirmDialog('批量删除渠道', `确定删除选中的 <b>${ids.length}</b> 个渠道？此操作不可撤销。`, '确认删除', async () => {
      await Promise.all(ids.map(id => api(`/api/admin/channels/${id}`, { method: 'DELETE' })));
      toast(`已删除 ${ids.length} 个渠道`, 'ok');
      go('channels');
    });
  };

  bindChannelRows();
  bindBulkChecks();
  const filter = () => {
    const q = $('#ch-q').value.trim().toLowerCase();
    const type = $('#ch-type').value;
    const status = $('#ch-status').value;
    $$('[data-ch-stat]').forEach(el => el.classList.toggle('active', el.dataset.chStat === status));
    const list = S.channels.filter(ch => {
      if (type && ch.type !== type) return false;
      if (status === 'on' && (!ch.enabled || ch.last_error)) return false;
      if (status === 'off' && ch.enabled) return false;
      if (status === 'err' && (!ch.enabled || !ch.last_error)) return false;
      if (q && !(`${ch.name} ${ch.base_url} ${ch.models}`.toLowerCase().includes(q))) return false;
      return true;
    });
    $('#ch-body').innerHTML = channelsRows(list, healthMap);
    bindChannelRows();
    bindBulkChecks();
  };
  $('#ch-q').oninput = filter;
  $('#ch-type').onchange = filter;
  $('#ch-status').onchange = filter;
  $$('[data-ch-stat]').forEach(el => {
    el.onclick = () => {
      const next = el.dataset.chStat;
      $('#ch-status').value = $('#ch-status').value === next && next !== '' ? '' : next;
      filter();
    };
  });
}

function channelsRows(list, healthMap) {
  if (!list.length) return `<tr><td colspan="9"><div class="empty-sm">没有匹配的渠道</div></td></tr>`;
  return list.map(ch => {
    const h = healthMap[ch.id] || { requests: 0, errors: 0 };
    return `<tr>
      <td><input type="checkbox" class="chk ch-chk" data-chid="${ch.id}" aria-label="选择 ${esc(ch.name)}"></td>
      <td><button class="switch" data-toggle="${ch.id}" aria-checked="${ch.enabled}" title="${ch.enabled ? '点击停用' : '点击启用'}"></button></td>
      <td>
        <div class="cell-title">${esc(ch.name)}</div>
        <div class="cell-sub" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span class="type-tag ${esc(ch.type)}">${esc(CH_TYPES[ch.type] || ch.type)}</span><span>${ago(ch.last_used_at)}${keyCount(ch) > 1 ? ` · ${keyCount(ch)} 个 Key` : ''}</span></div>
      </td>
      <td class="mono" style="max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(ch.base_url)}">${esc(ch.base_url)}</td>
      <td>${modelChips(ch)}</td>
      <td class="num">${ch.priority} <span class="muted">/</span> ${ch.weight}</td>
      <td class="num">${fmtNum(h.requests)}${h.errors ? ` <span style="color:var(--err)">· ${h.errors} 失败</span>` : ''}</td>
      <td>${channelBadge(ch)}</td>
      <td>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" data-test="${ch.id}" title="检测连通性">${icon('zap')}</button>
          <button class="btn btn-ghost btn-sm" data-clone="${ch.id}" title="克隆渠道">${icon('clone')}</button>
          <button class="btn btn-ghost btn-sm" data-edit="${ch.id}" title="编辑">${icon('edit')}</button>
          <button class="btn btn-ghost btn-sm" data-del="${ch.id}" title="删除">${icon('trash')}</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function bindChannelRows() {
  $$('[data-toggle]').forEach(b => {
    b.onclick = async () => {
      const ch = S.channels.find(x => String(x.id) === b.dataset.toggle);
      const next = b.getAttribute('aria-checked') !== 'true';
      b.disabled = true;
      try {
        await api(`/api/admin/channels/${ch.id}/toggle`, { method: 'POST', body: { enabled: next } });
        ch.enabled = next;
        toast(next ? '渠道已启用' : '渠道已停用', 'ok');
        go('channels');
      } catch (e) {
        toast(e.message, 'err');
        b.disabled = false;
      }
    };
  });
  $$('[data-edit]').forEach(b => b.onclick = () => {
    channelModal(S.channels.find(x => String(x.id) === b.dataset.edit));
  });
  $$('[data-clone]').forEach(b => b.onclick = () => {
    const srcCh = S.channels.find(x => String(x.id) === b.dataset.clone);
    if (!srcCh) return;
    channelModal({ ...srcCh, id: 0, name: srcCh.name + ' - 副本' }, true);
  });
  $$('[data-del]').forEach(b => b.onclick = () => {
    const ch = S.channels.find(x => String(x.id) === b.dataset.del);
    confirmDialog('删除渠道', `确定删除 <b>${esc(ch.name)}</b>？删除后指向该渠道的请求会自动切到其他渠道。`, '删除', async () => {
      await api(`/api/admin/channels/${ch.id}`, { method: 'DELETE' });
      toast('渠道已删除', 'ok');
      go('channels');
    });
  });
  $$('[data-test]').forEach(b => b.onclick = async () => {
    const old = b.innerHTML;
    b.disabled = true;
    b.innerHTML = icon('refresh');
    try {
      const r = await api(`/api/admin/channels/${b.dataset.test}/test`, { method: 'POST' });
      if (r.ok) toast(`连接正常 · ${r.latency_ms}ms${r.message ? ' · ' + r.message : ''}`, 'ok');
      else toast(`连接失败：${r.message}`, 'err');
      go('channels');
    } catch (e) {
      toast(e.message, 'err');
      b.disabled = false;
      b.innerHTML = old;
    }
  });
}

async function testAllChannels() {
  const btn = $('#test-all');
  btn.disabled = true;
  btn.innerHTML = `${icon('refresh')}检测中...`;
  try {
    const r = await api('/api/admin/channels/test-all', { method: 'POST' });
    toast(`检测完成：${r.ok_count}/${r.total} 个渠道正常`, r.ok_count === r.total ? 'ok' : 'err');
    go('channels');
  } catch (e) {
    toast(e.message, 'err');
    btn.disabled = false;
    btn.innerHTML = `${icon('zap')}全部检测`;
  }
}


function openRouteTestModal() {
  const modelSet = new Set();
  (S.channels || []).forEach(c => channelModels(c).forEach(m => { if (!m.includes('*')) modelSet.add(m); }));
  const suggestions = Array.from(modelSet).slice(0, 12);
  openModal({
    title: '模型路由模拟',
    wide: true,
    body: `
      <div class="form-row">
        <label class="field"><span>请求模型名 *</span>
          <input id="rt-model" placeholder="例如：gpt-4o、claude-3-5-sonnet-20241022" value="${esc(suggestions[0] || 'gpt-4o')}">
        </label>
        <label class="field"><span>接口路径</span>
          <select id="rt-path">
            <option value="/v1/chat/completions">/v1/chat/completions</option>
            <option value="/v1/completions">/v1/completions</option>
            <option value="/v1/embeddings">/v1/embeddings</option>
          </select>
        </label>
      </div>
      ${suggestions.length ? `<div class="preset-chips" style="margin:-4px 0 12px">${suggestions.map(m => `<button type="button" class="preset-chip" data-rt-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>` : ''}
      <div id="rt-result"><div class="empty-sm">点击「模拟路由」查看当前匹配的候选渠道顺序与映射结果</div></div>`,
    footer: `<button class="btn" data-close-rt>关闭</button><button class="btn btn-primary" id="rt-run">${icon('play')}模拟路由</button>`,
    onMount(el, close) {
      $('[data-close-rt]', el).onclick = close;
      const run = async () => {
        const model = $('#rt-model', el).value.trim();
        const path = $('#rt-path', el).value;
        if (!model) return toast('请填写模型名', 'err');
        const btn = $('#rt-run', el);
        btn.disabled = true;
        try {
          const r = await api('/api/admin/route-test', { method: 'POST', body: { model, path } });
          const items = r.items || [];
          if (!items.length) {
            $('#rt-result', el).innerHTML = `<div class="probe-res err">${icon('alert')}<span>没有启用且支持 <code>${esc(model)}</code> 的渠道</span></div>`;
          } else {
            $('#rt-result', el).innerHTML = `
              <div class="callout" style="margin-bottom:10px">${icon('info')}<div>共命中 <b>${items.length}</b> 个候选渠道（按优先级降序 + 同级权重随机顺序排列）：</div></div>
              <div class="table-wrap"><table class="table">
                <thead><tr><th>顺序</th><th>渠道</th><th>优先级 / 权重</th><th>上游映射模型</th><th>Key 数</th><th>状态</th></tr></thead>
                <tbody>${items.map((it, idx) => `<tr>
                  <td class="num"><span class="bar-rank">${idx + 1}</span></td>
                  <td><b>${esc(it.name)}</b> <span class="type-tag ${esc(it.type)}">${esc(CH_TYPES[it.type] || it.type)}</span></td>
                  <td class="num">${it.priority} / ${it.weight}</td>
                  <td class="mono">${esc(it.mapped_model)}${it.mapped_model !== model ? ' <span class="badge accent">已映射</span>' : ''}</td>
                  <td class="num">${it.key_count || 1}</td>
                  <td>${it.last_error ? `<span class="badge err" title="${esc(it.last_error)}">异常</span>` : '<span class="badge ok">正常</span>'}</td>
                </tr>`).join('')}</tbody>
              </table></div>`;
          }
        } catch (e) {
          toast(e.message, 'err');
        } finally {
          btn.disabled = false;
        }
      };
      $('#rt-run', el).onclick = run;
      $('#rt-model', el).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
      $$('[data-rt-m]', el).forEach(b => {
        b.onclick = () => { $('#rt-model', el).value = b.dataset.rtM; run(); };
      });
    },
  });
}

function channelModal(ch, forceNew = false) {
  const isNew = !ch || forceNew;
  ch = ch || { name: '', type: 'openai', base_url: '', api_key: '', api_version: '', models: '', model_mapping: '', extra_headers: '', weight: 1, priority: 0, timeout: 0, enabled: true };

  const CH_PRESETS = [
    { label: 'OpenAI', name: 'OpenAI 官方', type: 'openai', url: 'https://api.openai.com/v1' },
    { label: 'Anthropic', name: 'Anthropic Claude', type: 'anthropic', url: 'https://api.anthropic.com' },
    { label: 'DeepSeek', name: 'DeepSeek', type: 'openai', url: 'https://api.deepseek.com/v1' },
    { label: 'OpenRouter', name: 'OpenRouter', type: 'openai', url: 'https://openrouter.ai/api/v1' },
    { label: 'Ollama 本地', name: 'Ollama 本地', type: 'openai', url: 'http://127.0.0.1:11434/v1' },
  ];

  const body = `
    <div class="field" style="margin-bottom:12px">
      <span>服务商快速填充 <em class="opt">可选</em></span>
      <div class="preset-chips">
        ${CH_PRESETS.map((p, i) => `<button type="button" class="preset-chip" data-ch-preset="${i}">${esc(p.label)}</button>`).join('')}
      </div>
    </div>
    <div class="form-row">
      <label class="field"><span>渠道名称 *</span>
        <input name="name" value="${esc(ch.name)}" placeholder="例如：OpenAI 官方">
      </label>
      <label class="field"><span>渠道类型</span>
        <select name="type">
          ${Object.entries(CH_TYPES).map(([k, v]) => `<option value="${k}" ${ch.type === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
      </label>
    </div>
    <label class="field"><span>接口地址 *</span>
      <input name="base_url" value="${esc(ch.base_url)}" placeholder="https://api.openai.com 或 https://api.openai.com/v1">
    </label>
    <label class="field"><span>API Key</span>
      <textarea name="api_key" rows="2" placeholder="sk-xxxx（多个 Key 每行一个）" spellcheck="false">${esc(ch.api_key)}</textarea>
      <em class="hint">可填多个 Key（换行或逗号分隔）：请求按顺序轮换分摊，某个 Key 返回 401/403/429 时自动换下一个。</em>
    </label>
    <div class="form-row-3">
      <label class="field"><span>优先级</span><input name="priority" type="number" value="${ch.priority}"></label>
      <label class="field"><span>权重</span><input name="weight" type="number" min="1" value="${ch.weight}"></label>
      <label class="field"><span>超时（秒）</span><input name="timeout" type="number" min="0" value="${ch.timeout}"></label>
    </div>

    <div class="field">
      <span>模型映射 <em class="opt">可选</em></span>
      <div class="mm-rows" id="mm-rows"></div>
      <div class="mm-tools">
        <button type="button" class="btn btn-sm" id="mm-add">${icon('plus')}添加一条映射</button>
        <button type="button" class="btn btn-sm" id="mm-fetch">${icon('download')}从上游获取模型</button>
        <span class="mm-fetch-state" id="mm-fetch-state"></span>
      </div>
      <em class="hint">左边填客户端请求的模型名，右边填上游实际部署的模型名（可从上游列表里选）。不填映射时，该渠道接受全部模型。</em>
      <em class="hint" id="mm-derived" style="color:var(--brand-ink)"></em>
    </div>

    <label class="field azure-field" style="display:none"><span>Azure API 版本</span>
      <input name="api_version" value="${esc(ch.api_version)}" placeholder="2024-02-01">
      <em class="hint">留空则使用 2024-02-01</em>
    </label>

    <details class="adv">
      <summary>高级设置<span class="adv-state" id="adv-state"></span></summary>
      <div class="adv-body">
        <label class="field"><span>支持的模型</span>
          <input name="models" value="${esc(ch.models)}" placeholder="gpt-4o,gpt-4o-mini 或 gpt-*">
          <em class="hint">映射左侧的名字会自动算作支持。留空时：配了映射就只接受映射里的名字，没配映射则接受全部模型。需要 <code>gpt-*</code> 通配时才用得上这里。</em>
        </label>
        <div class="field" style="margin-bottom:2px">
          <span>额外请求头 <em class="opt">可选</em></span>
          <div class="eh-rows" id="eh-rows"></div>
          <button type="button" class="btn btn-sm" id="eh-add">${icon('plus')}添加请求头</button>
          <textarea name="extra_headers" class="hidden">${esc(ch.extra_headers)}</textarea>
        </div>
      </div>
    </details>
    <label style="display:flex;align-items:center;gap:9px;font-size:13px;color:var(--ink-2);cursor:pointer">
      <button type="button" class="switch" id="ch-enabled" aria-checked="${ch.enabled}"></button>
      启用该渠道
    </label>
    <div id="ch-probe-res"></div>
    <div class="form-error" data-err style="margin-top:12px"></div>
    <div class="callout">${icon('info')}<div>模型名与请求头等不常用的配置都在「高级设置」里；Anthropic 渠道会自动把 <code>/v1/chat/completions</code> 转成 Messages 协议。</div></div>`;

  openModal({
    title: isNew ? '添加渠道' : '编辑渠道',
    body,
    wide: true,
    footer: `<button class="btn" type="button" id="ch-probe" style="margin-right:auto">${icon('zap')}测试连接</button><button class="btn" data-cancel>取消</button><button class="btn btn-primary" data-save>${isNew ? '创建' : '保存'}</button>`,
    onMount(el, close) {
      let enabled = ch.enabled;
      const sw = $('#ch-enabled', el);
      sw.onclick = () => {
        enabled = !enabled;
        sw.setAttribute('aria-checked', String(enabled));
      };

      // 只有 Azure 类型才需要 API 版本
      const typeSel = el.querySelector('[name=type]');
      const azureField = el.querySelector('.azure-field');
      const syncType = () => { azureField.style.display = typeSel.value === 'azure' ? '' : 'none'; };
      typeSel.addEventListener('change', syncType);
      syncType();

      // ---- 服务商预设快速填充 ----
      $$('[data-ch-preset]', el).forEach(btn => {
        btn.onclick = () => {
          const p = CH_PRESETS[Number(btn.dataset.chPreset)];
          if (!p) return;
          typeSel.value = p.type;
          syncType();
          el.querySelector('[name=base_url]').value = p.url;
          const nameInp = el.querySelector('[name=name]');
          if (!nameInp.value.trim()) nameInp.value = p.name;
          toast(`已填充 ${p.label} 默认配置`, 'ok');
        };
      });

      // ---- 额外请求头键值对编辑器 ----
      const ehBox = $('#eh-rows', el);
      const ehRaw = el.querySelector('[name=extra_headers]');
      const syncEH = () => {
        const obj = {};
        Array.from(ehBox.children).forEach(row => {
          const k = row.querySelector('.eh-k').value.trim();
          const v = row.querySelector('.eh-v').value;
          if (k) obj[k] = v;
        });
        ehRaw.value = Object.keys(obj).length ? JSON.stringify(obj) : '';
      };
      const addEHRow = (k = '', v = '') => {
        const row = document.createElement('div');
        row.className = 'eh-row';
        row.innerHTML = `
          <input class="eh-k" placeholder="Header 名称，如 X-Custom" value="${esc(k)}" spellcheck="false">
          <input class="eh-v" placeholder="Header 值" value="${esc(v)}" spellcheck="false">
          <button type="button" class="icon-btn eh-del" title="删除请求头">${icon('x')}</button>`;
        row.querySelector('.eh-del').onclick = () => {
          row.remove();
          if (!ehBox.children.length) addEHRow();
          syncEH();
        };
        row.querySelectorAll('input').forEach(inp => inp.addEventListener('input', syncEH));
        ehBox.appendChild(row);
        return row;
      };
      let ehPreset = [];
      try {
        ehPreset = Object.entries(JSON.parse(ch.extra_headers || '{}') || {});
      } catch (e) { ehPreset = []; }
      if (ehPreset.length) ehPreset.forEach(([k, v]) => addEHRow(k, String(v)));
      else addEHRow();
      $('#eh-add', el).onclick = () => {
        const row = addEHRow();
        row.querySelector('.eh-k').focus();
      };

      // ---- 模态框内测试连接 ----
      $('#ch-probe', el).onclick = async () => {
        const g = n => el.querySelector(`[name=${n}]`);
        syncEH();
        const btn = $('#ch-probe', el);
        const resBox = $('#ch-probe-res', el);
        const baseURL = g('base_url').value.trim();
        if (!baseURL) return toast('请先填写接口地址', 'err');
        const old = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `${icon('refresh')}测试中...`;
        resBox.innerHTML = '';
        try {
          const r = await api('/api/admin/channels/probe', {
            method: 'POST',
            body: {
              type: g('type').value,
              base_url: baseURL,
              api_key: g('api_key').value.trim(),
              api_version: g('api_version').value.trim(),
              models: g('models').value.trim(),
              extra_headers: g('extra_headers').value.trim(),
            },
          });
          resBox.innerHTML = r.ok
            ? `<div class="probe-res ok">${icon('check')}<span>连接正常 · ${r.latency_ms}ms · ${esc(r.message)}</span></div>`
            : `<div class="probe-res err">${icon('alert')}<span>连接失败 (${r.latency_ms}ms)：${esc(r.message)}</span></div>`;
        } catch (e) {
          resBox.innerHTML = `<div class="probe-res err">${icon('alert')}<span>${esc(e.message)}</span></div>`;
        } finally {
          btn.disabled = false;
          btn.innerHTML = old;
        }
      };

      // 高级设置里已有配置时自动展开，避免把旧配置藏起来
      const adv = el.querySelector('details.adv');
      const advState = $('#adv-state', el);
      const advFilled = !!el.querySelector('[name=models]').value.trim() || !!el.querySelector('[name=extra_headers]').value.trim();
      if (advFilled) {
        adv.open = true;
        advState.textContent = '已配置';
      }

      // ---- 模型映射：一行一对输入框 ----
      const mmBox = $('#mm-rows', el);
      const addMMRow = (from = '', to = '') => {
        const row = document.createElement('div');
        row.className = 'mm-row';
        row.innerHTML = `
          <input class="mm-from" placeholder="对外模型名，如 gpt-4o" value="${esc(from)}" spellcheck="false">
          <span class="mm-arrow">${icon('arrowRight')}</span>
          <span class="mm-cell">
            <input class="mm-to" placeholder="上游模型名，如 gpt-4o-2024-08-06" value="${esc(to)}" spellcheck="false" autocomplete="off">
            <button type="button" class="mm-pick" title="从上游模型列表选择">${icon('chevronDown')}</button>
          </span>
          <button type="button" class="icon-btn mm-del" title="删除这条映射">${icon('x')}</button>`;

        const toInput = row.querySelector('.mm-to');
        const pickBtn = row.querySelector('.mm-pick');
        pickBtn.onclick = async e => {
          e.preventDefault();
          if (!upstreamModels.length) await doFetch(true);
          openPickMenu(toInput, upstreamModels, { focus: true, filter: false });
        };
        row.querySelector('.mm-del').onclick = () => {
          row.remove();
          if (!mmBox.children.length) addMMRow();
          if (typeof updateDerived === 'function') updateDerived();
        };
        toInput.addEventListener('focus', () => {
          if (pickMuteUntil > Date.now()) return;
          if (pickMenuEl && pickState && pickState.input === toInput) return;
          if (upstreamModels.length) openPickMenu(toInput, upstreamModels, { silent: true, filter: false });
        });
        toInput.addEventListener('click', () => {
          if (!pickMenuEl && upstreamModels.length) openPickMenu(toInput, upstreamModels, { silent: true, filter: false });
        });
        toInput.addEventListener('input', () => {
          if (pickMuteUntil > Date.now()) return;
          if (upstreamModels.length) openPickMenu(toInput, upstreamModels, { silent: true });
        });

        // 在最后一行的输入框里回车 = 新增一行（下拉展开时回车用于选中模型）
        row.querySelectorAll('input').forEach(inp => {
          inp.addEventListener('keydown', e => {
            if (e.key !== 'Enter' || pickMenuEl) return;
            e.preventDefault();
            if (row === mmBox.lastElementChild) addMMRow();
          });
        });
        mmBox.appendChild(row);
        return row;
      };

      let preset = [];
      try {
        preset = Object.entries(JSON.parse(ch.model_mapping || '{}') || {});
      } catch (e) { preset = []; }
      if (preset.length) preset.forEach(([k, v]) => addMMRow(k, String(v)));
      else addMMRow();

      const derivedEl = $('#mm-derived', el);
      const updateDerived = () => {
        const names = Array.from(mmBox.children)
          .map(r => r.querySelector('.mm-from').value.trim())
          .filter(Boolean);
        derivedEl.textContent = names.length
          ? `✓ 这些名字会自动算作本渠道支持的模型：${names.join('、')}`
          : '';
      };
      mmBox.addEventListener('input', updateDerived);
      updateDerived();

      $('#mm-add', el).onclick = () => {
        const row = addMMRow();
        row.querySelector('.mm-from').focus();
        updateDerived();
      };

      // ---- 从上游拉取模型清单，填进 datalist 供下拉选择 ----
      const fetchBtn = $('#mm-fetch', el);
      const fetchState = $('#mm-fetch-state', el);
      const applyModels = (list) => {
        upstreamModels = list;
        el.querySelectorAll('.mm-to').forEach(inp => {
          inp.placeholder = list.length ? '点右侧箭头选择上游模型' : '上游模型名，如 gpt-4o-2024-08-06';
        });
      };
      const doFetch = async (silent = false) => {
        const g = n => el.querySelector(`[name=${n}]`);
        const baseURL = g('base_url').value.trim();
        const key = g('api_key').value.trim();
        if (!baseURL || !key) {
          if (!silent) toast(baseURL ? '先填写 API Key' : '先填写接口地址', 'err');
          return;
        }
        const old = fetchBtn.innerHTML;
        fetchBtn.disabled = true;
        fetchBtn.innerHTML = `${icon('refresh')}获取中...`;
        if (!silent) fetchState.textContent = '';
        try {
          const r = await api('/api/admin/channel-models', {
            method: 'POST',
            body: {
              type: g('type').value,
              base_url: baseURL,
              api_key: key,
              api_version: g('api_version').value.trim(),
            },
          });
          const list = r.items || [];
          applyModels(list);
          fetchState.textContent = list.length
            ? `已获取 ${list.length} 个模型，点右侧箭头选择`
            : '上游没有返回模型列表，可手动填写';
          if (!silent) toast(`已获取 ${list.length} 个模型`, list.length ? 'ok' : 'err');
        } catch (e) {
          fetchState.textContent = '获取失败：' + e.message;
          if (!silent) toast(e.message, 'err');
        } finally {
          fetchBtn.disabled = false;
          fetchBtn.innerHTML = old;
        }
      };
      fetchBtn.onclick = () => doFetch(false);
      // 编辑已有渠道时自动拉一次，省得每次点
      if (ch.base_url && ch.api_key) setTimeout(() => doFetch(true), 250);

      const collectMM = () => {
        const out = {};
        let bad = '', badRow = null;
        Array.from(mmBox.children).forEach((row, i) => {
          const from = row.querySelector('.mm-from').value.trim();
          const to = row.querySelector('.mm-to').value.trim();
          if (!from && !to) return;
          if (!from || !to) {
            if (!bad) {
              bad = `第 ${i + 1} 条映射只填了一半：左右两边都要填，或整行留空`;
              badRow = row;
            }
            return;
          }
          out[from] = to;
        });
        return { out, bad, badRow };
      };

      $('[data-cancel]', el).onclick = close;
      $('[data-save]', el).onclick = async () => {
        const g = n => el.querySelector(`[name=${n}]`);
        syncEH();
        const mm = collectMM();
        $$('.mm-row', el).forEach(r => r.classList.remove('err'));
        if (mm.bad) {
          if (mm.badRow) {
            mm.badRow.classList.add('err');
            const empty = mm.badRow.querySelector('.mm-from').value.trim()
              ? mm.badRow.querySelector('.mm-to')
              : mm.badRow.querySelector('.mm-from');
            empty.focus();
            mm.badRow.scrollIntoView({ block: 'center' });
          }
          return ($('[data-err]', el).textContent = mm.bad);
        }
        const payload = {
          name: g('name').value.trim(),
          type: g('type').value,
          base_url: g('base_url').value.trim(),
          api_key: g('api_key').value.trim(),
          api_version: g('api_version').value.trim(),
          models: g('models').value.trim(),
          model_mapping: mm.out,
          extra_headers: g('extra_headers').value.trim(),
          priority: Number(g('priority').value) || 0,
          weight: Number(g('weight').value) || 1,
          timeout: Number(g('timeout').value) || 0,
          enabled,
        };
        if (!payload.name) return ($('[data-err]', el).textContent = '请填写渠道名称');
        if (!payload.base_url) return ($('[data-err]', el).textContent = '请填写接口地址');
        const btn = $('[data-save]', el);
        btn.disabled = true;
        try {
          if (isNew) await api('/api/admin/channels', { method: 'POST', body: payload });
          else await api(`/api/admin/channels/${ch.id}`, { method: 'PUT', body: payload });
          toast(isNew ? '渠道已创建' : '渠道已保存', 'ok');
          close();
          go('channels');
        } catch (e) {
          $('[data-err]', el).textContent = e.message;
          btn.disabled = false;
        }
      };
    },
  });
}

/* =========================================================
   11. 令牌
   ========================================================= */
function maskKey(k) {
  if (!k) return '';
  if (k.length <= 12) return k;
  return k.slice(0, 7) + '••••••••' + k.slice(-4);
}

function tokenAbnormal(t) {
  return !t.enabled || (t.expires_at && t.expires_at < Date.now()) || (t.quota > 0 && t.used_quota >= t.quota);
}

function tokenBadge(t) {
  if (!t.enabled) return '<span class="badge dot">已禁用</span>';
  if (t.expires_at && t.expires_at < Date.now()) return '<span class="badge err dot">已过期</span>';
  if (t.quota > 0 && t.used_quota >= t.quota) return '<span class="badge warn dot">额度用尽</span>';
  return '<span class="badge ok dot">可用</span>';
}

async function renderTokens() {
  const { items } = await api('/api/admin/tokens');
  S.tokens = items || [];

  $('#topbar-actions').innerHTML = `<button class="btn btn-primary btn-sm" id="add-token">${icon('plus')}创建令牌</button>`;
  $('#add-token').onclick = () => tokenModal(null);

  if (!S.tokens.length) {
    $('#view').innerHTML = `<div class="card"><div class="empty">
      <div class="icon">${icon('key')}</div>
      <h4>还没有令牌</h4>
      <p>令牌是发给调用方的密钥，可以单独设置额度、过期时间、可用模型与限流。</p>
      <button class="btn btn-primary" id="empty-token">${icon('plus')}创建第一个令牌</button>
    </div></div>`;
    $('#empty-token').onclick = () => tokenModal(null);
    return;
  }

  const tkOk = S.tokens.filter(t => !tokenAbnormal(t)).length;
  const tkWarn = S.tokens.filter(t => t.enabled && t.quota > 0 && t.used_quota >= t.quota).length;
  const tkOff = S.tokens.filter(t => !t.enabled || (t.expires_at && t.expires_at < Date.now())).length;

  $('#view').innerHTML = `
    <div class="stat-strip">
      <div class="stat-mini clickable active" data-tk-stat=""><span>总令牌</span><b>${S.tokens.length}</b></div>
      <div class="stat-mini ok clickable" data-tk-stat="on"><span>可用</span><b>${tkOk}</b></div>
      <div class="stat-mini warn clickable" data-tk-stat="empty"><span>额度用尽</span><b>${tkWarn}</b></div>
      <div class="stat-mini err clickable" data-tk-stat="off"><span>禁用 / 过期</span><b>${tkOff}</b></div>
    </div>
    <div class="card">
      <div class="toolbar">
        <div class="search-wrap">${icon('search')}<input id="tk-q" placeholder="搜索令牌名称或备注"></div>
        <select id="tk-status">
          <option value="">全部状态</option>
          <option value="on">可用</option>
          <option value="off">已禁用</option>
          <option value="empty">额度用尽</option>
        </select>
        <div class="spacer"></div>
        <span style="font-size:12.3px;color:var(--muted)">共 ${S.tokens.length} 个令牌</span>
      </div>
      <div class="bulk-bar hidden" id="tk-bulk">
        <span>已选 <b id="tk-bulk-cnt">0</b> 个令牌</span>
        <button class="btn btn-sm" id="tk-bulk-on">${icon('check')}批量启用</button>
        <button class="btn btn-sm" id="tk-bulk-off">${icon('x')}批量禁用</button>
        <button class="btn btn-sm" id="tk-bulk-reset">${icon('refresh')}批量重置用量</button>
        <button class="btn btn-danger btn-sm" id="tk-bulk-del">${icon('trash')}批量删除</button>
        <div class="spacer"></div>
        <button class="btn btn-ghost btn-sm" id="tk-bulk-clear">取消选择</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr>
            <th style="width:36px"><input type="checkbox" class="chk" id="tk-all" title="全选"></th>
            <th style="width:44px">启用</th><th>名称</th><th>密钥</th><th>已用 / 额度</th>
            <th>限速</th><th>过期时间</th><th>最近使用</th><th class="th-right">操作</th>
          </tr></thead>
          <tbody id="tk-body">${tokenRows(S.tokens)}</tbody>
        </table>
      </div>
    </div>`;

  const tkSelected = new Set();
  const syncTkBulk = () => {
    const chks = $$('.tk-chk');
    const checked = chks.filter(c => c.checked).length;
    $('#tk-all').checked = chks.length > 0 && checked === chks.length;
    $('#tk-all').indeterminate = checked > 0 && checked < chks.length;
    $('#tk-bulk-cnt').textContent = String(tkSelected.size);
    $('#tk-bulk').classList.toggle('hidden', tkSelected.size === 0);
  };
  const bindTkChecks = () => {
    $$('.tk-chk').forEach(c => {
      c.checked = tkSelected.has(c.dataset.tkid);
      c.onchange = () => {
        if (c.checked) tkSelected.add(c.dataset.tkid);
        else tkSelected.delete(c.dataset.tkid);
        syncTkBulk();
      };
    });
    syncTkBulk();
  };
  $('#tk-all').onchange = e => {
    const on = e.target.checked;
    $$('.tk-chk').forEach(c => {
      c.checked = on;
      if (on) tkSelected.add(c.dataset.tkid);
      else tkSelected.delete(c.dataset.tkid);
    });
    syncTkBulk();
  };
  $('#tk-bulk-clear').onclick = () => { tkSelected.clear(); bindTkChecks(); };
  const bulkTkToggle = async enabled => {
    const ids = Array.from(tkSelected);
    if (!ids.length) return;
    await Promise.all(ids.map(id => api(`/api/admin/tokens/${id}/toggle`, { method: 'POST', body: { enabled } })));
    toast(enabled ? `已启用 ${ids.length} 个令牌` : `已禁用 ${ids.length} 个令牌`, 'ok');
    go('tokens');
  };
  $('#tk-bulk-on').onclick = () => bulkTkToggle(true).catch(e => toast(e.message, 'err'));
  $('#tk-bulk-off').onclick = () => bulkTkToggle(false).catch(e => toast(e.message, 'err'));
  $('#tk-bulk-reset').onclick = () => {
    const ids = Array.from(tkSelected);
    if (!ids.length) return;
    confirmDialog('批量重置用量', `确定将选中的 <b>${ids.length}</b> 个令牌已用额度归零？`, '确认重置', async () => {
      await Promise.all(ids.map(id => api(`/api/admin/tokens/${id}/reset`, { method: 'POST' })));
      toast(`已重置 ${ids.length} 个令牌用量`, 'ok');
      go('tokens');
    });
  };
  $('#tk-bulk-del').onclick = () => {
    const ids = Array.from(tkSelected);
    if (!ids.length) return;
    confirmDialog('批量删除令牌', `确定删除选中的 <b>${ids.length}</b> 个令牌？此操作不可撤销。`, '确认删除', async () => {
      await Promise.all(ids.map(id => api(`/api/admin/tokens/${id}`, { method: 'DELETE' })));
      toast(`已删除 ${ids.length} 个令牌`, 'ok');
      go('tokens');
    });
  };

  bindTokenRows();
  bindTkChecks();
  const filter = () => {
    const q = $('#tk-q').value.trim().toLowerCase();
    const st = $('#tk-status').value;
    $$('[data-tk-stat]').forEach(el => el.classList.toggle('active', el.dataset.tkStat === st));
    const list = S.tokens.filter(t => {
      if (st === 'on' && tokenAbnormal(t)) return false;
      if (st === 'off' && t.enabled && !(t.expires_at && t.expires_at < Date.now())) return false;
      if (st === 'empty' && !(t.quota > 0 && t.used_quota >= t.quota)) return false;
      if (q && !(`${t.name} ${t.note} ${t.key}`.toLowerCase().includes(q))) return false;
      return true;
    });
    $('#tk-body').innerHTML = tokenRows(list);
    bindTokenRows();
    bindTkChecks();
  };
  $('#tk-q').oninput = filter;
  $('#tk-status').onchange = filter;
  $$('[data-tk-stat]').forEach(el => {
    el.onclick = () => {
      const next = el.dataset.tkStat;
      $('#tk-status').value = $('#tk-status').value === next && next !== '' ? '' : next;
      filter();
    };
  });
}

function tokenRows(list) {
  if (!list.length) return `<tr><td colspan="9"><div class="empty-sm">没有匹配的令牌</div></td></tr>`;
  return list.map(t => {
    const pct = t.quota > 0 ? Math.min(100, (t.used_quota / t.quota) * 100) : 0;
    const cls = pct >= 100 ? 'danger' : pct >= 80 ? 'warn' : '';
    return `<tr>
      <td><input type="checkbox" class="chk tk-chk" data-tkid="${t.id}" aria-label="选择 ${esc(t.name)}"></td>
      <td><button class="switch" data-tk-toggle="${t.id}" aria-checked="${t.enabled}"></button></td>
      <td>
        <div class="cell-title">${esc(t.name)}${tokenAbnormal(t) ? ' ' + tokenBadge(t) : ''}</div>
        <div class="cell-sub">${esc(t.note || '—')}</div>
      </td>
      <td>
        <div style="display:flex;align-items:center;gap:2px">
          <span class="mono" data-keyview="${t.id}">${esc(maskKey(t.key))}</span>
          <button class="icon-btn" data-reveal="${t.id}" title="显示 / 隐藏">${icon('eye')}</button>
          <button class="icon-btn" data-copykey="${esc(t.key)}" title="复制">${icon('copy')}</button>
        </div>
      </td>
      <td>
        <div class="num" style="font-size:12.3px">${fmtNum(t.used_quota)} <span class="muted">/ ${t.quota > 0 ? fmtNum(t.quota) : '∞'}</span></div>
        ${t.quota > 0 ? `<div class="progress ${cls}" style="margin-top:6px"><i style="width:${pct}%"></i></div>` : ''}
      </td>
      <td class="num">${t.rate_limit > 0 ? t.rate_limit + ' 次/分' : '<span class="muted">不限</span>'}</td>
      <td class="cell-sub">${t.expires_at ? fmtTime(t.expires_at) : '永不'}</td>
      <td class="cell-sub">${ago(t.last_used_at)}</td>
      <td>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" data-edit-token="${t.id}" title="编辑">${icon('edit')}</button>
          <button class="btn btn-ghost btn-sm" data-reset-token="${t.id}" title="重置用量">${icon('refresh')}</button>
          <button class="btn btn-ghost btn-sm" data-regen-token="${t.id}" title="重置密钥">${icon('key')}</button>
          <button class="btn btn-ghost btn-sm" data-del-token="${t.id}" title="删除">${icon('trash')}</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function bindTokenRows() {
  $$('[data-tk-toggle]').forEach(b => {
    b.onclick = async () => {
      const t = S.tokens.find(x => String(x.id) === b.dataset.tkToggle);
      const next = b.getAttribute('aria-checked') !== 'true';
      b.disabled = true;
      try {
        await api(`/api/admin/tokens/${t.id}/toggle`, { method: 'POST', body: { enabled: next } });
        toast(next ? '令牌已启用' : '令牌已禁用', 'ok');
        go('tokens');
      } catch (e) {
        toast(e.message, 'err');
        b.disabled = false;
      }
    };
  });
  $$('[data-reveal]').forEach(b => {
    b.onclick = () => {
      const t = S.tokens.find(x => String(x.id) === b.dataset.reveal);
      const span = $(`[data-keyview="${t.id}"]`);
      const hidden = span.textContent.includes('••');
      span.textContent = hidden ? t.key : maskKey(t.key);
      b.innerHTML = icon(hidden ? 'eyeOff' : 'eye');
    };
  });
  $$('[data-copykey]').forEach(b => b.onclick = () => copy(b.dataset.copykey));
  $$('[data-edit-token]').forEach(b => b.onclick = () => {
    tokenModal(S.tokens.find(x => String(x.id) === b.dataset.editToken));
  });
  $$('[data-del-token]').forEach(b => b.onclick = () => {
    const t = S.tokens.find(x => String(x.id) === b.dataset.delToken);
    confirmDialog('删除令牌', `确定删除 <b>${esc(t.name)}</b>？使用该 Key 的调用方会立即失效。`, '删除', async () => {
      await api(`/api/admin/tokens/${t.id}`, { method: 'DELETE' });
      toast('令牌已删除', 'ok');
      go('tokens');
    });
  });
  $$('[data-reset-token]').forEach(b => b.onclick = () => {
    const t = S.tokens.find(x => String(x.id) === b.dataset.resetToken);
    confirmDialog('重置用量', `将 <b>${esc(t.name)}</b> 的已用额度归零？`, '重置', async () => {
      await api(`/api/admin/tokens/${t.id}/reset`, { method: 'POST' });
      toast('用量已重置', 'ok');
      go('tokens');
    });
  });
  $$('[data-regen-token]').forEach(b => b.onclick = () => {
    const t = S.tokens.find(x => String(x.id) === b.dataset.regenToken);
    confirmDialog('重置密钥', `确定为 <b>${esc(t.name)}</b> 生成新的 API Key？旧密钥会立即失效。`, '确认重置', async () => {
      const r = await api(`/api/admin/tokens/${t.id}/regenerate`, { method: 'POST' });
      toast('已生成新密钥', 'ok');
      copy(r.key, '新密钥已复制到剪贴板');
      go('tokens');
    });
  });
}

function tokenModal(t) {
  const isNew = !t;
  t = t || { name: '', quota: 0, expires_at: 0, allowed_models: '', rate_limit: 0, enabled: true, note: '' };

  const body = `
    <label class="field"><span>令牌名称 *</span>
      <input name="name" value="${esc(t.name)}" placeholder="例如：后端服务-生产">
    </label>
    <div class="form-row">
      <label class="field"><span>额度（Token）</span>
        <input name="quota" type="number" min="0" value="${t.quota || 0}">
        <div class="preset-chips">
          ${[['0', '不限'], ['100000', '100K'], ['1000000', '1M'], ['10000000', '10M']].map(([v, l]) =>
            `<button type="button" class="preset-chip" data-preset-quota="${v}">${l}</button>`
          ).join('')}
        </div>
      </label>
      <label class="field"><span>限速（次/分钟）</span>
        <input name="rate_limit" type="number" min="0" value="${t.rate_limit || 0}">
        <em class="hint">0 表示不限制</em>
      </label>
    </div>
    <div class="form-row">
      <label class="field"><span>过期时间</span>
        <input name="expires_at" type="datetime-local" value="${toLocalInput(t.expires_at)}">
        <div class="preset-chips">
          ${[['0', '永不'], ['7', '+7天'], ['30', '+30天'], ['90', '+90天']].map(([d, l]) =>
            `<button type="button" class="preset-chip" data-preset-exp="${d}">${l}</button>`
          ).join('')}
        </div>
      </label>
      <label class="field"><span>允许的模型</span>
        <input name="allowed_models" value="${esc(t.allowed_models)}" placeholder="gpt-4o,claude-*">
        <em class="hint">留空为全部模型</em>
      </label>
    </div>
    <label class="field"><span>备注</span>
      <input name="note" value="${esc(t.note)}" placeholder="可选，方便识别">
    </label>
    <label style="display:flex;align-items:center;gap:9px;font-size:13px;color:var(--ink-2);cursor:pointer">
      <button type="button" class="switch" id="tk-enabled" aria-checked="${t.enabled}"></button>
      启用该令牌
    </label>
    <div class="form-error" data-err style="margin-top:12px"></div>`;

  openModal({
    title: isNew ? '创建令牌' : '编辑令牌',
    body,
    footer: `<button class="btn" data-cancel>取消</button><button class="btn btn-primary" data-save>${isNew ? '创建' : '保存'}</button>`,
    onMount(el, close) {
      let enabled = t.enabled;
      const sw = $('#tk-enabled', el);
      sw.onclick = () => { enabled = !enabled; sw.setAttribute('aria-checked', String(enabled)); };
      $$('[data-preset-quota]', el).forEach(b => b.onclick = () => {
        el.querySelector('[name=quota]').value = b.dataset.presetQuota;
      });
      $$('[data-preset-exp]', el).forEach(b => b.onclick = () => {
        const days = Number(b.dataset.presetExp);
        el.querySelector('[name=expires_at]').value = days ? toLocalInput(Date.now() + days * 864e5) : '';
      });
      $('[data-cancel]', el).onclick = close;
      $('[data-save]', el).onclick = async () => {
        const g = n => el.querySelector(`[name=${n}]`);
        const exp = g('expires_at').value;
        const payload = {
          name: g('name').value.trim(),
          quota: Number(g('quota').value) || 0,
          rate_limit: Number(g('rate_limit').value) || 0,
          expires_at: exp ? new Date(exp).getTime() : 0,
          allowed_models: g('allowed_models').value.trim(),
          note: g('note').value.trim(),
          enabled,
        };
        if (!payload.name) return ($('[data-err]', el).textContent = '请填写令牌名称');
        const btn = $('[data-save]', el);
        btn.disabled = true;
        try {
          const saved = isNew
            ? await api('/api/admin/tokens', { method: 'POST', body: payload })
            : await api(`/api/admin/tokens/${t.id}`, { method: 'PUT', body: payload });
          close();
          if (isNew) showKeyDialog(saved);
          else { toast('令牌已保存', 'ok'); go('tokens'); }
        } catch (e) {
          $('[data-err]', el).textContent = e.message;
          btn.disabled = false;
        }
      };
    },
  });
}

function showKeyDialog(t) {
  const snippet = `curl ${location.origin}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${t.key}" \\
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"你好"}]}'`;
  openModal({
    title: '令牌创建成功',
    body: `
      <div class="callout">${icon('info')}<div>请立即复制保存。密钥随时可在列表中查看，但不要提交到代码仓库。</div></div>
      <label class="field" style="margin-top:14px"><span>API Key</span>
        <input value="${esc(t.key)}" readonly onclick="this.select()" style="font-family:ui-monospace,Menlo,monospace;font-size:12.5px">
      </label>
      <div class="code"><button class="code-copy" data-copy="${esc(snippet)}">复制</button>${esc(snippet)}</div>`,
    footer: `<button class="btn" data-copyenv>${icon('code')}复制 .env</button><button class="btn" data-copykey>${icon('copy')}复制密钥</button><button class="btn btn-primary" data-done>完成</button>`,
    onMount(el, close) {
      $('[data-copyenv]', el).onclick = () => copy(`OPENAI_BASE_URL=${location.origin}/v1\nOPENAI_API_KEY=${t.key}`, '已复制环境变量配置');
      $('[data-copykey]', el).onclick = () => copy(t.key);
      $('[data-copy]', el).onclick = () => copy(snippet);
      $('[data-done]', el).onclick = () => { close(); go('tokens'); };
    },
  });
}

/* =========================================================
   12. 日志
   ========================================================= */
async function renderLogs(silent = false) {
  const f = S.logs;
  const qs = new URLSearchParams({ page: f.page, size: f.size });
  if (f.status) qs.set('status', f.status);
  if (f.q) qs.set('q', f.q);
  if (f.token_id) qs.set('token_id', f.token_id);
  if (f.channel_id) qs.set('channel_id', f.channel_id);
  if (f.model) qs.set('model', f.model);
  const from = rangeFrom(f.range);
  if (from) qs.set('from', from);

  const [{ items, total, models }, tokensRes, channelsRes] = await Promise.all([
    api('/api/admin/logs?' + qs.toString()),
    api('/api/admin/tokens'),
    api('/api/admin/channels'),
  ]);
  S.logItems = items || [];
  S.logModels = models || [];
  const pages = Math.max(1, Math.ceil(total / f.size));
  const hasFilter = !!(f.status || f.q || f.token_id || f.channel_id || f.model || f.range !== '7d');

  if (!silent) {
    $('#topbar-actions').innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;font-size:12.3px;color:var(--muted)">
        <button class="switch" id="log-auto" aria-checked="${S.autoTimer ? 'true' : 'false'}" title="每 15 秒自动刷新"></button>
        <span>自动刷新</span>
      </div>
      <button class="btn btn-sm" id="export-logs">${icon('download')}导出 CSV</button>
      <button class="btn btn-sm" id="refresh-logs">${icon('refresh')}刷新</button>`;
    $('#refresh-logs').onclick = () => go('logs');
    $('#log-auto').onclick = e => {
      const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
      e.currentTarget.setAttribute('aria-checked', String(on));
      if (S.autoTimer) { clearInterval(S.autoTimer); S.autoTimer = null; }
      if (on) {
        S.autoTimer = setInterval(() => {
          if (S.page !== 'logs') return;
          renderLogs(true).catch(() => { });
        }, 15000);
      }
    };
    $('#export-logs').onclick = () => {
      const q = new URLSearchParams();
      if (f.status) q.set('status', f.status);
      if (f.q) q.set('q', f.q);
      if (f.token_id) q.set('token_id', f.token_id);
      if (f.channel_id) q.set('channel_id', f.channel_id);
      if (f.model) q.set('model', f.model);
      if (from) q.set('from', from);
      window.location = '/api/admin/logs/export?' + q.toString();
    };
  }

  const ranges = [['today', '今天'], ['7d', '近 7 天'], ['30d', '近 30 天'], ['all', '全部']];

  $('#view').innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="search-wrap">${icon('search')}<input id="log-q" placeholder="搜索模型 / 错误 / 令牌..." value="${esc(f.q)}"></div>
        <div class="segmented" id="log-range">
          ${ranges.map(([k, v]) => `<button data-range="${k}" class="${f.range === k ? 'on' : ''}">${v}</button>`).join('')}
        </div>
        <select id="log-status">
          <option value="">全部状态</option>
          <option value="ok" ${f.status === 'ok' ? 'selected' : ''}>成功</option>
          <option value="error" ${f.status === 'error' ? 'selected' : ''}>失败</option>
        </select>
        <select id="log-model">
          <option value="">全部模型</option>
          ${S.logModels.map(m => `<option value="${esc(m)}" ${f.model === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}
        </select>
        <select id="log-token">
          <option value="">全部令牌</option>
          ${(tokensRes.items || []).map(t => `<option value="${t.id}" ${String(f.token_id) === String(t.id) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
        </select>
        <select id="log-channel">
          <option value="">全部渠道</option>
          ${(channelsRes.items || []).map(c => `<option value="${c.id}" ${String(f.channel_id) === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        ${hasFilter ? `<button class="btn btn-ghost btn-sm" id="log-reset-filter">${icon('x')}清空筛选</button>` : ''}
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr>
            <th>时间</th><th>令牌</th><th>渠道</th><th>模型</th>
            <th>Token</th><th>耗时</th><th>状态</th><th>说明</th>
          </tr></thead>
          <tbody>
            ${items.length ? items.map(l => `
              <tr class="clickable" data-log="${l.id}">
                <td class="cell-sub nowrap">${fmtTime(l.created_at)}</td>
                <td class="nowrap">${esc(l.token_name || '—')}</td>
                <td class="nowrap">${esc(l.channel_name || '—')}</td>
                <td class="nowrap"><span class="mono">${esc(l.model || '—')}</span>
                  ${l.stream ? ' <span class="badge">流</span>' : ''}
                  ${l.retries > 0 ? ` <span class="badge warn">重试 ${l.retries}</span>` : ''}
                </td>
                <td class="num nowrap">${fmtNum(l.total_tokens)}
                  <div class="cell-sub">${fmtNum(l.prompt_tokens)} / ${fmtNum(l.completion_tokens)}</div>
                </td>
                <td class="num nowrap">${l.latency_ms}ms
                  ${l.first_byte_ms > 0 && l.status < 400 ? `<div class="cell-sub">首字 ${l.first_byte_ms}ms</div>` : ''}
                </td>
                <td>${l.status === 0 || l.status >= 500
      ? `<span class="badge err">${l.status || 'ERR'}</span>`
      : l.status >= 400
        ? `<span class="badge warn">${l.status}</span>`
        : `<span class="badge ok">${l.status}</span>`}</td>
                <td class="cell-sub" style="max-width:230px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(l.error)}">${esc(l.error || '')}</td>
              </tr>`).join('')
      : `<tr><td colspan="8"><div class="empty"><div class="icon">${icon('inbox')}</div><h4>没有匹配的记录</h4><p>换个时间范围或清空筛选条件试试。</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="pager">
        <div class="pager-left">
          <span>共 ${fmtNum(total)} 条 · 第 ${f.page} / ${pages} 页</span>
          <select id="log-size" class="pager-size" title="每页显示条数">
            ${[20, 50, 100].map(n => `<option value="${n}" ${f.size === n ? 'selected' : ''}>${n} 条/页</option>`).join('')}
          </select>
        </div>
        <div class="pages">
          <button class="page-btn" id="prev-page" ${f.page <= 1 ? 'disabled' : ''}>${icon('left')}</button>
          ${pageButtons(f.page, pages)}
          <button class="page-btn" id="next-page" ${f.page >= pages ? 'disabled' : ''}>${icon('right')}</button>
        </div>
      </div>
    </div>`;

  $$('[data-log]').forEach(tr => {
    tr.onclick = () => {
      const item = S.logItems.find(x => String(x.id) === tr.dataset.log);
      if (item) openLogDrawer(item);
    };
  });
  $('#log-status').onchange = e => { S.logs.status = e.target.value; S.logs.page = 1; go('logs'); };
  $('#log-model').onchange = e => { S.logs.model = e.target.value; S.logs.page = 1; go('logs'); };
  $('#log-token').onchange = e => { S.logs.token_id = e.target.value; S.logs.page = 1; go('logs'); };
  $('#log-channel').onchange = e => { S.logs.channel_id = e.target.value; S.logs.page = 1; go('logs'); };
  $('#log-size').onchange = e => { S.logs.size = Number(e.target.value) || 20; S.logs.page = 1; go('logs'); };
  if ($('#log-reset-filter')) {
    $('#log-reset-filter').onclick = () => {
      S.logs = { page: 1, size: 20, status: '', q: '', token_id: '', channel_id: '', model: '', range: '7d' };
      go('logs');
    };
  }
  $$('[data-range]').forEach(b => b.onclick = () => { S.logs.range = b.dataset.range; S.logs.page = 1; go('logs'); });

  let timer;
  $('#log-q').oninput = e => {
    clearTimeout(timer);
    timer = setTimeout(() => { S.logs.q = e.target.value.trim(); S.logs.page = 1; go('logs'); }, 420);
  };
  $('#prev-page').onclick = () => { S.logs.page = Math.max(1, S.logs.page - 1); go('logs'); };
  $('#next-page').onclick = () => { S.logs.page = Math.min(pages, S.logs.page + 1); go('logs'); };
  $$('[data-gopage]').forEach(b => b.onclick = () => { S.logs.page = Number(b.dataset.gopage); go('logs'); });
}

function pageButtons(cur, total) {
  const out = [];
  const push = p => out.push(`<button class="page-btn ${p === cur ? 'on' : ''}" data-gopage="${p}">${p}</button>`);
  if (total <= 7) {
    for (let i = 1; i <= total; i++) push(i);
  } else if (cur <= 4) {
    for (let i = 1; i <= 5; i++) push(i);
    out.push('<span class="muted" style="padding:0 4px">…</span>');
    push(total);
  } else if (cur >= total - 3) {
    push(1);
    out.push('<span class="muted" style="padding:0 4px">…</span>');
    for (let i = total - 4; i <= total; i++) push(i);
  } else {
    push(1);
    out.push('<span class="muted" style="padding:0 4px">…</span>');
    for (let i = cur - 1; i <= cur + 1; i++) push(i);
    out.push('<span class="muted" style="padding:0 4px">…</span>');
    push(total);
  }
  return out.join('');
}

function openLogDrawer(l) {
  const ok = l.status > 0 && l.status < 400;
  const totalMs = Math.max(1, l.latency_ms || 0);
  const ttftMs = Math.min(totalMs, Math.max(0, l.first_byte_ms || 0));
  const ttftPct = (ttftMs / totalMs) * 100;
  const genMs = Math.max(0, totalMs - ttftMs);

  const close = openDrawer({
    title: '调用详情',
    body: `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px">
        <span class="badge ${ok ? 'ok' : 'err'}" style="height:24px;font-size:12px">${l.status || 'ERR'} ${ok ? '成功' : '失败'}</span>
        <span class="mono" style="color:var(--muted)">${esc(l.path || '')}</span>
      </div>

      <div class="section-title">概览与耗时</div>
      <dl class="dl">
        <dt>时间</dt><dd>${fmtTime(l.created_at)}</dd>
        <dt>总耗时</dt><dd>${l.latency_ms} ms${l.first_byte_ms > 0 ? ` · 首字 ${l.first_byte_ms} ms` : ''}</dd>
        <dt>流式</dt><dd>${l.stream ? '是' : '否'}${l.retries > 0 ? ` · 重试 ${l.retries} 次` : ''}</dd>
        <dt>客户端</dt><dd class="mono">${esc(l.client_ip || '—')}</dd>
      </dl>
      ${l.first_byte_ms > 0 && l.latency_ms > 0 ? `
        <div class="latency-bar">
          <div class="latency-ttft" style="width:${ttftPct.toFixed(1)}%"></div>
          <div class="latency-gen" style="width:${(100 - ttftPct).toFixed(1)}%"></div>
        </div>
        <div class="latency-legend">
          <span><i style="background:var(--brand)"></i>首字等待 ${ttftMs}ms</span>
          <span><i style="background:var(--ok)"></i>生成传输 ${genMs}ms</span>
        </div>` : ''}

      <div class="section-title">路由</div>
      <dl class="dl">
        <dt>令牌</dt><dd>${esc(l.token_name || '—')}</dd>
        <dt>渠道</dt><dd>${esc(l.channel_name || '—')}</dd>
        <dt>请求模型</dt><dd class="mono">${esc(l.model || '—')}</dd>
        <dt>上游模型</dt><dd class="mono">${esc(l.upstream_model || l.model || '—')}</dd>
      </dl>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        ${l.token_id ? `<button class="btn btn-sm" id="dr-filter-tok">${icon('key')}按此令牌筛选</button>` : ''}
        ${l.channel_id ? `<button class="btn btn-sm" id="dr-filter-ch">${icon('layers')}按此渠道筛选</button>` : ''}
      </div>

      <div class="section-title">用量</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
        ${[['输入', l.prompt_tokens], ['输出', l.completion_tokens], ['合计', l.total_tokens]].map(([k, v]) => `
          <div style="background:var(--surface-2);border:1px solid var(--line-2);border-radius:10px;padding:10px 12px">
            <div style="font-size:11.5px;color:var(--muted)">${k}</div>
            <div style="font-size:17px;font-weight:640;font-variant-numeric:tabular-nums">${fmtNum(v)}</div>
          </div>`).join('')}
      </div>

      ${l.error ? `<div class="section-title">错误信息</div>
        <div class="code" style="white-space:pre-wrap;word-break:break-all">${esc(l.error)}</div>
        <div style="margin-top:10px"><button class="btn btn-sm" data-copy="${esc(l.error)}">${icon('copy')}复制错误</button></div>` : ''}

      <div style="margin-top:22px">
        <button class="btn btn-sm" data-copy="${esc(JSON.stringify(l, null, 2))}">${icon('code')}复制原始 JSON</button>
      </div>`,
  });
  $$('#drawer-root [data-copy]').forEach(b => b.onclick = () => copy(b.dataset.copy));
  if ($('#dr-filter-tok')) {
    $('#dr-filter-tok').onclick = () => {
      S.logs.token_id = String(l.token_id); S.logs.page = 1; close(); go('logs');
    };
  }
  if ($('#dr-filter-ch')) {
    $('#dr-filter-ch').onclick = () => {
      S.logs.channel_id = String(l.channel_id); S.logs.page = 1; close(); go('logs');
    };
  }
}

/* =========================================================
   13. 调试台
   ========================================================= */
const PG_PRESETS = [
  ['自我介绍', '请用三句话简洁介绍一下你自己。'],
  ['写段 Python', '写一个 Python 快速排序函数，并附带简要注释。'],
  ['JSON 输出', '请只返回一个包含 name、version、features(数组) 三个字段的合法 JSON 示例。'],
];

async function renderPlayground() {
  const [{ items: tokens }, { items: channels }] = await Promise.all([
    api('/api/admin/tokens'),
    api('/api/admin/channels'),
  ]);
  S.tokens = tokens || [];
  const enabledTokens = S.tokens.filter(t => t.enabled);

  $('#topbar-actions').innerHTML = `<button class="btn btn-sm" id="pg-curl">${icon('code')}复制 cURL</button><button class="btn btn-sm" id="pg-export">${icon('download')}导出对话</button><button class="btn btn-sm" id="pg-clear">${icon('trash')}清空对话</button>`;

  if (!enabledTokens.length) {
    $('#view').innerHTML = `<div class="card"><div class="empty">
      <div class="icon">${icon('key')}</div>
      <h4>先创建一个令牌</h4>
      <p>调试台需要用一个可用的令牌来调用 /v1 接口。</p>
      <button class="btn btn-primary" data-goto="tokens">${icon('plus')}去创建令牌</button>
    </div></div>`;
    bindCommon();
    return;
  }

  if (!S.play.tokenId || !enabledTokens.find(t => String(t.id) === String(S.play.tokenId))) {
    S.play.tokenId = String(enabledTokens[0].id);
  }

  $('#view').innerHTML = `
    <div class="pg">
      <div class="pg-side">
        <div class="card">
          <div class="card-head"><h3>${icon('settings')}参数</h3></div>
          <div class="card-pad">
            <label class="field"><span>调用令牌</span>
              <select id="pg-token">
                ${enabledTokens.map(t => `<option value="${t.id}" ${String(t.id) === String(S.play.tokenId) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
              </select>
            </label>
            <label class="field"><span>模型</span>
              <select id="pg-model"><option value="">加载中...</option></select>
            </label>
            <div class="field"><span>系统提示（可选）</span>
              <textarea id="pg-system" placeholder="你是一个简洁的助手">${esc(S.play.system)}</textarea>
              <div class="preset-chips">
                <button type="button" class="preset-chip" data-sys-preset="你是一个简洁、准确的 AI 助手。">通用助手</button>
                <button type="button" class="preset-chip" data-sys-preset="你是一位资深工程师，请审查代码中的潜在 Bug、性能问题与安全隐患，并给出改进示例。">代码审查</button>
                <button type="button" class="preset-chip" data-sys-preset="你是一位专业翻译，请将用户输入地道、流畅地翻译为中/英文，保留专业术语。">翻译专家</button>
                <button type="button" class="preset-chip" data-sys-preset="请严格以合法 JSON 格式输出结果，不要包含多余的 Markdown 解释文字。">JSON 结构化</button>
              </div>
            </div>
            <label class="field"><span>温度 <b id="pg-temp-val" style="color:var(--ink)">${S.play.temperature}</b></span>
              <input id="pg-temp" type="range" min="0" max="2" step="0.1" value="${S.play.temperature}" style="width:100%;accent-color:var(--brand)">
            </label>
            <label class="field"><span>最大 Token</span>
              <input id="pg-maxtok" type="number" min="1" max="128000" value="${S.play.maxTokens}">
            </label>
            <label style="display:flex;align-items:center;gap:9px;font-size:13px;color:var(--ink-2);cursor:pointer;margin-bottom:14px">
              <button type="button" class="switch" id="pg-stream" aria-checked="${S.play.stream}"></button>
              流式输出（SSE）
            </label>
            <div class="callout" style="font-size:12px">${icon('info')}<div>请求会真实消耗令牌额度，走完整的网关链路。</div></div>
          </div>
        </div>
      </div>

      <div class="card pg-main">
        <div class="card-head">
          <h3>${icon('terminal')}对话</h3>
          <div class="aside" id="pg-usage">${channels.filter(c => c.enabled).length} 个渠道在线</div>
        </div>
        <div class="pg-log" id="pg-log"></div>
        <div class="pg-input">
          <textarea id="pg-input" placeholder="输入消息，Enter 发送，Shift+Enter 换行"></textarea>
          <div class="pg-input-row">
            <span class="pg-hint" id="pg-hint">${S.play.stream ? '流式输出' : '非流式输出'}</span>
            <span class="pg-counter" id="pg-counter">0 字符 · 约 0 tokens</span>
            <div class="grow"></div>
            <button class="btn btn-sm hidden" id="pg-stop" style="color:var(--err);border-color:var(--err-line)">${icon('stop')}停止</button>
            <button class="btn btn-primary btn-sm" id="pg-send">${icon('send')}发送</button>
          </div>
        </div>
      </div>
    </div>`;

  $('#pg-clear').onclick = () => {
    if (S.play.abortCtrl) S.play.abortCtrl.abort();
    S.play.messages = [];
    pgRenderMessages();
    toast('对话已清空', 'ok');
  };
  $('#pg-curl').onclick = () => {
    const msgs = [];
    if (S.play.system.trim()) msgs.push({ role: 'system', content: S.play.system.trim() });
    S.play.messages.forEach(m => msgs.push({ role: m.role, content: m.content }));
    const draft = ($('#pg-input')?.value || '').trim();
    if (draft || !msgs.length) msgs.push({ role: 'user', content: draft || '你好' });
    const body = JSON.stringify({
      model: S.play.model || 'gpt-4o-mini',
      messages: msgs,
      temperature: S.play.temperature,
      max_tokens: S.play.maxTokens,
      stream: S.play.stream,
    });
    const cmd = `curl ${location.origin}/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ${pgTokenKey()}" \\\n  -d '${body.replace(/'/g, "'\\''")}'`;
    copy(cmd, '已复制当前请求 cURL');
  };
  $('#pg-export').onclick = () => {
    if (!S.play.messages.length) return toast('当前没有可导出的对话', 'err');
    const lines = [`# AI Gateway 对话导出 (${S.play.model || '未指定模型'})`, ''];
    if (S.play.system.trim()) lines.push(`> System: ${S.play.system.trim()}`, '');
    S.play.messages.forEach(m => {
      lines.push(`## ${m.role === 'user' ? 'User' : 'Assistant'}`, '', m.content || '', '');
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chat-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出 Markdown 对话', 'ok');
  };
  $$('[data-sys-preset]').forEach(b => {
    b.onclick = () => {
      S.play.system = b.dataset.sysPreset;
      $('#pg-system').value = S.play.system;
      toast('已应用系统提示预设', 'ok');
    };
  });
  const updateCounter = () => {
    const val = $('#pg-input').value || '';
    const ascii = (val.match(/[\x00-\x7F]/g) || []).length;
    const est = Math.ceil(ascii / 4 + (val.length - ascii) / 1.5);
    $('#pg-counter').textContent = `${val.length} 字符 · 约 ${est} tokens`;
  };
  $('#pg-input').addEventListener('input', updateCounter);
  $('#pg-token').onchange = e => { S.play.tokenId = e.target.value; loadModels(); };
  $('#pg-system').oninput = e => { S.play.system = e.target.value; };
  $('#pg-temp').oninput = e => { S.play.temperature = Number(e.target.value); $('#pg-temp-val').textContent = e.target.value; };
  $('#pg-maxtok').onchange = e => { S.play.maxTokens = Number(e.target.value) || 1024; };
  $('#pg-stream').onclick = e => {
    S.play.stream = !S.play.stream;
    e.currentTarget.setAttribute('aria-checked', String(S.play.stream));
    $('#pg-hint').textContent = S.play.stream ? '流式输出' : '非流式输出';
  };
  $('#pg-stop').onclick = () => {
    if (S.play.abortCtrl) S.play.abortCtrl.abort();
  };
  $('#pg-send').onclick = () => pgSend();
  $('#pg-input').onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); pgSend(); }
  };

  pgRenderMessages();
  await loadModels();
}

function pgTokenKey() {
  const t = S.tokens.find(x => String(x.id) === String(S.play.tokenId));
  return t ? t.key : '';
}

async function loadModels() {
  const sel = $('#pg-model');
  if (!sel) return;
  sel.innerHTML = '<option value="">加载中...</option>';
  try {
    const res = await fetch('/v1/models', { headers: { Authorization: 'Bearer ' + pgTokenKey() } });
    const data = await res.json();
    const list = (data.data || []).map(m => m.id);
    S.play.models = list;
    if (!list.length) {
      sel.innerHTML = '<option value="">没有可用模型</option>';
      return;
    }
    if (!S.play.model || !list.includes(S.play.model)) S.play.model = list[0];
    sel.innerHTML = list.map(m => `<option value="${esc(m)}" ${m === S.play.model ? 'selected' : ''}>${esc(m)}</option>`).join('');
    sel.onchange = e => { S.play.model = e.target.value; };
  } catch (e) {
    sel.innerHTML = '<option value="">加载失败</option>';
  }
}

function bindCodeCopies(container) {
  const pres = container.querySelectorAll('.code-block pre');
  container.querySelectorAll('[data-copycode]').forEach((btn, idx) => {
    btn.onclick = () => {
      const pre = pres[idx];
      if (pre) copy(pre.textContent || '');
    };
  });
}

function pgRenderMessages() {
  const log = $('#pg-log');
  if (!log) return;
  if (!S.play.messages.length) {
    log.innerHTML = `<div class="empty" style="padding:40px 20px">
      <div class="icon">${icon('sparkles')}</div>
      <h4>发一条消息试试</h4>
      <p>请求会经过渠道选择、配额校验与用量统计，和你线上调用完全一致。</p>
      <div class="prompt-chips">
        ${PG_PRESETS.map(([label, prompt]) => `<button type="button" class="prompt-chip" data-preset="${esc(prompt)}">${esc(label)}</button>`).join('')}
      </div>
    </div>`;
    $$('[data-preset]', log).forEach(b => b.onclick = () => {
      $('#pg-input').value = b.dataset.preset;
      pgSend();
    });
    return;
  }
  log.innerHTML = S.play.messages.map((m, idx) => {
    const isLastAsst = m.role === 'assistant' && idx === S.play.messages.length - 1;
    const thinkHTML = m.reasoning ? `<details class="think-box"><summary>思考过程</summary><div class="think-content">${esc(m.reasoning)}</div></details>` : '';
    return `
    <div class="msg ${m.role}" data-midx="${idx}">
      <div class="msg-avatar">${m.role === 'user' ? '你' : 'AI'}</div>
      <div class="msg-body">
        <div class="msg-head">
          <div class="msg-role">${m.role === 'user' ? '用户' : '助手'}</div>
          <div class="msg-actions">
            <button type="button" class="icon-btn" data-mcopy="${idx}" title="复制内容">${icon('copy')}</button>
            ${isLastAsst ? `<button type="button" class="icon-btn" data-mregen title="重新生成">${icon('refresh')}</button>` : ''}
          </div>
        </div>
        ${thinkHTML}
        <div class="msg-text">${m.role === 'assistant' ? mdRender(m.content) : esc(m.content)}</div>
        ${m.meta ? `<div class="msg-meta">${m.meta}</div>` : ''}
      </div>
    </div>`;
  }).join('');

  bindCodeCopies(log);
  $$('[data-mcopy]', log).forEach(b => b.onclick = () => {
    const msg = S.play.messages[Number(b.dataset.mcopy)];
    if (msg) copy(msg.content || '');
  });
  const regen = $('[data-mregen]', log);
  if (regen) {
    regen.onclick = () => {
      if (S.play.busy) return;
      S.play.messages.pop();
      pgSend(true);
    };
  }
  log.scrollTop = log.scrollHeight;
}

async function pgSend(isRegen = false) {
  if (S.play.busy) return;
  const ta = $('#pg-input');
  if (!isRegen) {
    const text = (ta.value || '').trim();
    if (!text) return;
    if (!S.play.model) return toast('请先选择模型', 'err');
    ta.value = '';
    S.play.messages.push({ role: 'user', content: text });
  } else {
    if (!S.play.model) return toast('请先选择模型', 'err');
  }
  pgRenderMessages();

  const log = $('#pg-log');
  const wrap = document.createElement('div');
  wrap.className = 'msg assistant';
  wrap.innerHTML = `<div class="msg-avatar">AI</div>
    <div class="msg-body">
      <div class="msg-head"><div class="msg-role">助手</div></div>
      <div class="think-wrap"></div>
      <div class="msg-text typing" data-text></div>
      <div class="msg-meta" data-meta></div>
    </div>`;
  log.appendChild(wrap);
  const thinkWrap = wrap.querySelector('.think-wrap');
  const textEl = wrap.querySelector('[data-text]');
  const metaEl = wrap.querySelector('[data-meta]');
  log.scrollTop = log.scrollHeight;

  const ctrl = new AbortController();
  S.play.abortCtrl = ctrl;
  S.play.busy = true;
  const sendBtn = $('#pg-send');
  const stopBtn = $('#pg-stop');
  sendBtn.disabled = true;
  stopBtn.classList.remove('hidden');
  $('#pg-hint').textContent = '生成中...';

  const messages = [];
  if (S.play.system.trim()) messages.push({ role: 'system', content: S.play.system.trim() });
  S.play.messages.forEach(m => messages.push({ role: m.role, content: m.content }));

  const started = performance.now();
  let ttft = 0;
  let acc = '';
  let reasoning = '';
  let usage = null;

  try {
    const res = await fetch('/v1/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pgTokenKey() },
      body: JSON.stringify({
        model: S.play.model,
        messages,
        temperature: S.play.temperature,
        max_tokens: S.play.maxTokens,
        stream: S.play.stream,
      }),
    });

    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const j = await res.json();
        msg = (j.error && j.error.message) || msg;
      } catch (e) { }
      throw new Error(msg);
    }

    if (S.play.stream) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          chunk.split('\n').forEach(line => {
            const t = line.trim();
            if (!t.startsWith('data:')) return;
            const payload = t.slice(5).trim();
            if (!payload || payload === '[DONE]') return;
            try {
              const j = JSON.parse(payload);
              if (j.usage) usage = j.usage;
              const d = j.choices && j.choices[0] && j.choices[0].delta;
              if (d) {
                if (d.reasoning_content) {
                  if (!ttft) ttft = Math.round(performance.now() - started);
                  reasoning += d.reasoning_content;
                  thinkWrap.innerHTML = `<details class="think-box" open><summary>思考过程</summary><div class="think-content">${esc(reasoning)}</div></details>`;
                  log.scrollTop = log.scrollHeight;
                }
                if (d.content) {
                  if (!ttft) ttft = Math.round(performance.now() - started);
                  acc += d.content;
                  textEl.innerHTML = mdRender(acc);
                  bindCodeCopies(textEl);
                  log.scrollTop = log.scrollHeight;
                }
              }
            } catch (e) { }
          });
        }
      }
    } else {
      const j = await res.json();
      ttft = Math.round(performance.now() - started);
      if (j.usage) usage = j.usage;
      const msgObj = j.choices && j.choices[0] && j.choices[0].message;
      if (msgObj) {
        reasoning = msgObj.reasoning_content || '';
        acc = msgObj.content || '';
      }
    }

    const ms = Math.round(performance.now() - started);
    textEl.classList.remove('typing');
    if (!acc && !reasoning) textEl.innerHTML = '<span class="muted">（空响应）</span>';
    const tokText = usage ? `${fmtNum(usage.total_tokens)} tokens` : '用量未知';
    const speed = usage && usage.completion_tokens && ms > 0 ? `${(usage.completion_tokens / (ms / 1000)).toFixed(1)} tok/s` : '';
    const metaHTML = [
      ttft ? `<span>首字 ${ttft} ms</span>` : '',
      `<span>总计 ${ms} ms</span>`,
      `<span>${tokText}</span>`,
      speed ? `<span>${speed}</span>` : '',
      `<span>${esc(S.play.model)}</span>`,
    ].filter(Boolean).join('');
    metaEl.innerHTML = metaHTML;
    $('#pg-usage').textContent = usage
      ? `本次 ${fmtNum(usage.prompt_tokens)} 输入 / ${fmtNum(usage.completion_tokens)} 输出`
      : `${ms} ms`;
    S.play.messages.push({ role: 'assistant', content: acc, reasoning, meta: metaHTML });
    pgRenderMessages();
  } catch (e) {
    textEl.classList.remove('typing');
    if (e.name === 'AbortError') {
      if (acc || reasoning) {
        S.play.messages.push({ role: 'assistant', content: acc, reasoning, meta: '<span>已手动停止</span>' });
        pgRenderMessages();
      } else {
        textEl.innerHTML = '<span class="muted">（已停止生成）</span>';
      }
    } else {
      textEl.innerHTML = `<span style="color:var(--err)">请求失败：${esc(e.message)}</span>`;
      metaEl.innerHTML = '';
    }
  } finally {
    S.play.busy = false;
    S.play.abortCtrl = null;
    sendBtn.disabled = false;
    stopBtn.classList.add('hidden');
    $('#pg-hint').textContent = S.play.stream ? '流式输出' : '非流式输出';
    log.scrollTop = log.scrollHeight;
  }
}

/* =========================================================
   14. 设置
   ========================================================= */
async function renderSettings() {
  const [r, health] = await Promise.all([
    api('/api/admin/settings'),
    fetch('/healthz').then(x => x.json()).catch(() => null),
  ]);
  S.settings = r.settings || {};
  const st = S.settings;
  const hours = Math.floor((r.uptime || 0) / 3600);
  const mins = Math.floor(((r.uptime || 0) % 3600) / 60);

  $('#view').innerHTML = `
    <div class="grid grid-even">
      <div>
        <div class="card">
          <div class="card-head"><h3>${icon('settings')}基础设置</h3><span class="aside">保存后立即生效</span></div>
          <div class="card-pad">
            <label class="field"><span>站点名称</span>
              <input id="set-site" value="${esc(st.site_name || 'AI Gateway')}" maxlength="40">
            </label>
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

        <div class="card mt">
          <div class="card-head"><h3>${icon('server')}网络与出站</h3><span class="aside">适用于所有上游请求</span></div>
          <div class="card-pad">
            <label class="field"><span>出站代理</span>
              <input id="set-proxy" value="${esc(st.proxy_url || '')}" placeholder="http://127.0.0.1:7890 或 socks5://...">
              <em class="hint">留空则读取系统环境变量 HTTP_PROXY / HTTPS_PROXY</em>
            </label>
            <button class="btn" id="save-proxy">保存代理</button>
          </div>
        </div>

        <div class="card mt">
          <div class="card-head">
            <h3>${icon('shield')}域名与自动 HTTPS 证书</h3>
            <span class="badge ${r.cert_status && r.cert_status.issued ? 'ok dot' : (r.cert_status && r.cert_status.enabled ? 'warn' : '')}" id="cert-badge">${r.cert_status && r.cert_status.issued ? '证书已签发' : (r.cert_status && r.cert_status.enabled ? '等待签发' : '未启用')}</span>
          </div>
          <div class="card-pad">
            <label class="field"><span>服务域名</span>
              <input id="set-domain" value="${esc(st.domain || '')}" placeholder="例如 gw.example.com（多个域名用逗号分隔）">
              <em class="hint">请先将域名 A/AAAA 记录解析到本机公网 IP，并放行 80 / 443 端口</em>
            </label>
            <div class="form-row-3">
              <label class="field"><span>通知邮箱（可选）</span>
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

      <div>
        <div class="card">
          <div class="card-head"><h3>${icon('shield')}修改密码</h3><span class="aside">其他设备会退出登录</span></div>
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
            <button class="btn" id="save-pw">更新密码</button>
          </div>
        </div>

        <div class="card mt">
          <div class="card-head"><h3>${icon('database')}数据与日志</h3></div>
          <div class="card-pad">
            <label class="field"><span>日志保留天数</span>
              <input id="set-retention" type="number" min="0" max="3650" value="${esc(st.log_retention_days || '30')}">
              <em class="hint">0 表示永久保留；过期日志会定期自动清理</em>
            </label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
              <button class="btn btn-sm" id="save-retention">保存</button>
              <button class="btn btn-sm" id="export-all">${icon('download')}导出全部日志</button>
              <button class="btn btn-sm" id="export-cfg">${icon('download')}导出配置 (JSON)</button>
              <button class="btn btn-sm" id="import-cfg">${icon('plus')}导入配置</button>
              <input type="file" id="import-cfg-file" accept=".json,application/json" class="hidden">
              <button class="btn btn-danger btn-sm" id="wipe-logs">${icon('trash')}清空日志</button>
            </div>
          </div>
        </div>

        <div class="card mt">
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
            <div class="callout" style="margin-top:14px">${icon('info')}<div>备份只需复制 <code>gateway.db</code> 一个文件，渠道、令牌与日志都在里面。</div></div>
          </div>
        </div>
      </div>
    </div>`;

  initPasswordToggles($('#view'));
  const adminSwitch = $('#set-admin-relay');
  adminSwitch.onclick = () => {
    const on = adminSwitch.getAttribute('aria-checked') !== 'true';
    adminSwitch.setAttribute('aria-checked', String(on));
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

  $('#save-proxy').onclick = async () => {
    const btn = $('#save-proxy');
    btn.disabled = true;
    try {
      await api('/api/admin/settings', { method: 'PUT', body: { proxy_url: $('#set-proxy').value.trim() } });
      toast('代理已更新', 'ok');
    } catch (e) {
      toast(e.message, 'err');
    }
    btn.disabled = false;
  };

  const httpsSwitch = $('#set-https-enabled');
  httpsSwitch.onclick = () => {
    const on = httpsSwitch.getAttribute('aria-checked') !== 'true';
    httpsSwitch.setAttribute('aria-checked', String(on));
  };

  const renderCertBox = (cs) => {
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
      <div class="kv-row"><span>证书目录</span><span class="mono">${esc(cs.cert_dir || '')}</span></div>
    `;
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
    if (res.settings && res.settings.domain !== undefined) {
      $('#set-domain').value = res.settings.domain;
    }
    renderCertBox(res.cert_status);
    return res;
  };

  $('#save-tls').onclick = async () => {
    const btn = $('#save-tls');
    btn.disabled = true;
    try {
      await saveTLS();
      toast('域名与 HTTPS 配置已保存', 'ok');
    } catch (e) {
      $('#tls-err').textContent = e.message;
    }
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
    } catch (e) {
      toast(e.message, 'err');
    }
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

/* =========================================================
   15. 启动
   ========================================================= */
boot();
