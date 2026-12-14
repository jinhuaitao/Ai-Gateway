/* =========================================================
   Playground Studio View
   ========================================================= */
import { $, $$, S, api, esc, fmtNum, icon, toast, copy, mdRender, bindCommon } from './core.js';

const PG_PRESETS = [
  ['自我介绍', '请用三句话简洁介绍一下你自己。'],
  ['写段 Python', '写一个 Python 快速排序函数，并附带简要注释。'],
  ['JSON 输出', '请只返回一个包含 name、version、features(数组) 三个字段的合法 JSON 示例。'],
];

function pgTokenKey() {
  const t = S.tokens.find(x => String(x.id) === String(S.play.tokenId));
  return t ? t.key : '';
}

async function loadModels() {
  const sel = $('#pg-model');
  if (!sel) return;
  sel.innerHTML = '<option value="">加载中...</option>';
  try {
    const key = pgTokenKey();
    const res = await fetch('/v1/models', key ? { headers: { Authorization: 'Bearer ' + key } } : {});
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
    log.innerHTML = `<div class="empty" style="padding:48px 20px">
      <div class="icon">${icon('sparkles')}</div>
      <h4>发一条消息试试</h4>
      <p>请求会经过渠道选择、配额校验与用量统计，与线上调用完全一致。</p>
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
      headers: Object.assign({ 'Content-Type': 'application/json' }, pgTokenKey() ? { Authorization: 'Bearer ' + pgTokenKey() } : {}),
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
      } catch (e) {}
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
            } catch (e) {}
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

export async function renderPlayground() {
  const [{ items: tokens }, { items: channels }] = await Promise.all([
    api('/api/admin/tokens'),
    api('/api/admin/channels'),
  ]);
  S.tokens = tokens || [];
  const enabledTokens = S.tokens.filter(t => t.enabled);

  $('#topbar-actions').innerHTML = `
    <button class="btn btn-sm" id="pg-curl">${icon('code')}复制 cURL</button>
    <button class="btn btn-sm" id="pg-export">${icon('download')}导出对话</button>
    <button class="btn btn-sm" id="pg-clear">${icon('trash')}清空对话</button>`;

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
          <div class="card-head"><h3>${icon('settings')}对话参数</h3></div>
          <div class="card-pad">
            <label class="field"><span>调用令牌</span>
              <select id="pg-token">
                ${enabledTokens.map(t => `<option value="${t.id}" ${String(t.id) === String(S.play.tokenId) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
              </select>
            </label>
            <label class="field"><span>模型</span>
              <select id="pg-model"><option value="">加载中...</option></select>
            </label>
            <div class="field"><span>系统提示 <em class="opt">可选</em></span>
              <textarea id="pg-system" placeholder="你是一个简洁的助手">${esc(S.play.system)}</textarea>
              <div class="preset-chips">
                <button type="button" class="preset-chip" data-sys-preset="你是一个简洁、准确的 AI 助手。">通用助手</button>
                <button type="button" class="preset-chip" data-sys-preset="你是一位资深工程师，请审查代码中的潜在 Bug、性能问题与安全隐患，并给出改进示例。">代码审查</button>
                <button type="button" class="preset-chip" data-sys-preset="你是一位专业翻译，请将用户输入地道、流畅地翻译为中/英文，保留专业术语。">翻译专家</button>
                <button type="button" class="preset-chip" data-sys-preset="请严格以合法 JSON 格式输出结果，不要包含多余的 Markdown 解释文字。">JSON 输出</button>
              </div>
            </div>
            <label class="field"><span>温度 <b id="pg-temp-val" style="color:var(--ink)">${S.play.temperature}</b></span>
              <input id="pg-temp" type="range" min="0" max="2" step="0.1" value="${S.play.temperature}" style="width:100%;accent-color:var(--accent)">
            </label>
            <label class="field"><span>最大 Token</span>
              <input id="pg-maxtok" type="number" min="1" max="128000" value="${S.play.maxTokens}">
            </label>
            <label style="display:flex;align-items:center;gap:9px;font-size:13px;color:var(--ink-2);cursor:pointer;margin-bottom:14px">
              <button type="button" class="switch" id="pg-stream" aria-checked="${S.play.stream}"></button>
              流式输出（SSE）
            </label>
            <div class="callout" style="font-size:12px;margin-bottom:0">${icon('info')}<div>请求会真实消耗令牌额度，走完整的网关链路。</div></div>
          </div>
        </div>
      </div>

      <div class="card pg-main">
        <div class="card-head">
          <h3>${icon('terminal')}对话工作区</h3>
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
  $('#pg-stop').onclick = () => { if (S.play.abortCtrl) S.play.abortCtrl.abort(); };
  $('#pg-send').onclick = () => pgSend();
  $('#pg-input').onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); pgSend(); }
  };

  pgRenderMessages();
  await loadModels();
}
