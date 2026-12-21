// Calculs : historique par exercice, records, volume, cycles et semaines.

import * as store from './store.js';
import { exName } from './data.js';

/* ---------- Dates ---------- */

export function todayISO() {
  const d = new Date();
  return toISO(d);
}
export function toISO(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

export function fmtDate(s, { weekday = false, year = true } = {}) {
  if (!s) return '';
  const d = parseISO(s);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  const y = year && d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
  return (weekday ? DAYS[d.getDay()] + ' ' : '') + base + y;
}
export function fmtShort(s) {
  const d = parseISO(s);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}
export function monthLabel(s) {
  const d = parseISO(s);
  return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}
export function daysBetween(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / 86400000);
}
export function weekStart(s) {
  const d = parseISO(s);
  const day = (d.getDay() + 6) % 7; // lundi = 0
  d.setDate(d.getDate() - day);
  return toISO(d);
}
export function addDays(s, n) {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/* ---------- Nombres ---------- */

export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
export function fmtKg(v) {
  if (v === null || v === undefined) return '';
  return (Math.round(v * 100) / 100).toLocaleString('fr-FR');
}
export function fmtVol(v) {
  return Math.round(v).toLocaleString('fr-FR');
}

/* ---------- Séances ---------- */

const byDate = (a, b) => (a.date === b.date ? (a.created_at || '').localeCompare(b.created_at || '') : a.date.localeCompare(b.date));

export function workouts() {
  return store.all('workouts').filter((w) => w.date).sort(byDate);
}
export function doneSessions() {
  return workouts().filter((w) => w.kind === 'session' && w.status === 'done');
}
export function inProgress() {
  return store.all('workouts').filter((w) => w.kind === 'session' && w.status === 'in_progress')
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
}
export function rests() {
  return workouts().filter((w) => w.kind === 'rest');
}

/** Clé d'identité d'un exercice : clé du catalogue ou nom libre. */
export function exKey(e) {
  if (e.key && !e.key.startsWith('custom')) return e.key;
  return 'custom:' + (e.custom_name || '').trim().toLowerCase();
}
export function exLabel(e) {
  return exName(e.key, e.custom_name);
}

export function validSets(sets) {
  return (sets || [])
    .map((s) => ({ w: num(s.w) ?? 0, r: num(s.r) }))
    .filter((s) => s.r && s.r > 0);
}

export function sessionVolume(w) {
  let v = 0;
  for (const e of w.data?.exercises || []) for (const s of validSets(e.sets)) v += s.w * s.r;
  return v;
}
export function sessionSetCount(w) {
  let n = 0;
  for (const e of w.data?.exercises || []) n += validSets(e.sets).length;
  return n;
}

/** Toutes les séances faites où l'exercice apparaît, de la plus ancienne à la plus récente. */
export function exerciseHistory(key, { excludeId = null } = {}) {
  const out = [];
  for (const w of doneSessions()) {
    if (w.id === excludeId) continue;
    for (const e of w.data?.exercises || []) {
      if (exKey(e) !== key) continue;
      const sets = validSets(e.sets);
      if (sets.length) out.push({ date: w.date, workoutId: w.id, template: w.template, sets, label: exLabel(e) });
    }
  }
  return out;
}

/** Records d'un exercice : charge max, et reps max pour chaque charge. */
export function records(history) {
  let maxW = null;
  const repsAt = new Map();
  for (const h of history) {
    for (const s of h.sets) {
      if (!maxW || s.w > maxW.w || (s.w === maxW.w && s.r > maxW.r)) maxW = { ...s, date: h.date };
      const cur = repsAt.get(s.w);
      if (!cur || s.r > cur.r) repsAt.set(s.w, { w: s.w, r: s.r, date: h.date });
    }
  }
  const repsByWeight = [...repsAt.values()].sort((a, b) => b.w - a.w);
  return { maxW, repsByWeight };
}

/** Tous les exercices déjà pratiqués. */
export function knownExercises() {
  const map = new Map();
  for (const w of doneSessions()) {
    for (const e of w.data?.exercises || []) {
      const k = exKey(e);
      const n = validSets(e.sets).length;
      if (!n) continue;
      const cur = map.get(k) || { key: k, label: exLabel(e), count: 0, last: null };
      cur.count++;
      cur.last = w.date;
      map.set(k, cur);
    }
  }
  return [...map.values()];
}

/**
 * Records battus, séance par séance. La toute première fois qu'un exercice
 * est fait ne compte pas comme un record (on part de zéro).
 */
export function prEvents() {
  const events = [];
  const state = new Map(); // key -> { maxW, repsAt: Map }
  for (const w of doneSessions()) {
    for (const e of w.data?.exercises || []) {
      const k = exKey(e);
      const sets = validSets(e.sets);
      if (!sets.length) continue;
      let st = state.get(k);
      const first = !st;
      if (!st) { st = { maxW: -Infinity, repsAt: new Map() }; state.set(k, st); }
      let bestW = null;
      const repsHits = new Map();
      for (const s of sets) {
        if (s.w > st.maxW) {
          if (!first && (!bestW || s.w > bestW.w || (s.w === bestW.w && s.r > bestW.r))) bestW = s;
        }
        const prev = st.repsAt.get(s.w);
        if (prev !== undefined && s.r > prev) {
          const cur = repsHits.get(s.w);
          if (!cur || s.r > cur.r) repsHits.set(s.w, { ...s, prev });
        }
      }
      for (const s of sets) {
        if (s.w > st.maxW) st.maxW = s.w;
        const prev = st.repsAt.get(s.w);
        if (prev === undefined || s.r > prev) st.repsAt.set(s.w, s.r);
      }
      const label = exLabel(e);
      if (bestW) events.push({ date: w.date, workoutId: w.id, key: k, label, type: 'poids', w: bestW.w, r: bestW.r });
      for (const s of repsHits.values()) {
        if (bestW && s.w === bestW.w) continue;
        events.push({ date: w.date, workoutId: w.id, key: k, label, type: 'reps', w: s.w, r: s.r, prev: s.prev });
      }
    }
  }
  return events;
}

/* ---------- Regroupements ---------- */

/** Cycles : un nouveau cycle commence à chaque séance Pecs / Épaules. */
export function cycles() {
  const list = [];
  let cur = null;
  for (const w of doneSessions()) {
    if (!cur || w.template === 'pecs_epaules') {
      cur = { sessions: [], start: w.date, end: w.date };
      list.push(cur);
    }
    cur.sessions.push(w);
    cur.end = w.date;
  }
  list.forEach((c, i) => {
    c.index = i + 1;
    c.rests = rests().filter((r) => r.date >= c.start && (i === list.length - 1 || r.date < list[i + 1].start));
  });
  return list;
}

export function weeks() {
  const map = new Map();
  for (const w of workouts()) {
    if (w.kind === 'session' && w.status !== 'done') continue;
    const k = weekStart(w.date);
    if (!map.has(k)) map.set(k, { start: k, end: addDays(k, 6), sessions: [], rests: [] });
    const g = map.get(k);
    (w.kind === 'rest' ? g.rests : g.sessions).push(w);
  }
  return [...map.values()].sort((a, b) => a.start.localeCompare(b.start));
}

export function summarize(group, prs) {
  const ids = new Set(group.sessions.map((s) => s.id));
  const groupPrs = prs.filter((p) => ids.has(p.workoutId));
  return {
    count: group.sessions.length,
    rests: group.rests.length,
    volume: group.sessions.reduce((a, s) => a + sessionVolume(s), 0),
    sets: group.sessions.reduce((a, s) => a + sessionSetCount(s), 0),
    prs: groupPrs,
  };
}
