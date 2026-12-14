/* =========================================================
   Dashboard View
   ========================================================= */
import { $, $$, S, CH_TYPES, CH_COLORS, api, esc, fmtNum, ago, icon, go, copy, bindCommon } from './core.js';
import { mountAreaChart, sparkline, donutChart, trendChip } from './charts.js';
import { openLogDrawer } from './logs.js';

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
  return `curl ${origin}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-你的令牌" \\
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

function logStatusBadge(l) {
  if (l.status === 0 || l.status >= 500) return `<span class="badge err">${l.status || 'ERR'}</span>`;
  if (l.status >= 400) return `<span class="badge warn">${l.status}</span>`;
  return `<span class="badge ok">${l.status}</span>`;
}

export async function renderDashboard(silent = false) {
  const [st, logsRes] = await Promise.all([
    api('/api/admin/stats'),
    api('/api/admin/logs?page=1&size=6').catch(() => ({ items: [] })),
  ]);
  S.stats = st;
  const recentLogs = logsRes.items || [];
  const t = st.today, y = st.yesterday;
  const rate = t.requests ? ((t.requests - t.errors) / t.requests) * 100 : null;
  const yRate = y.requests ? ((y.requests - y.errors) / y.requests) * 100 : null;

  const actions = $('#topbar-actions');
  if (actions && !silent) {
    actions.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;font-size:12.2px;color:var(--muted)">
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
          renderDashboard(true).catch(() => {});
        }, 30000);
      }
    };
  }

  const tips = [];
  if (!st.channel_count) {
    tips.push(`<div class="callout warn">${icon('alert')}<div>还没有配置渠道，先去 <a href="#" data-goto="channels">渠道管理</a> 接入一个上游 API。</div></div>`);
  }
  if (!st.token_count) {
    tips.push(`<div class="callout">${icon('info')}<div>还没有调用令牌，去 <a href="#" data-goto="tokens">调用令牌</a> 生成一个 <code>sk-</code> 开头的 Key。</div></div>`);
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
          <span>累计 ${fmtNum(st.total.requests)} 次</span>
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <div class="kpi-label"><span class="kpi-icon blue">${icon('cpu')}</span>今日 Token</div>
          ${sparkline(sparkTok, 'var(--accent-2)')}
        </div>
        <div class="kpi-value">${fmtNum(t.tokens)}</div>
        <div class="kpi-foot">
          ${trendChip(t.tokens, y.tokens)}
          <span>累计 ${fmtNum(st.total.tokens)}</span>
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <div class="kpi-label"><span class="kpi-icon">${icon('shield')}</span>成功率</div>
        </div>
        <div class="kpi-value">${rate === null ? '—' : rate.toFixed(1)}${rate === null ? '' : '<small>%</small>'}</div>
        <div class="kpi-foot">
          ${rate === null ? '<span class="trend flat">—</span>' : trendChip(rate, yRate)}
          <span>失败 ${fmtNum(t.errors)} 次</span>
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <div class="kpi-label"><span class="kpi-icon warn">${icon('clock')}</span>平均延迟</div>
        </div>
        <div class="kpi-value">${t.avg_latency || 0}<small>ms</small></div>
        <div class="kpi-foot">
          ${trendChip(t.avg_latency, y.avg_latency, true)}
          <span>${st.channel_enabled}/${st.channel_count} 渠道在线</span>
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
            const cls = !h.enabled ? 'off' : (h.cooling_down || h.last_error || errRate > 50 ? 'err' : '');
            return `<div class="health-item clickable" data-health-ch="${h.id}" title="点击查看该渠道日志">
              <i class="health-dot ${cls}"></i>
              <div class="health-name">${esc(h.name)}${h.cooling_down ? ' <span class="badge warn" style="font-size:10.5px;padding:0 5px">冷却中</span>' : ''}<small>${esc(CH_TYPES[h.type] || h.type)} · ${ago(h.last_used_at)}</small></div>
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
          <h3>${icon('list')}全部日志</h3>
          <a href="#" class="aside" data-goto="logs">查看完整日志</a>
        </div>
        ${recentLogs.length ? `<div class="err-list">
          ${recentLogs.map(l => `<div class="err-item" data-log="${l.id}">
            <div class="err-top">
              ${logStatusBadge(l)}
              <span class="model">${esc(l.model || '—')}</span>
              <span class="time">${ago(l.created_at)}</span>
            </div>
            <div class="err-msg" title="${esc(l.error || '')}">${l.error
              ? `<span style="color:var(--err)">${esc(l.error)}</span>`
              : `${esc(l.channel_name || '—')} · ${esc(l.token_name || '—')} · ${fmtNum(l.total_tokens)} tok · ${l.latency_ms}ms`}</div>
          </div>`).join('')}
        </div>` : `<div class="empty-sm">暂无调用日志</div>`}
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
          <span class="mono" style="background:var(--surface-3);padding:5px 10px;border-radius:7px;border:1px solid var(--line)">${esc(location.origin)}/v1</span>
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

  mountAreaChart($('#chart-24h'), series, { height: 220, metric: S.dashMetric });
  bindCommon();
  $$('[data-drange]').forEach(b => b.onclick = () => { S.dashRange = b.dataset.drange; renderDashboard(true); });
  $$('[data-dmetric]').forEach(b => b.onclick = () => { S.dashMetric = b.dataset.dmetric; renderDashboard(true); });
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
      const item = recentLogs.find(x => String(x.id) === el.dataset.log);
      if (item) openLogDrawer(item);
    };
  });
  $$('[data-health-ch]').forEach(el => {
    el.onclick = () => { S.logs.channel_id = String(el.dataset.healthCh); S.logs.page = 1; go('logs', true); };
  });
  $$('[data-dash-model]').forEach(el => {
    el.onclick = () => { S.logs.model = el.dataset.dashModel; S.logs.page = 1; go('logs', true); };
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
    el.onclick = () => { S.logs.q = el.dataset.dashTkname; S.logs.page = 1; go('logs', true); };
  });
}
