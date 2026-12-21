// Graphique en ligne simple (SVG), une seule série, avec infobulle au toucher.

import { h } from './ui.js';
import { parseISO, fmtDate } from './stats.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  return el;
};

function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => span / st <= count) || 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

/**
 * points: [{ date: 'YYYY-MM-DD', y: number, detail?: string }]
 */
export function lineChart(points, { unit = '', label = '', height = 170, format = (v) => v.toLocaleString('fr-FR') } = {}) {
  const wrap = h('div', { class: 'chart' });
  if (label) wrap.append(h('div', { class: 'chart-title' }, label));
  if (points.length === 0) {
    wrap.append(h('p', { class: 'muted small' }, 'Pas encore de données.'));
    return wrap;
  }
  const W = 340, H = height, padL = 36, padR = 12, padT = 12, padB = 24;
  const xs = points.map((p) => parseISO(p.date).getTime());
  const ys = points.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 86400000 * 3; x1 += 86400000 * 3; }
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys));
  const y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const X = (t) => padL + ((t - x0) / (x1 - x0)) * (W - padL - padR);
  const Y = (v) => padT + (1 - (v - y0) / (y1 - y0 || 1)) * (H - padT - padB);

  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': label });
  for (const t of ticks) {
    svg.append(s('line', { x1: padL, x2: W - padR, y1: Y(t), y2: Y(t), class: 'grid' }));
    const tx = s('text', { x: padL - 6, y: Y(t) + 3.5, class: 'axis', 'text-anchor': 'end' });
    tx.textContent = format(t);
    svg.append(tx);
  }
  // Étiquettes de dates : première et dernière
  const dl = (p, anchor) => {
    const tx = s('text', { x: X(parseISO(p.date).getTime()), y: H - 6, class: 'axis', 'text-anchor': anchor });
    tx.textContent = fmtDate(p.date);
    svg.append(tx);
  };
  dl(points[0], 'start');
  if (points.length > 1) dl(points[points.length - 1], 'end');

  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  svg.append(s('path', { d, class: 'line' }));
  const showDots = points.length <= 40;
  if (showDots) points.forEach((p, i) => svg.append(s('circle', { cx: X(xs[i]), cy: Y(p.y), r: 3.2, class: 'dot' })));

  const cross = s('line', { y1: padT, y2: H - padB, class: 'cross', visibility: 'hidden' });
  const focus = s('circle', { r: 5, class: 'focus', visibility: 'hidden' });
  svg.append(cross, focus);
  const tip = h('div', { class: 'chart-tip' });
  wrap.append(svg, tip);

  const move = (ev) => {
    const rect = svg.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * W;
    let best = 0;
    xs.forEach((t, i) => { if (Math.abs(X(t) - cx) < Math.abs(X(xs[best]) - cx)) best = i; });
    const p = points[best];
    const px = X(xs[best]), py = Y(p.y);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    focus.setAttribute('cx', px); focus.setAttribute('cy', py); focus.setAttribute('visibility', 'visible');
    tip.innerHTML = '';
    tip.append(h('strong', null, `${format(p.y)}${unit ? ' ' + unit : ''}`), h('span', null, fmtDate(p.date)));
    if (p.detail) tip.append(h('span', { class: 'muted' }, p.detail));
    tip.classList.add('show');
    const left = (px / W) * rect.width;
    tip.style.left = `${Math.min(Math.max(left, 60), rect.width - 60)}px`;
  };
  const leave = () => {
    cross.setAttribute('visibility', 'hidden');
    focus.setAttribute('visibility', 'hidden');
    tip.classList.remove('show');
  };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', leave);
  return wrap;
}
