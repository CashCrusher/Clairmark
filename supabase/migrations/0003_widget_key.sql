-- Clairmark — clé publique du widget auto-actualisé (offres Pro et Agence).
-- Un site gratuit n'a pas de clé ; un site payant en a une, unique.

alter table public.sites add column if not exists widget_key text;

create unique index if not exists sites_widget_key_idx
  on public.sites (widget_key)
  where widget_key is not null;