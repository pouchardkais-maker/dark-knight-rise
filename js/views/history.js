import * as store from '../store.js';
import { h, svgIcon, confirmBox, empty, toast } from '../ui.js';
import { REST_TYPES, templateName } from '../data.js';
import * as st from '../stats.js';
import { go } from '../app.js';
import { restSheet } from './home.js';

export function renderHistory(route) {
  const mode = route.query.vue === 'exercices' ? 'exercices' : 'seances';
  const view = h('div', { class: 'stack' },
    h('div', { class: 'segmented' },
      h('a', { href: '#/historique', class: mode === 'seances' ? 'on' : '' }, 'Séances'),
      h('a', { href: '#/historique?vue=exercices', class: mode === 'exercices' ? 'on' : '' }, 'Exercices'),
    ),
  );
  view.append(mode === 'seances' ? sessionsList() : exercisesList());
  return view;
}

function sessionsList() {
  const items = st.workouts().slice().reverse();
  if (!items.length) return empty('Rien pour l\'instant.', 'Tes séances et repos apparaîtront ici.');
  const box = h('div', { class: 'stack' });
  let month = null;
  let list = null;
  for (const w of items) {
    const m = st.monthLabel(w.date);
    if (m !== month) {
      month = m;
      list = h('ul', { class: 'list card' });
      box.append(h('div', { class: 'eyebrow month' }, m), list);
    }
    list.append(historyRow(w));
  }
  return box;
}

function historyRow(w) {
  const isRest = w.kind === 'rest';
  const sub = isRest
    ? (w.comment || '')
    : w.status !== 'done'
      ? 'En cours'
      : `${w.data?.abs ? 'Abdos ✓ · ' : ''}${(w.data?.exercises || []).length} exercice${(w.data?.exercises || []).length > 1 ? 's' : ''} · ${st.fmtVol(st.sessionVolume(w))} kg de volume`;
  return h('li', { class: `list-row ${isRest ? 'rest' : ''}`, onclick: () => go((w.status === 'in_progress' ? 'seance/' : 'detail/') + w.id) },
    h('div', { class: 'date-badge' }, h('span', null, String(st.parseISO(w.date).getDate())), h('small', null, st.fmtDate(w.date, { weekday: true }).split(' ')[0])),
    h('div', { class: 'grow' },
      h('div', null, isRest ? REST_TYPES[w.rest_type] || 'Repos' : templateName(w.template),
        w.status === 'in_progress' ? h('span', { class: 'tag' }, 'en cours') : null),
      sub ? h('div', { class: 'muted small ellipsis' }, sub) : null),
    isRest ? svgIcon('moon') : null,
  );
}

function exercisesList() {
  const ex = st.knownExercises().sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  if (!ex.length) return empty('Aucun exercice enregistré.', 'Termine une séance pour voir l\'historique de chaque exercice.');
  return h('ul', { class: 'list card' }, ex.map((e) => h('li', { class: 'list-row', onclick: () => go('exercice/' + encodeURIComponent(e.key)) },
    h('div', { class: 'grow' }, h('div', null, e.label), h('div', { class: 'muted small' }, `${e.count} séance${e.count > 1 ? 's' : ''} · dernière le ${st.fmtDate(e.last)}`)),
    h('span', { class: 'chev' }, '›'),
  )));
}

export function renderWorkoutDetail(route) {
  const w = store.get('workouts', route.params[0]);
  if (!w) return empty('Introuvable.', 'Cet élément a peut être été supprimé.');
  const del = async () => {
    if (await confirmBox(w.kind === 'rest' ? 'Supprimer ce repos ?' : 'Supprimer définitivement cette séance ?', { ok: 'Supprimer', danger: true })) {
      store.remove('workouts', w.id);
      toast('Supprimé');
      go('historique', { replace: true });
    }
  };
  if (w.kind === 'rest') {
    return h('div', { class: 'stack' },
      h('section', { class: 'card' },
        h('div', { class: 'eyebrow' }, st.fmtDate(w.date, { weekday: true })),
        h('div', { class: 'hero-title' }, REST_TYPES[w.rest_type] || 'Repos'),
        w.comment ? h('p', null, w.comment) : null),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn ghost grow', onclick: () => restSheet(w) }, svgIcon('edit'), 'Modifier'),
        h('button', { class: 'btn ghost danger grow', onclick: del }, svgIcon('trash'), 'Supprimer')),
    );
  }
  const prs = st.prEvents().filter((p) => p.workoutId === w.id);
  return h('div', { class: 'stack' },
    h('section', { class: 'card' },
      h('div', { class: 'eyebrow' }, st.fmtDate(w.date, { weekday: true })),
      h('div', { class: 'hero-title' }, templateName(w.template)),
      h('div', { class: 'tiles inline' },
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Volume'), h('div', { class: 'tile-value' }, st.fmtVol(st.sessionVolume(w))), h('div', { class: 'tile-sub' }, 'kg')),
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Séries'), h('div', { class: 'tile-value' }, String(st.sessionSetCount(w))), h('div', { class: 'tile-sub' }, 'au total')),
        h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Records'), h('div', { class: 'tile-value' }, String(prs.length)), h('div', { class: 'tile-sub' }, 'battus'))),
      w.data?.abs ? h('div', { class: 'abs-done' }, svgIcon('check'), 'Abdos') : null,
      w.comment ? h('blockquote', { class: 'comment' }, w.comment) : null,
    ),
    (w.data?.exercises || []).map((e) => {
      const k = st.exKey(e);
      const ePrs = prs.filter((p) => p.key === k);
      return h('section', { class: 'card', onclick: () => go('exercice/' + encodeURIComponent(k)) },
        h('div', { class: 'row between' }, h('div', { class: 'ex-name' }, st.exLabel(e)), h('span', { class: 'chev' }, '›')),
        h('div', { class: 'set-pills' }, st.validSets(e.sets).map((s) => {
          const isPr = ePrs.some((p) => p.w === s.w && p.r === s.r);
          return h('span', { class: `pill ${isPr ? 'pr' : ''}` }, isPr ? svgIcon('trophy') : null, `${st.fmtKg(s.w)} kg × ${s.r}`);
        })),
      );
    }),
    h('div', { class: 'row gap' },
      h('button', { class: 'btn ghost grow', onclick: () => go('seance/' + w.id) }, svgIcon('edit'), 'Modifier'),
      h('button', { class: 'btn ghost danger grow', onclick: del }, svgIcon('trash'), 'Supprimer')),
  );
}
