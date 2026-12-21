// Stockage : copie locale (localStorage) + synchronisation Supabase.
// Toutes les écritures sont d'abord locales, puis envoyées dès que possible.
// Ainsi l'appli marche même sans réseau à la salle.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const TABLES = ['workouts', 'body_weights'];
const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

let sb = null; // client Supabase
let user = null; // { id, email } ou { id: 'local' }
let db = emptyDb();
const listeners = new Set();
let syncTimer = null;
let syncing = false;
let lastSyncError = null;

function emptyDb() {
  return { workouts: {}, body_weights: {}, dirty: {}, deleted: {}, lastSync: null };
}

export const isConfigured = () =>
  !!(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('VOTRE') && !SUPABASE_ANON_KEY.includes('VOTRE'));

export const currentUser = () => user;
export const syncError = () => lastSyncError;
export const lastSync = () => db.lastSync;
export const pendingCount = () => Object.keys(db.dirty).length + Object.keys(db.deleted).length;

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  listeners.forEach((fn) => {
    try { fn(); } catch (e) { console.error(e); }
  });
}

const storageKey = () => `dkr:data:${user ? user.id : 'none'}`;

function persist() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(db));
  } catch (e) {
    console.error('Sauvegarde locale impossible', e);
  }
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(storageKey());
    db = raw ? { ...emptyDb(), ...JSON.parse(raw) } : emptyDb();
  } catch {
    db = emptyDb();
  }
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/* ---------- Authentification ---------- */

export async function init() {
  if (!isConfigured()) {
    // Mode local : pas de compte, tout reste sur cet appareil.
    user = { id: 'local', email: null, local: true };
    loadLocal();
    return user;
  }
  const { createClient } = await import(SUPABASE_CDN);
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  const { data } = await sb.auth.getSession();
  setUser(data.session?.user || null);
  sb.auth.onAuthStateChange((_evt, session) => {
    const u = session?.user || null;
    if ((u && u.id) !== (user && user.id)) {
      setUser(u);
      emit();
      if (u) setTimeout(sync, 0); // hors du callback (recommandé par Supabase)
    }
  });
  if (user) sync();
  return user;
}

function setUser(u) {
  user = u ? { id: u.id, email: u.email } : null;
  if (user) loadLocal();
  else db = emptyDb();
}

export async function signIn(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email, password) {
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: location.origin + location.pathname },
  });
  if (error) throw error;
  return !!data.session; // false si une confirmation par e-mail est demandée
}

export async function resetPassword(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + location.pathname,
  });
  if (error) throw error;
}

export async function updatePassword(password) {
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut() {
  if (pendingCount() > 0) await sync();
  await sb.auth.signOut();
  setUser(null);
  emit();
}

/* ---------- Lecture / écriture ---------- */

export function all(table) {
  return Object.values(db[table] || {});
}

export function get(table, id) {
  return db[table]?.[id] || null;
}

export function put(table, rec, { silent = false } = {}) {
  const now = new Date().toISOString();
  const r = { ...rec, updated_at: now };
  if (!r.id) r.id = uuid();
  if (!r.created_at) r.created_at = now;
  db[table][r.id] = r;
  db.dirty[`${table}:${r.id}`] = true;
  persist();
  scheduleSync();
  if (!silent) emit();
  return r;
}

export function remove(table, id) {
  delete db[table][id];
  delete db.dirty[`${table}:${id}`];
  db.deleted[`${table}:${id}`] = true;
  persist();
  scheduleSync();
  emit();
}

/** Remplace toutes les données (import d'une sauvegarde). */
export function importAll(data) {
  for (const t of TABLES) {
    for (const rec of data[t] || []) {
      if (!rec.id) continue;
      const { user_id, ...r } = rec;
      db[t][r.id] = r;
      db.dirty[`${t}:${r.id}`] = true;
    }
  }
  persist();
  scheduleSync(100);
  emit();
}

/* ---------- Synchronisation ---------- */

export function scheduleSync(delay = 1500) {
  if (!sb || !user) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, delay);
}

export async function flush() {
  clearTimeout(syncTimer);
  persist();
  if (sb && user && pendingCount()) await sync();
}

const COLUMNS = {
  workouts: ['id', 'date', 'kind', 'template', 'rest_type', 'status', 'comment', 'data', 'created_at', 'updated_at'],
  body_weights: ['id', 'date', 'weight_kg', 'note', 'created_at', 'updated_at'],
};

function toRow(table, rec) {
  const row = { user_id: user.id };
  for (const c of COLUMNS[table]) row[c] = rec[c] ?? null;
  return row;
}

export async function sync() {
  if (!sb || !user || syncing) return;
  if (!navigator.onLine) {
    lastSyncError = 'Hors ligne';
    emit();
    return;
  }
  syncing = true;
  const uid = user.id;
  try {
    // 1. Envoi des modifications locales
    for (const t of TABLES) {
      const keys = Object.keys(db.dirty).filter((k) => k.startsWith(t + ':'));
      const rows = keys.map((k) => db[t][k.slice(t.length + 1)]).filter(Boolean).map((r) => toRow(t, r));
      if (rows.length) {
        const sent = rows.map((r) => [r.id, r.updated_at]);
        const { error } = await sb.from(t).upsert(rows);
        if (error) throw error;
        // Ne retire le marqueur que si l'enregistrement n'a pas changé entre temps
        for (const [id, upd] of sent) {
          if (db[t][id]?.updated_at === upd) delete db.dirty[`${t}:${id}`];
        }
      }
      const dels = Object.keys(db.deleted).filter((k) => k.startsWith(t + ':')).map((k) => k.slice(t.length + 1));
      if (dels.length) {
        const { error } = await sb.from(t).delete().in('id', dels);
        if (error) throw error;
        dels.forEach((id) => delete db.deleted[`${t}:${id}`]);
      }
    }
    // 2. Récupération de tout (petits volumes : quelques centaines de lignes par an)
    for (const t of TABLES) {
      const remote = [];
      const page = 1000;
      for (let from = 0; ; from += page) {
        const { data, error } = await sb.from(t).select('*').order('id').range(from, from + page - 1);
        if (error) throw error;
        remote.push(...data);
        if (data.length < page) break;
      }
      if (!user || user.id !== uid) return; // déconnecté entre temps
      const next = {};
      for (const row of remote) {
        if (db.deleted[`${t}:${row.id}`]) continue;
        const { user_id, ...r } = row;
        if (r.weight_kg != null) r.weight_kg = Number(r.weight_kg);
        next[r.id] = r;
      }
      // Les modifications locales pas encore envoyées gardent la priorité
      for (const k of Object.keys(db.dirty)) {
        if (!k.startsWith(t + ':')) continue;
        const id = k.slice(t.length + 1);
        if (db[t][id]) next[id] = db[t][id];
      }
      db[t] = next;
    }
    db.lastSync = new Date().toISOString();
    lastSyncError = null;
    persist();
  } catch (e) {
    console.error('Synchro', e);
    lastSyncError = e.message || String(e);
  } finally {
    syncing = false;
    emit();
  }
}

window.addEventListener('online', () => scheduleSync(200));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
  else scheduleSync(300);
});
