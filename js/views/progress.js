import { h, svgIcon, empty } from '../ui.js';
import { templateName } from '../data.js';
import * as st from '../stats.js';
import { lineChart } from '../charts.js';
import { go } from '../app.js';

export function renderProgress(route) {
  const mode = ['semaine', 'records'].includes(route.query.vue) ? route.query.vue : 'cycle';
  const view = h('div', { class: 'stack' },
    h('div', { class: 'segmented' },
      h('a', { href: '#/progression', class: mode === 'cycle' ? 'on' : '' }, 'Par cycle'),
      h('a', { href: '#/progression?vue=semaine', class: mode === 'semaine' ? 'on' : '' }, 'Par semaine'),
      h('a', { href: '#/progression?vue=records', class: mode === 'records' ? 'on' : '' }, 'Records'),
    ),
  );
  if (!st.doneSessions().length) {
    view.append(empty('Pas encore de séance terminée.', 'Ta progression s\'affichera ici après ta première séance.'));
    return view;
  }
  if (mode === 'records') view.append(recordsView());
  else view.append(periodsView(mode));
  return view;
}

function periodsView(mode) {
  const prs = st.prEvents();
  const groups = mode === 'cycle' ? st.cycles() : st.weeks().filter((g) => g.sessions.length || g.rests.length);
  const sums = groups.map((g) => ({ g, s: st.summarize(g, prs) }));
  const label = (g) => (mode === 'cycle'
    ? `Cycle ${g.index}`
    : `Semaine du ${st.fmtDate(g.start)}`);
  const range = (g) => (mode === 'cycle'
    ? `${st.fmtDate(g.start)} → ${st.fmtDate(g.end)}`
    : `${st.fmtDate(g.start)} → ${st.fmtDate(g.end)}`);

  const box = h('div', { class: 'stack' });
  const points = sums.filter((x) => x.s.count).map(({ g, s }) => ({ date: mode === 'cycle' ? g.start : g.start, y: Math.round(s.volume), detail: label(g) }));
  box.append(h('section', { class: 'card' },
    lineChart(points, { label: `Volume par ${mode === 'cycle' ? 'cycle' : 'semaine'} (kg)`, unit: 'kg', format: (v) => Math.round(v).toLocaleString('fr-FR') })));
  if (mode === 'cycle') {
    box.append(h('p', { class: 'muted small' }, 'Un cycle commence à chaque séance Pecs / Épaules et regroupe les séances suivantes jusqu\'à la prochaine.'));
  }

  for (let i = sums.length - 1; i >= 0; i--) {
    const { g, s } = sums[i];
    const prev = sums.slice(0, i).reverse().find((x) => x.s.count);
    let delta = null;
    if (i < sums.length - 1 && prev && prev.s.volume > 0 && s.count) delta = Math.round(((s.volume - prev.s.volume) / prev.s.volume) * 100);
    box.append(h('section', { class: 'card period' },
      h('div', { class: 'row between' },
        h('div', null, h('div', { class: 'card-title' }, label(g)), h('div', { class: 'muted small' }, range(g))),
        delta !== null ? h('span', { class: `delta ${delta >= 0 ? 'up' : 'down'}` }, `${delta >= 0 ? '+' : ''}${delta} %`) : null),
      h('div', { class: 'tiles inline' },
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Séances'), h('div', { class: 'tile-value' }, String(s.count)), h('div', { class: 'tile-sub' }, s.rests ? `${s.rests} repos` : 'aucun repos')),
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Volume'), h('div', { class: 'tile-value' }, st.fmtVol(s.volume)), h('div', { class: 'tile-sub' }, `kg, ${s.sets} séries`)),
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Records'), h('div', { class: 'tile-value' }, String(s.prs.length)), h('div', { class: 'tile-sub' }, 'battus'))),
      g.sessions.length ? h('div', { class: 'muted small' }, g.sessions.map((x) => templateName(x.template)).join(' · ')) : null,
      s.prs.length ? h('ul', { class: 'list compact' }, s.prs.map((p) => h('li', { class: 'list-row', onclick: () => go('exercice/' + encodeURIComponent(p.key)) },
        svgIcon('trophy'),
        h('div', { class: 'grow' }, p.label, h('div', { class: 'muted small' }, `${p.type === 'poids' ? 'Charge max' : `Reps à ${st.fmtKg(p.w)} kg (avant ${p.prev})`}, ${st.fmtDate(p.date)}`)),
        h('strong', null, `${st.fmtKg(p.w)} × ${p.r}`)))) : null,
    ));
  }
  return box;
}

function recordsView() {
  const ex = st.knownExercises().map((e) => ({ ...e, rec: st.records(st.exerciseHistory(e.key)) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  return h('div', { class: 'stack' },
    h('p', { class: 'muted small' }, 'Touche un exercice pour voir ses courbes de charge et de reps, et ses records à chaque charge.'),
    h('ul', { class: 'list card' }, ex.map((e) => h('li', { class: 'list-row', onclick: () => go('exercice/' + encodeURIComponent(e.key)) },
      h('div', { class: 'grow' }, h('div', null, e.label), h('div', { class: 'muted small' }, e.rec.maxW ? `le ${st.fmtDate(e.rec.maxW.date)}` : '')),
      e.rec.maxW ? h('strong', { class: 'accent' }, `${st.fmtKg(e.rec.maxW.w)} kg × ${e.rec.maxW.r}`) : null,
      h('span', { class: 'chev' }, '›')))),
  );
}
