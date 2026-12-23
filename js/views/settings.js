import * as store from '../store.js';
import { h, field, toast, confirmBox } from '../ui.js';
import { EXERCISES, templateName } from '../data.js';
import * as st from '../stats.js';

export const APP_VERSION = '1.5.0';

function download(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportJSON() {
  const data = {
    app: 'dark-knight-rise',
    version: 1,
    exported_at: new Date().toISOString(),
    workouts: store.all('workouts'),
    body_weights: store.all('body_weights'),
  };
  download(`dark-knight-rise-${st.todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
}

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCSV() {
  const rows = [['date', 'seance', 'exercice', 'serie', 'poids_kg', 'reps', 'commentaire']];
  for (const w of st.doneSessions()) if (w.data?.abs) rows.push([w.date, templateName(w.template), 'Abdos', '', '', '', 'fait']);
  for (const w of st.doneSessions()) {
    for (const e of w.data?.exercises || []) {
      st.validSets(e.sets).forEach((s, i) => rows.push([w.date, templateName(w.template), st.exLabel(e), i + 1, String(s.w).replace('.', ','), s.r, i === 0 ? '' : '']));
    }
    if (w.comment) rows.push([w.date, templateName(w.template), '', '', '', '', w.comment]);
  }
  for (const r of st.rests()) rows.push([r.date, 'Repos', '', '', '', '', [r.rest_type, r.comment].filter(Boolean).join(' : ')]);
  for (const b of store.all('body_weights').sort((a, c) => a.date.localeCompare(c.date))) {
    rows.push([b.date, 'Pesée', '', '', String(b.weight_kg).replace('.', ','), '', '']);
  }
  // Point virgule + BOM : s'ouvre directement dans Excel en français
  const csv = '\ufeff' + rows.map((r) => r.map(csvCell).join(';')).join('\n');
  download(`dark-knight-rise-${st.todayISO()}.csv`, csv, 'text/csv;charset=utf-8');
}

function importJSON() {
  const input = h('input', { type: 'file', accept: 'application/json,.json' });
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== 'dark-knight-rise') throw new Error('format');
      const n = (data.workouts || []).length + (data.body_weights || []).length;
      if (await confirmBox(`Importer ${n} éléments ? Les éléments existants avec le même identifiant seront remplacés.`, { ok: 'Importer' })) {
        store.importAll(data);
        toast('Import terminé');
      }
    } catch {
      toast('Fichier non reconnu');
    }
  };
  input.click();
}

export function renderSettings(route) {
  const user = store.currentUser();
  const view = h('div', { class: 'stack' });

  if (!user.local) {
    const err = store.syncError();
    view.append(h('section', { class: 'card stack' },
      h('div', { class: 'eyebrow' }, 'Compte'),
      h('div', null, user.email),
      h('div', { class: 'muted small' },
        err ? `Synchro en attente (${err}). Tes données sont gardées sur l'appareil et partiront dès que possible.`
          : store.pendingCount() ? 'Envoi en cours...'
            : store.lastSync() ? `Synchronisé le ${new Date(store.lastSync()).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : ''),
      h('button', { class: 'btn ghost block', onclick: async () => { await store.sync(); toast(store.syncError() ? 'Synchro impossible pour l\'instant' : 'Synchronisé'); } }, 'Synchroniser maintenant'),
    ));

    const pw = h('input', { type: 'password', autocomplete: 'new-password', minlength: 6, placeholder: 'Nouveau mot de passe' });
    view.append(h('form', { class: `card stack ${route.query.motdepasse ? 'highlight' : ''}`, onsubmit: async (e) => {
      e.preventDefault();
      if (pw.value.length < 6) { toast('6 caractères minimum'); return; }
      try {
        await store.updatePassword(pw.value);
        pw.value = '';
        toast('Mot de passe modifié');
      } catch (e2) { toast(e2.message); }
    } },
      h('div', { class: 'eyebrow' }, 'Mot de passe'),
      field('Nouveau mot de passe', pw),
      h('button', { class: 'btn ghost block', type: 'submit' }, 'Changer le mot de passe'),
    ));
  }

  view.append(h('section', { class: 'card stack' },
    h('div', { class: 'eyebrow' }, 'Sauvegarde'),
    h('p', { class: 'muted small' }, 'Le fichier JSON est une sauvegarde complète, réimportable. Le CSV s\'ouvre dans Excel ou Numbers.'),
    h('button', { class: 'btn ghost block', onclick: exportJSON }, 'Exporter la sauvegarde (JSON)'),
    h('button', { class: 'btn ghost block', onclick: exportCSV }, 'Exporter en tableau (CSV)'),
    h('button', { class: 'btn ghost block', onclick: importJSON }, 'Importer une sauvegarde'),
  ));

  view.append(h('section', { class: 'card stack' },
    h('div', { class: 'eyebrow' }, 'Installer sur l\'iPhone'),
    h('p', { class: 'muted small' }, 'Ouvre l\'appli dans Safari, appuie sur le bouton Partager puis sur « Sur l\'écran d\'accueil ». Elle s\'ouvrira ensuite en plein écran comme une vraie appli.'),
  ));

  view.append(h('section', { class: 'card stack' },
    h('div', { class: 'eyebrow' }, 'Programme'),
    h('p', { class: 'muted small' }, `${Object.keys(EXERCISES).length} exercices au catalogue. Rotation : Pecs / Épaules, Dos / Bras, Jambes, Bras, Dos / Épaules, Jambes.`),
  ));

  if (!user.local) {
    view.append(h('button', { class: 'btn ghost danger block', onclick: async () => {
      if (await confirmBox('Se déconnecter de cet appareil ?', { ok: 'Déconnexion' })) await store.signOut();
    } }, 'Se déconnecter'));
  }
  view.append(h('p', { class: 'muted small center' }, `Dark Knight Rise ${APP_VERSION}`));
  return view;
}
