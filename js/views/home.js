import * as store from '../store.js';
import { h, svgIcon, batSvg, sheet, field, toast } from '../ui.js';
import { TEMPLATES, TEMPLATE_ORDER, REST_TYPES, EXERCISES, nextTemplate, templateName } from '../data.js';
import * as st from '../stats.js';
import { startSession } from './session.js';
import { go } from '../app.js';

export function renderHome() {
  const done = st.doneSessions();
  const next = nextTemplate(done);
  const ongoing = st.inProgress();
  const view = h('div', { class: 'stack' });

  if (store.currentUser()?.local) {
    view.append(h('div', { class: 'notice' },
      'Mode local : tes données restent sur cet appareil tant que la connexion au compte n\'est pas configurée.'));
  }

  for (const w of ongoing) {
    const n = (w.data?.exercises || []).reduce((a, e) => a + st.validSets(e.sets).length, 0);
    view.append(h('button', { class: 'card resume', onclick: () => go('seance/' + w.id) },
      h('div', { class: 'eyebrow accent' }, 'Séance en cours'),
      h('div', { class: 'card-title' }, templateName(w.template)),
      h('div', { class: 'muted small' }, `${st.fmtDate(w.date, { weekday: true })} · ${n} série${n > 1 ? 's' : ''} notée${n > 1 ? 's' : ''}`),
      h('span', { class: 'btn primary block' }, 'Reprendre'),
    ));
  }

  const tpl = TEMPLATES[next];
  view.append(h('section', { class: 'card hero' },
    h('div', { class: 'eyebrow accent' }, 'Prochaine séance'),
    batSvg('hero-bat'),
    h('div', { class: 'hero-title' }, tpl.name),
    h('ol', { class: 'preview' }, tpl.slots.map((sl) => h('li', null,
      h('span', null, sl.choice ? sl.choice.map((k) => EXERCISES[k].name).join(' ou ') : EXERCISES[sl.ex].name),
      h('span', { class: 'muted' }, `${sl.sets} × ${sl.reps}`)))),
    h('button', { class: `btn ${ongoing.length ? 'ghost' : 'primary'} block`, onclick: () => start(next) }, `Commencer ${tpl.short}`),
    h('div', { class: 'row gap' },
      h('button', { class: 'btn ghost grow', onclick: chooseOther }, 'Autre séance'),
      h('button', { class: 'btn ghost grow', onclick: () => restSheet() }, batSvg('btn-bat'), 'Repos'),
    ),
  ));

  // Résumé rapide
  const last = done[done.length - 1];
  const thisWeek = st.weekStart(st.todayISO());
  const weekCount = done.filter((w) => w.date >= thisWeek).length;
  const weights = store.all('body_weights').sort((a, b) => a.date.localeCompare(b.date));
  const lastW = weights[weights.length - 1];
  view.append(h('section', { class: 'tiles' },
    tile('Cette semaine', String(weekCount), weekCount > 1 ? 'séances' : 'séance'),
    tile('Dernière séance', last ? st.fmtDate(last.date) : '–', last ? templateName(last.template) : 'aucune'),
    tile('Poids', lastW ? st.fmtKg(lastW.weight_kg) : '–', lastW ? 'kg, ' + st.fmtDate(lastW.date) : 'pas de pesée'),
  ));

  const prs = st.prEvents().slice(-5).reverse();
  if (prs.length) {
    view.append(h('section', { class: 'card' },
      h('div', { class: 'eyebrow' }, 'Derniers records'),
      h('ul', { class: 'list' }, prs.map((p) => h('li', { class: 'list-row', onclick: () => go('exercice/' + encodeURIComponent(p.key)) },
        svgIcon('trophy'),
        h('div', { class: 'grow' },
          h('div', null, p.label),
          h('div', { class: 'muted small' }, p.type === 'poids' ? 'Charge max' : `Reps à ${st.fmtKg(p.w)} kg`)),
        h('div', { class: 'right' }, h('strong', null, `${st.fmtKg(p.w)} kg × ${p.r}`), h('div', { class: 'muted small' }, st.fmtDate(p.date))),
      ))),
    ));
  }
  return view;
}

function tile(label, value, sub) {
  return h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, label), h('div', { class: 'tile-value' }, value), h('div', { class: 'tile-sub' }, sub));
}

function start(template) {
  const w = startSession(template);
  go('seance/' + w.id);
}

function chooseOther() {
  const s = sheet('Choisir une séance', h('div', { class: 'action-list' },
    TEMPLATE_ORDER.map((k) => h('button', { class: 'action', onclick: () => { s.close(); start(k); } },
      h('div', { class: 'grow left' }, h('div', null, TEMPLATES[k].name),
        h('div', { class: 'muted small' }, `${TEMPLATES[k].slots.length} exercices`)))),
    h('button', { class: 'action', onclick: () => { s.close(); start(null); } },
      h('div', { class: 'grow left' }, h('div', null, 'Séance libre'), h('div', { class: 'muted small' }, 'Tu ajoutes les exercices toi même'))),
  ));
}

export function restSheet(existing) {
  let type = existing?.rest_type || 'repos';
  const date = h('input', { type: 'date', value: existing?.date || st.todayISO(), required: true });
  const note = h('textarea', { rows: 2, placeholder: 'Facultatif' });
  note.value = existing?.comment || '';
  const chips = h('div', { class: 'chips' });
  const drawChips = () => {
    chips.innerHTML = '';
    for (const [k, label] of Object.entries(REST_TYPES)) {
      chips.append(h('button', { type: 'button', class: `chip ${type === k ? 'on' : ''}`, onclick: () => { type = k; drawChips(); } },
        k === 'repos' ? 'Repos simple' : label.replace('Indisponible : ', '').replace(/^./, (c) => c.toUpperCase())));
    }
  };
  drawChips();
  const s = sheet(existing ? 'Modifier le repos' : 'Ajouter un repos', h('form', { class: 'stack', onsubmit: (e) => {
    e.preventDefault();
    store.put('workouts', { ...(existing || {}), kind: 'rest', status: 'done', template: null, rest_type: type, date: date.value, comment: note.value.trim() || null, data: null });
    s.close();
    toast(existing ? 'Repos modifié' : 'Repos ajouté');
  } },
    field('Date', date),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Type'), chips,
      h('span', { class: 'hint' }, 'Voyage, blessure et autre comptent comme indisponibilité.')),
    field('Note', note),
    h('button', { class: 'btn primary block', type: 'submit' }, 'Enregistrer'),
  ));
}
