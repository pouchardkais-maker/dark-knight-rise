import { h, empty } from '../ui.js';
import { EXERCISES, templateName } from '../data.js';
import * as st from '../stats.js';
import { lineChart } from '../charts.js';
import { go } from '../app.js';

export function renderExercise(route) {
  const key = route.params[0];
  const hist = st.exerciseHistory(key);
  if (!hist.length) return empty('Pas encore d\'historique pour cet exercice.');
  const label = hist[hist.length - 1].label;
  const rec = st.records(hist);
  const meta = EXERCISES[key];
  const kgLabel = meta?.weighted ? 'Lest max (kg)' : 'Charge max (kg)';

  const top = hist.map((x) => {
    const best = x.sets.reduce((a, s) => (s.w > a.w || (s.w === a.w && s.r > a.r) ? s : a));
    return { date: x.date, y: best.w, detail: `× ${best.r} reps` };
  });
  const reps = hist.map((x) => {
    const best = x.sets.reduce((a, s) => (s.r > a.r ? s : a));
    return { date: x.date, y: best.r, detail: `à ${st.fmtKg(best.w)} kg` };
  });
  const vol = hist.map((x) => ({ date: x.date, y: Math.round(x.sets.reduce((a, s) => a + s.w * s.r, 0)), detail: `${x.sets.length} séries` }));

  return h('div', { class: 'stack' },
    h('section', { class: 'card' },
      h('div', { class: 'eyebrow' }, meta?.equipment || 'Exercice'),
      h('div', { class: 'hero-title' }, label),
      h('div', { class: 'tiles inline' },
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Record charge'), h('div', { class: 'tile-value accent' }, `${st.fmtKg(rec.maxW.w)}`), h('div', { class: 'tile-sub' }, `kg × ${rec.maxW.r}, ${st.fmtDate(rec.maxW.date)}`)),
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Séances'), h('div', { class: 'tile-value' }, String(hist.length)), h('div', { class: 'tile-sub' }, `depuis le ${st.fmtDate(hist[0].date)}`))),
    ),
    h('section', { class: 'card' }, lineChart(top, { label: kgLabel, unit: 'kg', format: st.fmtKg })),
    h('section', { class: 'card' }, lineChart(reps, { label: 'Reps max sur une série', unit: 'reps' })),
    h('section', { class: 'card' }, lineChart(vol, { label: 'Volume de l\'exercice (kg)', unit: 'kg' })),
    h('section', { class: 'card' },
      h('div', { class: 'eyebrow' }, 'Reps max à chaque charge'),
      h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', null, 'Charge'), h('th', null, 'Reps max'), h('th', null, 'Date'))),
        h('tbody', null, rec.repsByWeight.map((r) => h('tr', null,
          h('td', null, `${st.fmtKg(r.w)} kg`), h('td', null, h('strong', null, String(r.r))), h('td', { class: 'muted' }, st.fmtDate(r.date))))))),
    h('section', { class: 'card' },
      h('div', { class: 'eyebrow' }, 'Historique'),
      h('ul', { class: 'list' }, hist.slice().reverse().map((x) => h('li', { class: 'list-row col', onclick: () => go('detail/' + x.workoutId) },
        h('div', { class: 'row between' }, h('strong', null, st.fmtDate(x.date, { weekday: true })), h('span', { class: 'muted small' }, templateName(x.template))),
        h('div', { class: 'set-pills' }, x.sets.map((s) => h('span', { class: 'pill' }, `${st.fmtKg(s.w)} kg × ${s.r}`))))))),
  );
}
