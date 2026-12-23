// Saisie d'une séance, en plein écran. Chaque frappe est sauvegardée.

import * as store from '../store.js';
import { h, svgIcon, sheet, actionSheet, confirmBox, toast, wingsCelebration } from '../ui.js';
import { TEMPLATES, EXERCISES, templateName } from '../data.js';
import * as st from '../stats.js';
import { go } from '../app.js';

const uid = () => Math.random().toString(36).slice(2, 10);

function lastChoice(options) {
  const done = st.doneSessions();
  for (let i = done.length - 1; i >= 0; i--) {
    for (const e of done[i].data?.exercises || []) if (options.includes(e.key)) return e.key;
  }
  return options[0];
}

export function startSession(template) {
  const tpl = TEMPLATES[template];
  const exercises = tpl
    ? tpl.slots.map((sl) => ({
      uid: uid(),
      key: sl.choice ? lastChoice(sl.choice) : sl.ex,
      choice: sl.choice || undefined,
      target: { sets: sl.sets, reps: sl.reps },
      sets: Array.from({ length: sl.sets }, () => ({ w: null, r: null })),
    }))
    : [];
  return store.put('workouts', {
    kind: 'session',
    status: 'in_progress',
    template: tpl ? template : null,
    date: st.todayISO(),
    comment: null,
    rest_type: null,
    data: { exercises },
  });
}

export function renderSession(route) {
  const id = route.params[0];
  let w = store.get('workouts', id);
  const page = h('div', { class: 'session' });
  if (!w) {
    page.append(h('div', { class: 'empty' }, h('p', null, 'Séance introuvable.'),
      h('button', { class: 'btn primary', onclick: () => go('') }, 'Retour à l\'accueil')));
    return page;
  }
  // Copie de travail
  w = JSON.parse(JSON.stringify(w));
  if (!w.data) w.data = { exercises: [] };
  const editingDone = w.status === 'done';

  const save = () => {
    const saved = store.put('workouts', w, { silent: true });
    w.updated_at = saved.updated_at;
    w.created_at = saved.created_at;
  };

  function draw() {
    const y = window.scrollY;
    page.innerHTML = '';
    page.append(topbar(), body());
    window.scrollTo(0, y);
  }

  function topbar() {
    return h('header', { class: 'session-top' },
      h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: () => { save(); store.flush(); go(editingDone ? 'detail/' + w.id : ''); } }, svgIcon('back')),
      h('div', { class: 'session-title' },
        h('div', { class: 'eyebrow' }, editingDone ? 'Modification' : 'Séance en cours'),
        h('div', null, templateName(w.template))),
      h('button', { class: 'icon-btn', 'aria-label': 'Options', onclick: menu }, svgIcon('more')),
    );
  }

  function menu() {
    actionSheet('Options', [
      { label: 'Ajouter un exercice', icon: 'plus', run: () => pickExercise((ex) => { w.data.exercises.push({ uid: uid(), ...ex, sets: [{ w: null, r: null }, { w: null, r: null }, { w: null, r: null }] }); save(); draw(); }) },
      { label: editingDone ? 'Supprimer la séance' : 'Abandonner la séance', icon: 'trash', danger: true, run: async () => {
        if (await confirmBox(editingDone ? 'Supprimer définitivement cette séance ?' : 'Abandonner cette séance ? Les séries notées seront perdues.', { ok: editingDone ? 'Supprimer' : 'Abandonner', danger: true })) {
          store.remove('workouts', w.id);
          go('', { replace: true });
        }
      } },
    ]);
  }

  function body() {
    const date = h('input', { type: 'date', value: w.date, onchange: (e) => { if (e.target.value) { w.date = e.target.value; save(); } } });
    const comment = h('textarea', { rows: 3, placeholder: 'Comment tu t\'es senti, énergie, douleurs, sommeil...', oninput: (e) => { w.comment = e.target.value || null; save(); } });
    comment.value = w.comment || '';
    return h('div', { class: 'session-body' },
      h('label', { class: 'date-row' }, h('span', { class: 'muted' }, 'Date'), date),
      w.data.exercises.length ? null : h('p', { class: 'muted center' }, 'Aucun exercice. Ajoute en un ci dessous.'),
      w.data.exercises.map((e, i) => exerciseCard(e, i)),
      h('button', { class: 'btn ghost block', onclick: () => pickExercise((ex) => { w.data.exercises.push({ uid: uid(), ...ex, sets: [{ w: null, r: null }, { w: null, r: null }, { w: null, r: null }] }); save(); draw(); }) }, svgIcon('plus'), 'Ajouter un exercice'),
      absToggle(),
      h('section', { class: 'card' },
        h('div', { class: 'eyebrow' }, 'Ressenti'),
        comment),
      h('button', { class: 'btn primary block big', onclick: finish }, editingDone ? 'Enregistrer' : 'Terminer la séance'),
    );
  }

  function absToggle() {
    const btn = h('button', { type: 'button', class: 'card abs-toggle', role: 'switch' });
    const paint = () => {
      const on = !!w.data.abs;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.innerHTML = '';
      btn.append(h('span', { class: 'abs-box' }, on ? svgIcon('check') : null),
        h('span', { class: 'grow' }, h('span', { class: 'abs-title' }, 'Abdos'),
          h('span', { class: 'muted small' }, on ? 'Fait' : 'Touche pour cocher')));
    };
    btn.onclick = () => { w.data.abs = !w.data.abs; save(); paint(); };
    paint();
    return btn;
  }

  function exerciseCard(e, i) {
    const key = st.exKey(e);
    const meta = EXERCISES[e.key];
    const weighted = meta?.weighted;
    const hist = st.exerciseHistory(key, { excludeId: w.id });
    const before = hist.filter((x) => x.date <= w.date);
    const lastTime = before[before.length - 1];
    const rec = st.records(hist);

    const rowsBox = h('div', { class: 'sets' });
    const drawRows = () => {
      rowsBox.innerHTML = '';
      rowsBox.append(h('div', { class: 'set-head' }, h('span', null, 'Série'), h('span', null, weighted ? 'Lest (kg)' : 'Poids (kg)'), h('span', null, 'Reps'), h('span')));
      e.sets.forEach((s, si) => rowsBox.append(setRow(e, s, si, rec)));
    };
    drawRows();

    const card = h('section', { class: 'card ex-card' },
      h('div', { class: 'ex-head' },
        h('div', { class: 'ex-num' }, String(i + 1)),
        h('div', { class: 'grow' },
          h('div', { class: 'ex-name' }, st.exLabel(e)),
          h('div', { class: 'muted small' }, [meta?.equipment, e.target ? `Objectif ${e.target.sets} × ${e.target.reps}` : null].filter(Boolean).join(' · '))),
        h('button', { class: 'icon-btn', 'aria-label': 'Options de l\'exercice', onclick: () => exMenu(e, i) }, svgIcon('more')),
      ),
      e.choice ? h('div', { class: 'chips' }, e.choice.map((k) => h('button', {
        class: `chip ${e.key === k ? 'on' : ''}`,
        onclick: () => { e.key = k; save(); draw(); },
      }, EXERCISES[k].name))) : null,
      historyBlock(lastTime, rec, key, st.exLabel(e)),
      rowsBox,
      h('div', { class: 'row gap' },
        h('button', { class: 'btn small ghost', onclick: () => { e.sets.push({ w: null, r: null }); save(); drawRows(); } }, svgIcon('plus'), 'Série'),
        e.sets.length ? h('button', { class: 'btn small ghost', onclick: () => { e.sets.pop(); save(); drawRows(); } }, svgIcon('minus'), 'Série') : null,
      ),
    );
    return card;
  }

  function historyBlock(lastTime, rec, key, label) {
    if (!lastTime && !rec.maxW) return h('div', { class: 'ex-hist muted small' }, 'Première fois sur cet exercice.');
    return h('button', { class: 'ex-hist', onclick: () => historySheet(key, label) },
      lastTime ? h('div', null, h('span', { class: 'muted' }, `Dernière fois, ${st.fmtDate(lastTime.date)} : `),
        lastTime.sets.map((s) => `${st.fmtKg(s.w)}×${s.r}`).join('  ')) : null,
      rec.maxW ? h('div', null, h('span', { class: 'muted' }, 'Record : '), h('strong', { class: 'accent' }, `${st.fmtKg(rec.maxW.w)} kg × ${rec.maxW.r}`),
        h('span', { class: 'muted' }, `  (${st.fmtDate(rec.maxW.date)})`)) : null,
    );
  }

  function setRow(e, s, si, rec) {
    const badge = h('span', { class: 'set-badge' });
    let wasPr = false;
    let armed = false; // pas d'éclat au premier affichage
    const refresh = () => {
      const wv = st.num(s.w) ?? 0, rv = st.num(s.r);
      let isPr = false;
      if (rv && rec.maxW) {
        const at = rec.repsByWeight.find((x) => x.w === wv);
        isPr = wv > rec.maxW.w || (at && rv > at.r);
      }
      badge.innerHTML = '';
      if (isPr) badge.append(svgIcon('trophy'));
      if (isPr && !wasPr && armed) {
        row.classList.remove('flash');
        void row.offsetWidth; // relance l'animation
        row.classList.add('flash');
      }
      wasPr = isPr;
      row.classList.toggle('filled', !!rv);
    };
    const wIn = h('input', { type: 'text', inputmode: 'decimal', enterkeyhint: 'next', placeholder: '–', 'aria-label': `Poids série ${si + 1}`,
      oninput: (ev) => { s.w = st.num(ev.target.value); save(); refresh(); } });
    const rIn = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', enterkeyhint: 'next', placeholder: '–', 'aria-label': `Reps série ${si + 1}`,
      oninput: (ev) => { s.r = st.num(ev.target.value); save(); refresh(); } });
    if (s.w !== null && s.w !== undefined) wIn.value = String(s.w).replace('.', ',');
    if (s.r !== null && s.r !== undefined) rIn.value = String(s.r);
    const row = h('div', { class: 'set-row' }, h('span', { class: 'set-num' }, String(si + 1)), wIn, rIn, badge);
    refresh();
    armed = true;
    return row;
  }

  function exMenu(e, i) {
    actionSheet(st.exLabel(e), [
      { label: 'Remplacer', icon: 'swap', run: () => pickExercise((ex) => { Object.assign(e, ex); delete e.choice; if (!ex.custom_name) delete e.custom_name; save(); draw(); }) },
      i > 0 ? { label: 'Monter', icon: 'up', run: () => { move(i, -1); } } : null,
      i < w.data.exercises.length - 1 ? { label: 'Descendre', icon: 'down', run: () => { move(i, 1); } } : null,
      { label: 'Retirer de la séance', icon: 'trash', danger: true, run: () => { w.data.exercises.splice(i, 1); save(); draw(); } },
    ].filter(Boolean));
  }

  function move(i, d) {
    const a = w.data.exercises;
    [a[i], a[i + d]] = [a[i + d], a[i]];
    save();
    draw();
  }

  async function finish() {
    const exs = w.data.exercises;
    const empty = exs.filter((e) => !st.validSets(e.sets).length);
    if (empty.length === exs.length) {
      toast('Note au moins une série avant de terminer');
      return;
    }
    if (empty.length && !(await confirmBox(`${empty.length} exercice${empty.length > 1 ? 's' : ''} sans série seront retirés : ${empty.map(st.exLabel).join(', ')}.`, { ok: 'Terminer' }))) return;
    w.data.exercises = exs
      .filter((e) => st.validSets(e.sets).length)
      .map((e) => ({ ...e, sets: e.sets.filter((s) => st.num(s.r)) }));
    w.status = 'done';
    store.put('workouts', w);
    store.flush();
    if (editingDone) toast('Séance modifiée');
    else wingsCelebration('Séance terminée');
    go('detail/' + w.id, { replace: true });
  }

  draw();
  return page;
}

/** Choix d'un exercice dans le catalogue ou saisie libre. */
export function pickExercise(onPick) {
  const custom = h('input', { type: 'text', placeholder: 'Nom d\'un autre exercice' });
  const knownCustom = st.knownExercises().filter((k) => k.key.startsWith('custom:'));
  const s = sheet('Choisir un exercice', h('div', { class: 'stack' },
    h('form', { class: 'row gap', onsubmit: (e) => {
      e.preventDefault();
      const name = custom.value.trim();
      if (!name) return;
      s.close();
      onPick({ key: 'custom', custom_name: name, target: null });
    } }, custom, h('button', { class: 'btn primary', type: 'submit' }, 'OK')),
    h('div', { class: 'action-list' },
      knownCustom.map((k) => h('button', { class: 'action', onclick: () => { s.close(); onPick({ key: 'custom', custom_name: k.label, target: null }); } }, k.label)),
      Object.entries(EXERCISES).map(([k, ex]) => h('button', { class: 'action', onclick: () => { s.close(); onPick({ key: k, target: null }); } },
        h('div', { class: 'grow left' }, h('div', null, ex.name), h('div', { class: 'muted small' }, ex.equipment)))),
    ),
  ));
}

/** Historique complet d'un exercice, sans quitter la séance. */
export function historySheet(key, label) {
  const hist = st.exerciseHistory(key).slice().reverse();
  sheet(label, h('div', { class: 'stack' },
    hist.length ? h('ul', { class: 'list' }, hist.slice(0, 30).map((x) => h('li', { class: 'list-row col' },
      h('div', { class: 'row between' }, h('strong', null, st.fmtDate(x.date, { weekday: true })), h('span', { class: 'muted small' }, templateName(x.template))),
      h('div', { class: 'set-pills' }, x.sets.map((s) => h('span', { class: 'pill' }, `${st.fmtKg(s.w)} kg × ${s.r}`))),
    ))) : h('p', { class: 'muted' }, 'Pas encore d\'historique.'),
  ));
}
