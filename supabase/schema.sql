-- Dark Knight Rise : schéma de la base Supabase
-- À coller dans Supabase > SQL Editor > New query, puis Run.
-- Le script peut être relancé sans risque.

-- Séances et repos
create table if not exists public.workouts (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  kind        text not null check (kind in ('session', 'rest')),
  template    text,                 -- pecs_epaules, dos_bras, jambes, bras, dos_epaules ou null
  rest_type   text,                 -- repos, voyage, blessure, autre
  status      text not null default 'done' check (status in ('in_progress', 'done')),
  comment     text,                 -- ressenti ou note
  data        jsonb,                -- exercices et séries : { exercises: [{ key, sets: [{ w, r }] }] }
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists workouts_user_date on public.workouts (user_id, date);

-- Pesées
create table if not exists public.body_weights (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  weight_kg   numeric(5, 2) not null check (weight_kg > 0),
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists body_weights_user_date on public.body_weights (user_id, date);

-- Sécurité : chaque compte ne voit et ne modifie que ses propres données
alter table public.workouts enable row level security;
alter table public.body_weights enable row level security;

drop policy if exists "workouts: propriétaire" on public.workouts;
create policy "workouts: propriétaire" on public.workouts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "body_weights: propriétaire" on public.body_weights;
create policy "body_weights: propriétaire" on public.body_weights
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.workouts to authenticated;
grant select, insert, update, delete on public.body_weights to authenticated;

-- Plus tard : une table "meals" pour l'onglet Alimentation suivra le même modèle
-- (id, user_id, date, data jsonb, created_at, updated_at + la même règle de sécurité).
