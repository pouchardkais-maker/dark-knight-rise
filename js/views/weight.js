import * as store from '../store.js';
import { h, sheet, field, confirmBox, toast, empty } from '../ui.js';
import * as st from '../stats.js';
import { lineChart } from '../charts.js';

let range = 90;

export function renderWeight() {
  const entries = store.all('body_weights').sort((a, b) => a.date.localeCompare(b.date));
  const view = h('div', { class: 'stack' });

  const date = h('input', { type: 'date', value: st.todayISO(), required: true });
  const kg = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'ex. 78,4', required: true });
  view.append(h('form', { class: 'card stack', onsubmit: (e) => {
    e.preventDefault();
    const v = st.num(kg.value);
    if (!v || v < 20 || v > 400) { toast('Poids invalide'); return; }
    kg.blur();
    store.put('body_weights', { date: date.value, weight_kg: v, note: null });
    toast('Pesée enregistrée');
  } },
    h('div', { class: 'eyebrow' }, 'Nouvelle pesée'),
    h('div', { class: 'row gap' }, field('Date', date), field('Poids (kg)', kg)),
    h('button', { class: 'btn primary block', type: 'submit' }, 'Enregistrer'),
  ));

  if (!entries.length) {
    view.append(empty('Aucune pesée.', 'Note ton poids 2 à 3 fois par semaine pour voir ta courbe.'));
    return view;
  }

  const last = entries[entries.length - 1];
  const avg = (from, to) => {
    const xs = entries.filter((e) => e.date > from && e.date <= to).map((e) => e.weight_kg);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const today = st.todayISO();
  const avg7 = avg(st.addDays(today, -7), today);
  const avgPrev = avg(st.addDays(today, -37), st.addDays(today, -30));
  const avgNow = avg(st.addDays(today, -7), today);
  const delta30 = avgNow !== null && avgPrev !== null ? avgNow - avgPrev : null;

  view.append(h('section', { class: 'tiles' },
    h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Dernière'), h('div', { class: 'tile-value' }, st.fmtKg(last.weight_kg)), h('div', { class: 'tile-sub' }, `kg, ${st.fmtDate(last.date)}`)),
    h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Moyenne 7 j'), h('div', { class: 'tile-value' }, avg7 !== null ? st.fmtKg(Math.round(avg7 * 10) / 10) : '–'), h('div', { class: 'tile-sub' }, 'kg')),
    h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Sur 30 j'), h('div', { class: 'tile-value' }, delta30 !== null ? `${delta30 >= 0 ? '+' : ''}${st.fmtKg(Math.round(delta30 * 10) / 10)}` : '–'), h('div', { class: 'tile-sub' }, delta30 !== null ? 'kg (moyennes)' : 'pas assez de données')),
  ));

  const from = range ? st.addDays(today, -range) : '0000';
  const pts = entries.filter((e) => e.date >= from).map((e) => ({ date: e.date, y: e.weight_kg }));
  const chartCard = h('section', { class: 'card' },
    h('div', { class: 'segmented small' }, [[30, '1 mois'], [90, '3 mois'], [365, '1 an'], [0, 'Tout']].map(([d, l]) =>
      h('button', { class: range === d ? 'on' : '', onclick: () => { range = d; window.dispatchEvent(new HashChangeEvent('hashchange')); } }, l))),
    lineChart(pts, { label: 'Poids de corps (kg)', unit: 'kg', format: st.fmtKg }),
  );
  view.append(chartCard);

  view.append(h('section', { class: 'card' },
    h('div', { class: 'eyebrow' }, 'Pesées'),
    h('ul', { class: 'list' }, entries.slice().reverse().slice(0, 60).map((e, i, arr) => {
      const prev = arr[i + 1];
      const d = prev ? e.weight_kg - prev.weight_kg : null;
      return h('li', { class: 'list-row', onclick: () => editSheet(e) },
        h('div', { class: 'grow' }, st.fmtDate(e.date, { weekday: true })),
        d !== null ? h('span', { class: 'muted small' }, `${d >= 0 ? '+' : ''}${st.fmtKg(Math.round(d * 10) / 10)}`) : null,
        h('strong', null, `${st.fmtKg(e.weight_kg)} kg`));
    })),
  ));
  return view;
}

function editSheet(e) {
  const date = h('input', { type: 'date', value: e.date, required: true });
  const kg = h('input', { type: 'text', inputmode: 'decimal', value: String(e.weight_kg).replace('.', ','), required: true });
  const s = sheet('Modifier la pesée', h('form', { class: 'stack', onsubmit: (ev) => {
    ev.preventDefault();
    const v = st.num(kg.value);
    if (!v) return;
    store.put('body_weights', { ...e, date: date.value, weight_kg: v });
    s.close();
  } },
    field('Date', date), field('Poids (kg)', kg),
    h('button', { class: 'btn primary block', type: 'submit' }, 'Enregistrer'),
    h('button', { class: 'btn ghost danger block', type: 'button', onclick: async () => {
      s.close();
      if (await confirmBox('Supprimer cette pesée ?', { ok: 'Supprimer', danger: true })) store.remove('body_weights', e.id);
    } }, 'Supprimer'),
  ));
}
