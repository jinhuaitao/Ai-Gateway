/* =========================================================
   Logs View & Slide-over Detail Drawer
   ========================================================= */
import { $, $$, S, api, esc, fmtNum, fmtTime, rangeFrom, icon, go, openDrawer, copy } from './core.js';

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

export function openLogDrawer(l) {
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
        <dt>总耗时</dt><dd class="num">${l.latency_ms} ms${l.first_byte_ms > 0 ? ` · 首字 ${l.first_byte_ms} ms` : ''}</dd>
        <dt>流式</dt><dd>${l.stream ? '是' : '否'}${l.retries > 0 ? ` · 重试 ${l.retries} 次` : ''}</dd>
        <dt>客户端 IP</dt><dd class="mono">${esc(l.client_ip || '—')}</dd>
      </dl>
      ${l.first_byte_ms > 0 && l.latency_ms > 0 ? `
        <div class="latency-bar">
          <div class="latency-ttft" style="width:${ttftPct.toFixed(1)}%"></div>
          <div class="latency-gen" style="width:${(100 - ttftPct).toFixed(1)}%"></div>
        </div>
        <div class="latency-legend">
          <span><i style="background:var(--accent)"></i>首字等待 ${ttftMs}ms</span>
          <span><i style="background:var(--accent-2)"></i>生成传输 ${genMs}ms</span>
        </div>` : ''}

      <div class="section-title">路由信息</div>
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

      <div class="section-title">Token 用量</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
        ${[['输入', l.prompt_tokens], ['输出', l.completion_tokens], ['合计', l.total_tokens]].map(([k, v]) => `
          <div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px">
            <div style="font-size:11.5px;color:var(--muted)">${k}</div>
            <div class="num" style="font-size:17px;font-weight:640">${fmtNum(v)}</div>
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

export async function renderLogs(silent = false) {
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
      <div style="display:flex;align-items:center;gap:8px;font-size:12.2px;color:var(--muted)">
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
          renderLogs(true).catch(() => {});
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
            ${S.logItems.length ? S.logItems.map(l => `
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
