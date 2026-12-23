-- Clairmark — schéma initial Supabase (Postgres + Storage)
-- À appliquer avec la connexion Postgres (DATABASE_URL, pooler port 6543).
-- Chaque table porte des colonnes indexées pour filtrer/trier, et une colonne
-- `data jsonb` qui contient l'entité complète (rapport, critères, preuves…)
-- afin de ne pas réécrire le moteur d'audit.
-- L'API Data n'est pas accordée aux nouvelles tables : RLS activé sans policy,
-- tous les accès passent par la connexion Postgres côté serveur.

create extension if not exists pgcrypto;

-- Profils applicatifs : id = auth.users.id (Supabase Auth gère les mots de passe).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists profiles_email_idx on public.profiles (lower(email));

create table if not exists public.organizations (
  id text primary key,
  name text not null,
  slug text not null,
  owner_user_id text,
  plan text not null default 'gratuit' check (plan in ('gratuit', 'pro')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists organizations_owner_idx on public.organizations (owner_user_id);

create table if not exists public.sites (
  id text primary key,
  organization_id text,
  url text not null,
  domain text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists sites_org_idx on public.sites (organization_id);
create index if not exists sites_domain_idx on public.sites (domain);

create table if not exists public.audits (
  id text primary key,
  site_id text not null,
  organization_id text,
  url text not null,
  domain text not null,
  status text not null check (status in ('en_attente', 'en_cours', 'termine', 'erreur')),
  score integer,
  band text,
  grid_version text,
  created_at timestamptz not null,
  started_at timestamptz,
  completed_at timestamptz,
  duration_ms integer,
  error_code text,
  data jsonb not null default '{}'::jsonb
);
create index if not exists audits_site_idx on public.audits (site_id, created_at desc);
create index if not exists audits_org_idx on public.audits (organization_id, created_at desc);
create index if not exists audits_domain_idx on public.audits (domain);
create index if not exists audits_status_idx on public.audits (status, created_at desc);
create index if not exists audits_score_idx on public.audits (score);
create index if not exists audits_created_idx on public.audits (created_at desc);

create table if not exists public.findings (
  id text primary key,
  audit_id text not null,
  criterion_id text not null,
  state text not null,
  earned integer not null default 0,
  max integer not null default 0,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists findings_audit_idx on public.findings (audit_id);
create index if not exists findings_criterion_idx on public.findings (criterion_id);

create table if not exists public.evidence (
  id text primary key,
  audit_id text not null,
  finding_id text,
  type text not null,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists evidence_audit_idx on public.evidence (audit_id);
create index if not exists evidence_finding_idx on public.evidence (finding_id);

create table if not exists public.reports (
  id text primary key,
  audit_id text not null,
  organization_id text,
  public_slug text not null unique,
  published_at timestamptz not null default now(),
  full_access boolean not null default true,
  score_at_publication integer not null default 0,
  data jsonb not null default '{}'::jsonb
);
create index if not exists reports_audit_idx on public.reports (audit_id);

create table if not exists public.badges (
  id text primary key,
  audit_id text not null,
  report_id text,
  organization_id text,
  issued_at timestamptz not null default now(),
  refresh_after timestamptz,
  grid_version text,
  data jsonb not null default '{}'::jsonb
);
create index if not exists badges_audit_idx on public.badges (audit_id);

create table if not exists public.subscriptions (
  id text primary key,
  organization_id text not null,
  provider text not null default 'stripe',
  plan text not null default 'pro',
  status text not null default 'inactive',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists subscriptions_org_idx on public.subscriptions (organization_id);

create table if not exists public.disputes (
  id text primary key,
  audit_id text not null,
  site_id text not null,
  organization_id text,
  criterion_id text not null,
  email text not null,
  status text not null default 'ouverte',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  data jsonb not null default '{}'::jsonb
);
create index if not exists disputes_audit_idx on public.disputes (audit_id);
create index if not exists disputes_status_idx on public.disputes (status, created_at desc);
create index if not exists disputes_email_idx on public.disputes (lower(email));

create table if not exists public.contact_requests (
  id text primary key,
  email text not null,
  status text not null default 'nouvelle',
  ip_hash text,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists contact_requests_created_idx on public.contact_requests (created_at desc);
create index if not exists contact_requests_status_idx on public.contact_requests (status);
create index if not exists contact_requests_email_idx on public.contact_requests (lower(email));

-- Plan d'action : rattaché à l'organisation + au site + au critère (survit aux relances).
create table if not exists public.checklist_items (
  id text primary key,
  organization_id text not null,
  site_id text not null,
  criterion_id text not null,
  done_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists checklist_site_idx on public.checklist_items (organization_id, site_id);
create unique index if not exists checklist_unique_item on public.checklist_items (organization_id, site_id, criterion_id);

create table if not exists public.rate_limit_events (
  id text primary key,
  scope text not null,
  key text not null,
  at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists rate_limit_events_scope_idx on public.rate_limit_events (scope, key, at desc);
create index if not exists rate_limit_events_at_idx on public.rate_limit_events (at);

create table if not exists public.grid_versions (
  id text primary key,
  version text not null,
  date date,
  data jsonb not null default '{}'::jsonb
);

-- Journal des actions d'administration (traçabilité).
create table if not exists public.admin_log (
  id text primary key,
  admin_email text,
  action text not null,
  target_type text,
  target_id text,
  details jsonb,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);

-- Aucun accès direct via l'API Data (anon/authenticated) : uniquement la connexion Postgres.
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.sites enable row level security;
alter table public.audits enable row level security;
alter table public.findings enable row level security;
alter table public.evidence enable row level security;
alter table public.reports enable row level security;
alter table public.badges enable row level security;
alter table public.subscriptions enable row level security;
alter table public.disputes enable row level security;
alter table public.contact_requests enable row level security;
alter table public.checklist_items enable row level security;
alter table public.rate_limit_events enable row level security;
alter table public.grid_versions enable row level security;
alter table public.admin_log enable row level security;

revoke all on table public.profiles, public.organizations, public.sites, public.audits,
  public.findings, public.evidence, public.reports, public.badges, public.subscriptions,
  public.disputes, public.contact_requests, public.checklist_items, public.rate_limit_events,
  public.grid_versions, public.admin_log from anon, authenticated;

-- Bucket de stockage des captures de preuve : lecture publique, écriture via la clé secrète.
-- Chemin imprévisible : <auditId>/<fichier>.png (auditId aléatoire de 20 caractères).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('captures', 'captures', true, 10485760, array['image/png'])
on conflict (id) do update set public = excluded.public, allowed_mime_types = excluded.allowed_mime_types;
