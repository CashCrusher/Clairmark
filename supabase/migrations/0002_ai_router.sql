-- Routeur IA Clairmark : état persistant par fournisseur (santé, cooldown,
-- compteurs requêtes/minute et /jour, dernier message d'erreur).
-- Serverless : pas d'état en mémoire, tout passe par cette table.

create table if not exists public.ai_provider_state (
  provider text primary key,
  healthy boolean not null default true,
  cooldown_until timestamptz,
  minute_window_start timestamptz,
  minute_count integer not null default 0,
  day date,
  day_count integer not null default 0,
  last_error text,
  last_error_at timestamptz,
  last_success_at timestamptz,
  updated_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);

alter table public.ai_provider_state enable row level security;

comment on table public.ai_provider_state is
  'État du routeur IA Clairmark (fournisseurs gratuits) : santé, cooldown, compteurs minute/jour, dernière erreur.';
