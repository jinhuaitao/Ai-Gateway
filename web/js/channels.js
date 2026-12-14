/* =========================================================
   Channels View, Channel Modal, Route Simulator
   ========================================================= */
import {
  $, $$, S, CH_TYPES, api, esc, fmtNum, ago, icon, go, toast,
  openModal, confirmDialog, openPickMenu, pickCtx,
} from './core.js';

function channelBadge(ch, cooling = false) {
  if (!ch.enabled) return '<span class="badge">已停用</span>';
  if (cooling) return `<span class="badge warn dot" title="${esc(ch.last_error || '连续失败触发临时冷却，稍后自动恢复')}">冷却中</span>`;
  if (ch.last_error) return `<span class="badge err dot" title="${esc(ch.last_error)}">异常</span>`;
  return '<span class="badge ok dot">正常</span>';
}

function keyCount(ch) {
  const s = (ch.api_key || '').trim();
  return s ? s.split(/[\n,;]+/).map(x => x.trim()).filter(Boolean).length : 0;
}

function channelModels(ch) {
  const set = new Set();
  (ch.models || '').split(',').map(s => s.trim()).filter(Boolean).forEach(m => set.add(m));
  try {
    Object.keys(JSON.parse(ch.model_mapping || '{}') || {}).forEach(m => { if (m) set.add(m); });
  } catch (e) {}
  return Array.from(set);
}

function modelChips(ch) {
  const list = (ch.models || '').split(',').map(s => s.trim()).filter(Boolean);
  let maps = [];
  try { maps = Object.entries(JSON.parse(ch.model_mapping || '{}') || {}); } catch (e) {}
  if (!list.length && !maps.length) return '<span class="muted">全部模型</span>';
  const chips = [
    ...maps.map(([k, v]) => `<span class="chip map" title="映射：${esc(k)} → ${esc(v)}">${esc(k)} → ${esc(v)}</span>`),
    ...list.map(m => `<span class="chip">${esc(m)}</span>`),
  ];
  const shown = chips.slice(0, 3);
  if (chips.length > 3) shown.push(`<span class="chip more">+${chips.length - 3}</span>`);
  return `<div class="model-chips">${shown.join('')}</div>`;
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
      <td class="mono" style="max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(ch.base_url)}">${esc(ch.base_url)}</td>
      <td>${modelChips(ch)}</td>
      <td class="num">${ch.priority} <span class="muted">/</span> ${ch.weight}</td>
      <td class="num">${fmtNum(h.requests)}${h.errors ? ` <span style="color:var(--err)">· ${h.errors} 失败</span>` : ''}</td>
      <td>${channelBadge(ch, !!h.cooling_down)}</td>
      <td>
        <div class="actions">
          ${h.cooling_down ? `<button class="btn btn-ghost btn-sm" data-reset-cool="${ch.id}" title="解除冷却">${icon('refresh')}</button>` : ''}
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
  $$('[data-reset-cool]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try {
      await api(`/api/admin/channels/${b.dataset.resetCool}/reset-cooldown`, { method: 'POST' });
      toast('已解除渠道冷却', 'ok');
      go('channels');
    } catch (e) {
      toast(e.message, 'err');
      b.disabled = false;
    }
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

export async function testAllChannels() {
  const btn = $('#test-all');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${icon('refresh')}检测中...`;
  }
  try {
    const r = await api('/api/admin/channels/test-all', { method: 'POST' });
    toast(`检测完成：${r.ok_count}/${r.total} 个渠道正常`, r.ok_count === r.total ? 'ok' : 'err');
    go('channels');
  } catch (e) {
    toast(e.message, 'err');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${icon('zap')}全部检测`;
    }
  }
}

export function openRouteTestModal() {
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

export function channelModal(ch, forceNew = false) {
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
      <em class="hint">支持多 Key（换行或逗号分隔）：按顺序轮换分摊，遇到 401/403/429 自动切换下一个 Key。</em>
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
        <button type="button" class="btn btn-sm" id="mm-add">${icon('plus')}添加映射</button>
        <button type="button" class="btn btn-sm" id="mm-fetch">${icon('download')}从上游获取模型</button>
        <span class="mm-fetch-state" id="mm-fetch-state"></span>
      </div>
      <em class="hint">左边填客户端请求模型名，右边填上游实际模型名。不填映射时默认支持全部模型。</em>
      <em class="hint" id="mm-derived" style="color:var(--accent)"></em>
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
          <em class="hint">映射左侧名称会自动计入支持列表；需通配符（如 <code>gpt-*</code>）时在此填写。</em>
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
    <div class="form-error" data-err style="margin-top:12px"></div>`;

  openModal({
    title: isNew ? '添加渠道' : '编辑渠道',
    body,
    wide: true,
    footer: `<button class="btn" type="button" id="ch-probe" style="margin-right:auto">${icon('zap')}测试连接</button><button class="btn" data-cancel>取消</button><button class="btn btn-primary" data-save>${isNew ? '创建' : '保存'}</button>`,
    onMount(el, close) {
      let enabled = ch.enabled;
      const sw = $('#ch-enabled', el);
      sw.onclick = () => { enabled = !enabled; sw.setAttribute('aria-checked', String(enabled)); };

      const typeSel = el.querySelector('[name=type]');
      const azureField = el.querySelector('.azure-field');
      const syncType = () => { azureField.style.display = typeSel.value === 'azure' ? '' : 'none'; };
      typeSel.addEventListener('change', syncType);
      syncType();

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
      try { ehPreset = Object.entries(JSON.parse(ch.extra_headers || '{}') || {}); } catch (e) {}
      if (ehPreset.length) ehPreset.forEach(([k, v]) => addEHRow(k, String(v)));
      else addEHRow();
      $('#eh-add', el).onclick = () => { addEHRow().querySelector('.eh-k').focus(); };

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

      const adv = el.querySelector('details.adv');
      const advState = $('#adv-state', el);
      if (el.querySelector('[name=models]').value.trim() || el.querySelector('[name=extra_headers]').value.trim()) {
        adv.open = true;
        advState.textContent = '已配置';
      }

      const mmBox = $('#mm-rows', el);
      const derivedEl = $('#mm-derived', el);
      const updateDerived = () => {
        const names = Array.from(mmBox.children).map(r => r.querySelector('.mm-from').value.trim()).filter(Boolean);
        derivedEl.textContent = names.length ? `✓ 这些名字会自动算作本渠道支持的模型：${names.join('、')}` : '';
      };

      const fetchBtn = $('#mm-fetch', el);
      const fetchState = $('#mm-fetch-state', el);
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
            body: { type: g('type').value, base_url: baseURL, api_key: key, api_version: g('api_version').value.trim() },
          });
          const list = r.items || [];
          pickCtx.upstreamModels = list;
          el.querySelectorAll('.mm-to').forEach(inp => {
            inp.placeholder = list.length ? '点右侧箭头选择上游模型' : '上游模型名，如 gpt-4o-2024-08-06';
          });
          fetchState.textContent = list.length ? `已获取 ${list.length} 个模型，点右侧箭头选择` : '上游没有返回模型列表，可手动填写';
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
        row.querySelector('.mm-pick').onclick = async e => {
          e.preventDefault();
          if (!pickCtx.upstreamModels.length) await doFetch(true);
          openPickMenu(toInput, pickCtx.upstreamModels, { focus: true, filter: false });
        };
        row.querySelector('.mm-del').onclick = () => {
          row.remove();
          if (!mmBox.children.length) addMMRow();
          updateDerived();
        };
        toInput.addEventListener('focus', () => {
          if (pickCtx.muteUntil > Date.now()) return;
          if (pickCtx.menuEl && pickCtx.state && pickCtx.state.input === toInput) return;
          if (pickCtx.upstreamModels.length) openPickMenu(toInput, pickCtx.upstreamModels, { silent: true, filter: false });
        });
        toInput.addEventListener('click', () => {
          if (!pickCtx.menuEl && pickCtx.upstreamModels.length) openPickMenu(toInput, pickCtx.upstreamModels, { silent: true, filter: false });
        });
        toInput.addEventListener('input', () => {
          if (pickCtx.muteUntil > Date.now()) return;
          if (pickCtx.upstreamModels.length) openPickMenu(toInput, pickCtx.upstreamModels, { silent: true });
        });
        row.querySelectorAll('input').forEach(inp => {
          inp.addEventListener('keydown', e => {
            if (e.key !== 'Enter' || pickCtx.menuEl) return;
            e.preventDefault();
            if (row === mmBox.lastElementChild) addMMRow();
          });
        });
        mmBox.appendChild(row);
        return row;
      };

      let preset = [];
      try { preset = Object.entries(JSON.parse(ch.model_mapping || '{}') || {}); } catch (e) {}
      if (preset.length) preset.forEach(([k, v]) => addMMRow(k, String(v)));
      else addMMRow();
      mmBox.addEventListener('input', updateDerived);
      updateDerived();
      $('#mm-add', el).onclick = () => { addMMRow().querySelector('.mm-from').focus(); updateDerived(); };

      if (ch.base_url && ch.api_key) setTimeout(() => doFetch(true), 250);

      $('[data-cancel]', el).onclick = close;
      $('[data-save]', el).onclick = async () => {
        const g = n => el.querySelector(`[name=${n}]`);
        syncEH();
        const out = {};
        let bad = '', badRow = null;
        Array.from(mmBox.children).forEach((row, i) => {
          const from = row.querySelector('.mm-from').value.trim();
          const to = row.querySelector('.mm-to').value.trim();
          if (!from && !to) return;
          if (!from || !to) {
            if (!bad) { bad = `第 ${i + 1} 条映射只填了一半：左右两边都要填，或整行留空`; badRow = row; }
            return;
          }
          out[from] = to;
        });
        $$('.mm-row', el).forEach(r => r.classList.remove('err'));
        if (bad) {
          if (badRow) {
            badRow.classList.add('err');
            (badRow.querySelector('.mm-from').value.trim() ? badRow.querySelector('.mm-to') : badRow.querySelector('.mm-from')).focus();
          }
          return ($('[data-err]', el).textContent = bad);
        }
        const payload = {
          name: g('name').value.trim(),
          type: g('type').value,
          base_url: g('base_url').value.trim(),
          api_key: g('api_key').value.trim(),
          api_version: g('api_version').value.trim(),
          models: g('models').value.trim(),
          model_mapping: out,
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

export async function renderChannels() {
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
      <p>添加一个上游 API（OpenAI、Azure、Claude 或任意兼容服务），中转站才能开始工作。</p>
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
        <span style="font-size:12px;color:var(--muted)">优先级高者优先，同级按权重分摊</span>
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
