/* =========================================================
   Tokens View & Token Modal
   ========================================================= */
import {
  $, $$, S, api, esc, fmtNum, fmtTime, ago, toLocalInput, icon, go, toast, copy,
  openModal, confirmDialog,
} from './core.js';

function maskKey(k) {
  if (!k) return '—';
  if (k.length <= 12) return k.slice(0, 4) + '••••';
  return k.slice(0, 7) + '••••••' + k.slice(-4);
}

function tokenAbnormal(t) {
  return !t.enabled || (t.expires_at && t.expires_at < Date.now()) || (t.quota > 0 && t.used_quota >= t.quota);
}

function tokenBadge(t) {
  if (!t.enabled) return '<span class="badge">已禁用</span>';
  if (t.expires_at && t.expires_at < Date.now()) return '<span class="badge err dot">已过期</span>';
  if (t.quota > 0 && t.used_quota >= t.quota) return '<span class="badge warn dot">额度用尽</span>';
  return '<span class="badge ok dot">可用</span>';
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
        <div class="num" style="font-size:12.2px">${fmtNum(t.used_quota)} <span class="muted">/ ${t.quota > 0 ? fmtNum(t.quota) : '∞'}</span></div>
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

function showKeyDialog(t) {
  const snippet = `curl ${location.origin}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${t.key}" \\
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"你好"}]}'`;
  openModal({
    title: '令牌创建成功',
    body: `
      <div class="callout">${icon('info')}<div>请立即复制保存。密钥随时可在列表中查看，但切勿提交到代码仓库。</div></div>
      <label class="field" style="margin-top:12px"><span>API Key</span>
        <input value="${esc(t.key)}" readonly onclick="this.select()" class="mono">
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

export function tokenModal(t) {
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

export async function renderTokens() {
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
        <span style="font-size:12px;color:var(--muted)">共 ${S.tokens.length} 个令牌</span>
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
