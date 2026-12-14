/* =========================================================
   AI Gateway Console · Main Entry & Router
   ========================================================= */
import {
  $, $$, S, CH_TYPES, NAV, PAGE_META, VALID_PAGES,
  api, esc, icon, currentTheme, applyTheme, toggleTheme,
  toast, initPasswordToggles, registerRouter, skeletonView,
} from './js/core.js';
import { renderDashboard } from './js/dashboard.js';
import { renderChannels, channelModal, testAllChannels } from './js/channels.js';
import { renderTokens, tokenModal } from './js/tokens.js';
import { renderLogs } from './js/logs.js';
import { renderPlayground } from './js/playground.js';
import { renderSettings } from './js/settings.js';

function closeMobileSidebar() {
  $('#sidebar')?.classList.remove('open');
  $('#sidebar-backdrop')?.classList.remove('open');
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
      run: () => toggleTheme(() => {
        if (S.page === 'dashboard' && S.stats) renderDashboard(true).catch(() => {});
      }),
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

  const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const runIdx = idx => {
    const it = filtered[idx];
    if (!it) return;
    close();
    it.run();
  };

  const renderList = () => {
    const q = input.value.trim().toLowerCase();
    filtered = q ? items.filter(it => (it.title + ' ' + it.sub + ' ' + it.kw).toLowerCase().includes(q)) : items;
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
    $$('.cmd-item', listEl).forEach(btn => { btn.onclick = () => runIdx(Number(btn.dataset.cidx)); });
    const activeEl = $('.cmd-item.active', listEl);
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  };

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (filtered.length) { activeIdx = (activeIdx + 1) % filtered.length; renderList(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (filtered.length) { activeIdx = (activeIdx - 1 + filtered.length) % filtered.length; renderList(); } }
    else if (e.key === 'Enter') { e.preventDefault(); runIdx(activeIdx); }
  };

  overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
  input.addEventListener('input', () => { activeIdx = 0; renderList(); });
  document.addEventListener('keydown', onKey);
  renderList();
  input.focus();
}

function pageFromHash() {
  const p = (location.hash || '').replace(/^#\/?/, '').split(/[?/]/)[0];
  return VALID_PAGES.includes(p) ? p : 'dashboard';
}

async function go(page, push = false) {
  if (!VALID_PAGES.includes(page)) page = 'dashboard';
  S.page = page;
  closeMobileSidebar();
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

registerRouter(go);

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
  $('#theme-btn').onclick = () => toggleTheme(() => {
    if (S.page === 'dashboard' && S.stats) renderDashboard(true).catch(() => {});
  });
  $('#logout').innerHTML = icon('logout');
  $('#logout').onclick = async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) {}
    location.reload();
  };
  $('#mobile-menu-btn').onclick = () => {
    $('#sidebar').classList.toggle('open');
    $('#sidebar-backdrop').classList.toggle('open');
  };
  $('#sidebar-backdrop').onclick = closeMobileSidebar;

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

window.addEventListener('popstate', () => {
  if ($('#app').classList.contains('hidden')) return;
  const page = pageFromHash();
  if (page !== S.page) go(page);
});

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

boot();
