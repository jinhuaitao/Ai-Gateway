/* =========================================================
   Charts: SVG Area Chart, Sparkline, Donut, Trend Chip
   ========================================================= */
import { esc, fmtNum, icon } from './core.js';
import { CH_COLORS } from './core.js';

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

function niceMax(v) {
  if (v <= 4) return 4;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * exp;
}

let chartSeq = 0;

export function mountAreaChart(el, data, opts = {}) {
  if (!el) return;
  const metric = opts.metric === 'tokens' ? 'tokens' : 'requests';
  const W = 780, H = opts.height || 220, padL = 44, padR = 16, padT = 16, padB = 28;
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
  const strokeCol = metric === 'tokens' ? 'var(--accent-2)' : 'var(--accent)';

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
      errDots += `<circle cx="${X(i).toFixed(1)}" cy="${(padT + innerH - 3).toFixed(1)}" r="2.8" fill="var(--err)" opacity=".9"/>`;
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
    tip.style.left = Math.min(Math.max(66, svg.offsetLeft + px), r.width - 66) + 'px';
    tip.style.top = (svg.offsetTop + py - 12) + 'px';
    tip.style.opacity = '1';
  });
  svg.addEventListener('mouseleave', () => {
    tip.style.opacity = '0';
    cursor.setAttribute('opacity', '0');
    dot.setAttribute('opacity', '0');
  });
}

export function sparkline(values, color = 'var(--accent)') {
  const W = 72, H = 24, max = Math.max(1, ...values), n = values.length;
  if (!n) return '';
  const pts = values.map((v, i) => [n <= 1 ? W / 2 : i * W / (n - 1), H - 2 - (v / max) * (H - 6)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" fill="none" aria-hidden="true">
    <path d="${d} L${W},${H} L0,${H} Z" fill="${color}" opacity=".12"/>
    <path d="${d}" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

export function donutChart(items, total) {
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

export function trendChip(cur, prev, invert = false) {
  if (!prev && !cur) return `<span class="trend flat">—</span>`;
  if (!prev) return `<span class="trend flat">—</span>`;
  const pct = ((cur - prev) / prev) * 100;
  const up = pct >= 0;
  const good = invert ? !up : up;
  const cls = Math.abs(pct) < 0.05 ? 'flat' : good ? 'up' : 'down';
  return `<span class="trend ${cls}">${icon(up ? 'up' : 'down')}${Math.abs(pct).toFixed(Math.abs(pct) >= 10 ? 0 : 1)}%</span>`;
}
