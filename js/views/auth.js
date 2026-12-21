import * as store from '../store.js';
import { h, field, toast } from '../ui.js';

function translate(msg) {
  const m = String(msg || '');
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'E-mail pas encore confirmé : ouvre le lien reçu par e-mail.';
  if (/already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
  if (/at least 6/i.test(m)) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Pas de connexion internet.';
  return m;
}

export function renderAuth() {
  let mode = 'login';
  const email = h('input', { type: 'email', autocomplete: 'email', required: true, placeholder: 'ton@email.fr' });
  const pass = h('input', { type: 'password', autocomplete: 'current-password', required: true, minlength: 6, placeholder: '••••••••' });
  const err = h('p', { class: 'error' });
  const submit = h('button', { class: 'btn primary block', type: 'submit' }, 'Se connecter');
  const switchBtn = h('button', { class: 'link', type: 'button' }, 'Créer un compte');
  const forgot = h('button', { class: 'link', type: 'button' }, 'Mot de passe oublié');

  const setMode = (m) => {
    mode = m;
    submit.textContent = m === 'login' ? 'Se connecter' : 'Créer mon compte';
    switchBtn.textContent = m === 'login' ? 'Créer un compte' : 'J\'ai déjà un compte';
    pass.autocomplete = m === 'login' ? 'current-password' : 'new-password';
    err.textContent = '';
  };
  switchBtn.onclick = () => setMode(mode === 'login' ? 'signup' : 'login');
  forgot.onclick = async () => {
    if (!email.value) { err.textContent = 'Entre ton e-mail puis appuie à nouveau sur Mot de passe oublié.'; return; }
    try {
      await store.resetPassword(email.value.trim());
      toast('E-mail de réinitialisation envoyé');
    } catch (e) { err.textContent = translate(e.message); }
  };

  const form = h('form', { class: 'auth-form', onsubmit: async (e) => {
    e.preventDefault();
    err.textContent = '';
    submit.disabled = true;
    try {
      if (mode === 'login') await store.signIn(email.value.trim(), pass.value);
      else {
        const logged = await store.signUp(email.value.trim(), pass.value);
        if (!logged) {
          err.textContent = 'Compte créé. Ouvre le lien de confirmation reçu par e-mail, puis connecte toi.';
          setMode('login');
          err.textContent = 'Compte créé. Ouvre le lien de confirmation reçu par e-mail, puis connecte toi.';
        }
      }
    } catch (e2) {
      err.textContent = translate(e2.message);
    } finally {
      submit.disabled = false;
    }
  } },
    field('E-mail', email),
    field('Mot de passe', pass),
    err,
    submit,
    h('div', { class: 'row between' }, switchBtn, forgot),
  );

  return h('div', { class: 'auth' },
    h('img', { class: 'auth-logo', src: 'icons/icon-192.png', alt: '' }),
    h('h1', { class: 'brand big' }, 'Dark Knight Rise'),
    h('p', { class: 'muted tagline' }, 'La nuit appartient à ceux qui s\'entraînent.'),
    form,
  );
}
