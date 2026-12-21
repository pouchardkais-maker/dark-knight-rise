# Dark Knight Rise

Appli de suivi d'entraînement musculation : séances, séries, poids, reps, ressenti, repos, records, progression par cycle et par semaine, poids de corps.

Appli web installable (PWA) sur iPhone et ordinateur, hébergée sur GitHub Pages, données synchronisées avec Supabase.

## Mise en ligne (à faire une seule fois)

### 1. Créer les tables dans Supabase

1. Ouvre ton projet sur [supabase.com](https://supabase.com/dashboard).
2. Dans le menu de gauche, va dans **SQL Editor**, puis **New query**.
3. Copie tout le contenu du fichier [`supabase/schema.sql`](supabase/schema.sql), colle le, puis clique sur **Run**.
4. Tu dois voir « Success. No rows returned ».

### 2. Régler la connexion par e-mail

1. Dans Supabase, va dans **Authentication** puis **URL Configuration**.
2. Dans **Site URL**, mets : `https://pouchardkais-maker.github.io/dark-knight-rise/`
3. Ajoute la même adresse dans **Redirect URLs**, puis enregistre.

Les liens de confirmation de compte et de mot de passe oublié ramèneront ainsi vers l'appli.

### 3. Activer GitHub Pages

1. Sur GitHub, ouvre le dépôt `dark-knight-rise`, puis **Settings** puis **Pages** (menu de gauche).
2. Dans **Source**, choisis **Deploy from a branch**.
3. Dans **Branch**, choisis `main` et le dossier `/ (root)`, puis **Save**.
4. Attends une à deux minutes : l'appli est en ligne sur https://pouchardkais-maker.github.io/dark-knight-rise/

### 4. Installer sur l'iPhone

1. Ouvre l'adresse ci dessus dans **Safari**.
2. Crée ton compte (e-mail et mot de passe), confirme l'e-mail si demandé, puis connecte toi.
3. Appuie sur le bouton **Partager**, puis **Sur l'écran d'accueil**.

Sur l'ordinateur, ouvre la même adresse et connecte toi avec le même compte : les données sont les mêmes.

## Fonctionnement

La séance proposée suit la rotation Pecs / Épaules, Dos / Bras, Jambes, Bras, Dos / Épaules, Jambes, à partir de la dernière séance réellement faite. Après Jambes, l'appli regarde la séance d'avant pour savoir où reprendre. On peut toujours choisir une autre séance ou une séance libre.

La séance en cours est sauvegardée à chaque frappe, sur le téléphone puis sur Supabase. Sans réseau, tout reste sur l'appareil et part dès que la connexion revient (pastille en haut à droite : verte synchronisé, jaune envoi en attente, grise hors ligne).

Les records comptent la charge maximale et le nombre de reps maximal à une charge donnée. La première fois qu'un exercice est fait ne compte pas comme un record.

Un cycle commence à chaque séance Pecs / Épaules.

Sauvegarde : Réglages (roue en haut à droite) permet d'exporter en JSON (réimportable) ou en CSV (Excel).

## Structure

| Fichier | Rôle |
| --- | --- |
| `index.html`, `manifest.webmanifest`, `sw.js` | Page, installation et mode hors ligne |
| `js/config.js` | Adresse et clé publique Supabase |
| `js/data.js` | Exercices, séances types, rotation |
| `js/store.js` | Données locales et synchronisation |
| `js/stats.js` | Historique, records, cycles, semaines |
| `js/views/` | Les écrans |
| `supabase/schema.sql` | Tables et règles de sécurité |

Pour publier une mise à jour, augmente `VERSION` dans `sw.js` afin que les téléphones récupèrent la nouvelle version.

Aucune étape de compilation : ce sont des fichiers statiques. Pour tester en local : `python3 -m http.server` puis ouvrir http://localhost:8000.
