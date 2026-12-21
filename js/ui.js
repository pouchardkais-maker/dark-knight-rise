// Petits outils d'interface : création d'éléments, fenêtres, messages.

export const BAT_PATH = 'M0,-6 L5,-25 L9,-10 Q14,-13 22,-12 Q64,-30 114,-2 Q100,-6 92,-2 Q86,6 84,14 Q74,2 64,4 Q56,10 50,22 Q42,6 30,8 Q22,14 18,28 Q8,26 0,38 Q-8,26 -18,28 Q-22,14 -30,8 Q-42,6 -50,22 Q-56,10 -64,4 Q-74,2 -84,14 Q-86,6 -92,-2 Q-100,-6 -114,-2 Q-64,-30 -22,-12 Q-14,-13 -9,-10 L-5,-25 Z';

/** Chauve souris maison (dessin original). */
export function batSvg(cls = 'bat') {
  const span = document.createElement('span');
  span.className = cls;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="-118 -30 236 72"><path d="${BAT_PATH}"/></svg>`;
  return span;
}

/** Animation de fin de séance : battement d'ailes. */
export function wingsCelebration(text = 'Séance terminée') {
  const el = h('div', { class: 'celebrate' },
    h('div', { class: 'celebrate-halo' }),
    batSvg('celebrate-bat'),
    h('div', { class: 'celebrate-text' }, text));
  document.body.append(el);
  setTimeout(() => el.classList.add('out'), 1500);
  setTimeout(() => el.remove(), 2000);
  el.addEventListener('click', () => el.remove());
}

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function svgIcon(name) {
  const paths = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
    history: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    chart: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="m7 15 4-5 3 3 5-6"/>',
    scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9.5a4 4 0 0 1 6 0"/><path d="m12 12 1.5-2.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8.5 20h7"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
    up: '<path d="m6 14 6-6 6 6"/>',
    down: '<path d="m6 10 6 6 6-6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5H7Z"/>',
    cloudOff: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5H7Z"/><path d="M4 4l16 16"/>',
  };
  const span = document.createElement('span');
  span.className = 'icon';
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
  return span;
}

/* ---------- Fenêtre du bas (sheet) ---------- */

export function sheet(title, content, { onClose } = {}) {
  const backdrop = h('div', { class: 'sheet-backdrop' });
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'sheet-head' },
      h('h3', null, title),
      h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: () => close() }, svgIcon('close')),
    ),
    h('div', { class: 'sheet-body' }, content),
  );
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  backdrop.append(panel);
  document.body.append(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('open'));
  function close() {
    backdrop.classList.remove('open');
    setTimeout(() => { backdrop.remove(); document.dispatchEvent(new Event('sheetclosed')); }, 200);
    onClose && onClose();
  }
  return { close, panel };
}

export function confirmBox(message, { ok = 'Confirmer', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const s = sheet('Confirmation', [
      h('p', { class: 'muted' }, message),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn ghost grow', onclick: () => finish(false) }, 'Annuler'),
        h('button', { class: `btn grow ${danger ? 'danger' : 'primary'}`, onclick: () => finish(true) }, ok),
      ),
    ], { onClose: () => { if (!done) { done = true; resolve(false); } } });
    function finish(v) { done = true; s.close(); resolve(v); }
  });
}

/** Liste d'actions (menu) */
export function actionSheet(title, actions) {
  const s = sheet(title, h('div', { class: 'action-list' },
    actions.map((a) => h('button', {
      class: `action ${a.danger ? 'danger' : ''}`,
      onclick: () => { s.close(); a.run(); },
    }, a.icon ? svgIcon(a.icon) : null, a.label)),
  ));
  return s;
}

let toastTimer;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status' });
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

export function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input, hint ? h('span', { class: 'hint' }, hint) : null);
}

export function empty(text, sub) {
  return h('div', { class: 'empty' }, svgIcon('moon'), h('p', null, text), sub ? h('p', { class: 'muted small' }, sub) : null);
}
