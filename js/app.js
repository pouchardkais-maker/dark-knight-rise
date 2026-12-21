// Point d'entrée : authentification, navigation, coque de l'appli.

import * as store from './store.js';
import { h, svgIcon, batSvg } from './ui.js';
import { renderAuth } from './views/auth.js';
import { renderHome } from './views/home.js';
import { renderSession } from './views/session.js';
import { renderHistory, renderWorkoutDetail } from './views/history.js';
import { renderProgress } from './views/progress.js';
import { renderExercise } from './views/exercise.js';
import { renderWeight } from './views/weight.js';
import { renderSettings } from './views/settings.js';

const TABS = [
  { path: '', label: 'Accueil', icon: 'home' },
  { path: 'historique', label: 'Historique', icon: 'history' },
  { path: 'progression', label: 'Progression', icon: 'chart' },
  { path: 'poids', label: 'Poids', icon: 'scale' },
];

const ROUTES = {
  '': { render: renderHome, title: 'Dark Knight Rise' },
  historique: { render: renderHistory, title: 'Historique' },
  progression: { render: renderProgress, title: 'Progression' },
  poids: { render: renderWeight, title: 'Poids' },
  seance: { render: renderSession, full: true, stable: true },
  detail: { render: renderWorkoutDetail, title: 'Séance', back: true },
  exercice: { render: renderExercise, title: 'Exercice', back: true },
  reglages: { render: renderSettings, title: 'Réglages', back: true },
};

const root = document.getElementById('app');
const initialHash = location.hash;
let current = null;
let pendingRender = false;

export function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(new URLSearchParams(queryPart || ''));
  return { name: parts[0] || '', params: parts.slice(1), query };
}

export function go(path, { replace = false } = {}) {
  const target = '#/' + path;
  if (replace) history.replaceState(null, '', target);
  else location.hash = target;
  if (replace) render();
}

function header(route, r) {
  const status = store.syncError() ? 'off' : store.pendingCount() ? 'pending' : 'ok';
  const local = store.currentUser()?.local;
  return h('header', { class: 'topbar' },
    r.back
      ? h('button', { class: 'icon-btn', 'aria-label': 'Retour', onclick: () => (history.length > 1 ? history.back() : go('')) }, svgIcon('back'))
      : batSvg('brand-mark'),
    h('h1', { class: route.name === '' ? 'brand' : '' }, r.title),
    h('div', { class: 'topbar-actions' },
      local ? null : h('span', { class: `sync-dot ${status}`, title: status === 'ok' ? 'Synchronisé' : status === 'pending' ? 'Envoi en attente' : 'Hors ligne, les données sont gardées sur l\'appareil' }),
      h('button', { class: 'icon-btn', 'aria-label': 'Réglages', onclick: () => go('reglages') }, svgIcon('gear')),
    ),
  );
}

function tabbar(route) {
  return h('nav', { class: 'tabbar' },
    TABS.map((t) => h('a', {
      href: '#/' + t.path,
      class: `tab ${route.name === t.path ? 'active' : ''}`,
    }, svgIcon(t.icon), h('span', null, t.label))),
  );
}

export function render() {
  pendingRender = false;
  const user = store.currentUser();
  root.innerHTML = '';
  if (!user) {
    document.body.classList.remove('fullscreen');
    root.append(renderAuth());
    return;
  }
  const route = parseRoute();
  const r = ROUTES[route.name] || ROUTES[''];
  current = { route, r };
  document.body.classList.toggle('fullscreen', !!r.full);
  if (r.full) {
    root.append(r.render(route));
    return;
  }
  const main = h('main', { class: 'view' });
  root.append(header(route, r), main, tabbar(route));
  main.append(r.render(route));
  if (!r.back) window.scrollTo(0, 0);
}

function onStoreChange() {
  const active = document.activeElement;
  const typing = active && /INPUT|TEXTAREA|SELECT/.test(active.tagName) && root.contains(active);
  if (current?.r?.stable) {
    return; // l'éditeur de séance gère lui-même son affichage
  }
  if (typing || document.querySelector('.sheet-backdrop')) {
    pendingRender = true;
    // L'indicateur de synchro peut quand même être mis à jour
    updateSyncDot();
    return;
  }
  render();
}

function updateSyncDot() {
  const dot = document.querySelector('.sync-dot');
  if (!dot) return;
  const status = store.syncError() ? 'off' : store.pendingCount() ? 'pending' : 'ok';
  dot.className = `sync-dot ${status}`;
}

document.addEventListener('focusout', () => {
  setTimeout(() => { if (pendingRender && !document.querySelector('.sheet-backdrop')) onStoreChange(); }, 50);
});
document.addEventListener('sheetclosed', () => { if (pendingRender) onStoreChange(); });

window.addEventListener('hashchange', render);

function hideSplash() {
  const el = document.getElementById('splash');
  if (!el) return;
  const wait = Math.max(0, 1300 - performance.now());
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 500);
  }, wait);
}

async function boot() {
  try {
    await bootInner();
  } finally {
    hideSplash();
  }
}

async function bootInner() {
  try {
    await store.init();
  } catch (e) {
    console.error(e);
    root.innerHTML = '';
    root.append(h('div', { class: 'boot-error' },
      h('h2', null, 'Connexion impossible'),
      h('p', { class: 'muted' }, 'Vérifie ta connexion internet puis relance l\'appli.'),
      h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Réessayer')));
    return;
  }
  store.onChange(onStoreChange);
  // Lien de réinitialisation du mot de passe
  if (initialHash.includes('type=recovery')) {
    history.replaceState(null, '', '#/reglages?motdepasse=1');
  }
  render();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

boot();
