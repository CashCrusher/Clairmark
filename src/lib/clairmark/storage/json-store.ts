import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Database } from '../domain';
import { GRID_V2 } from '../grid';
import { GRID_V3 } from '../grid-v3';
import { GRID_V4 } from '../grid-v4';
import { getEnv } from '../env';
import { getSql, withPgTransaction, type Queryable } from './pg';

/**
 * Stockage Clairmark.
 *
 * En production : Postgres Supabase via le pooler transaction (DATABASE_URL),
 * toutes les tables portent les colonnes utiles + `data jsonb` (entité complète).
 * Les lectures/écritures restent exposées par readDb/updateDb pour ne pas
 * réécrire le moteur ni les dépôts.
 * - readDb : UNE requête (agrégats json) → un seul aller-retour vers le pooler.
 * - updateDb : transaction verrouillée (pg_advisory_xact_lock), écritures
 *   groupées par table (jsonb_populate_recordset) pour rester court.
 *
 * Repli local JSON : utilisé uniquement par les tests unitaires et le script
 * d'import (`CLAIRMARK_STORAGE=json` ou absence de DATABASE_URL). Le fichier
 * JSON n'est jamais lu ni écrit quand DATABASE_URL est configuré.
 */

export const DB_FILENAME = 'clairmark-db.json';

export function dataDir(): string {
  return path.resolve(process.cwd(), getEnv().dataDir);
}

export function dbFile(): string {
  return path.join(dataDir(), DB_FILENAME);
}

/** Stockage Postgres actif dès que DATABASE_URL est fourni (sauf mode test explicite). */
export function usesPostgres(): boolean {
  return Boolean(getEnv().databaseUrl) && process.env.CLAIRMARK_STORAGE !== 'json';
}

export function emptyDb(): Database {
  return {
    schemaVersion: 1,
    users: [],
    organizations: [],
    sites: [],
    audits: [],
    findings: [],
    evidence: [],
    // La v2 et la v3 restent archivées telles quelles ; la v4 est la grille active.
    gridVersions: [GRID_V2, GRID_V3, GRID_V4],
    reports: [],
    badges: [],
    subscriptions: [],
    disputes: [],
    contactRequests: [],
    rateLimitEvents: [],
    checklistItems: [],
    adminLog: [],
  };
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

/* ============================== Postgres ================================== */

type CollectionKey = Exclude<keyof Database, 'schemaVersion'>;

interface TableSpec {
  table: string;
  id: (item: Record<string, unknown>) => string;
  castId?: string;
  /** Requête d'upsert groupé : $1 = tableau JSON de lignes (colonnes + data). */
  upsert: string;
  /** Transforme une entité en ligne (colonnes indexées + data). */
  row: (item: Record<string, unknown>) => Record<string, unknown>;
}

const iso = (value: unknown): string | null => {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const TABLE_SPECS: Record<CollectionKey, TableSpec> = {
  users: {
    table: 'profiles',
    id: (u) => String(u.id),
    castId: '::uuid',
    upsert: `insert into profiles (id, email, name, role, created_at, updated_at, data)
      select id, email, name, role, coalesce(created_at, now()), coalesce(updated_at, now()), data
      from jsonb_populate_recordset(null::profiles, $1::jsonb)
      on conflict (id) do update set email = excluded.email, name = excluded.name, role = excluded.role,
        updated_at = excluded.updated_at, data = excluded.data`,
    row: (u) => ({
      id: String(u.id),
      email: String(u.email),
      name: String(u.name ?? ''),
      role: String(u.role ?? 'user'),
      created_at: iso(u.createdAt),
      updated_at: iso(u.updatedAt),
      data: u,
    }),
  },
  organizations: {
    table: 'organizations',
    id: (o) => String(o.id),
    upsert: `insert into organizations (id, name, slug, owner_user_id, plan, created_at, updated_at, data)
      select id, name, slug, owner_user_id, plan, coalesce(created_at, now()), coalesce(updated_at, now()), data
      from jsonb_populate_recordset(null::organizations, $1::jsonb)
      on conflict (id) do update set name = excluded.name, slug = excluded.slug, owner_user_id = excluded.owner_user_id,
        plan = excluded.plan, updated_at = excluded.updated_at, data = excluded.data`,
    row: (o) => ({
      id: String(o.id),
      name: String(o.name),
      slug: String(o.slug),
      owner_user_id: (o.ownerUserId as string | null) ?? null,
      plan: String(o.plan ?? 'gratuit'),
      created_at: iso(o.createdAt),
      updated_at: iso(o.updatedAt),
      data: o,
    }),
  },
  sites: {
    table: 'sites',
    id: (s) => String(s.id),
    upsert: `insert into sites (id, organization_id, url, domain, widget_key, created_at, updated_at, data)
      select id, organization_id, url, domain, widget_key, coalesce(created_at, now()), coalesce(updated_at, now()), data
      from jsonb_populate_recordset(null::sites, $1::jsonb)
      on conflict (id) do update set organization_id = excluded.organization_id, url = excluded.url, domain = excluded.domain,
        widget_key = excluded.widget_key, updated_at = excluded.updated_at, data = excluded.data`,
    row: (s) => ({
      id: String(s.id),
      organization_id: (s.organizationId as string | null) ?? null,
      url: String(s.url),
      domain: String(s.domain),
      widget_key: (s.widgetKey as string | null) ?? null,
      created_at: iso(s.createdAt),
      updated_at: iso(s.updatedAt),
      data: s,
    }),
  },
  audits: {
    table: 'audits',
    id: (a) => String(a.id),
    upsert: `insert into audits (id, site_id, organization_id, url, domain, status, score, band, grid_version, created_at,
        started_at, completed_at, duration_ms, error_code, data)
      select id, site_id, organization_id, url, domain, status, score, band, grid_version, coalesce(created_at, now()),
        started_at, completed_at, duration_ms, error_code, data
      from jsonb_populate_recordset(null::audits, $1::jsonb)
      on conflict (id) do update set site_id = excluded.site_id, organization_id = excluded.organization_id, url = excluded.url,
        domain = excluded.domain, status = excluded.status, score = excluded.score, band = excluded.band,
        grid_version = excluded.grid_version, started_at = excluded.started_at, completed_at = excluded.completed_at,
        duration_ms = excluded.duration_ms, error_code = excluded.error_code, data = excluded.data`,
    row: (a) => ({
      id: String(a.id),
      site_id: String(a.siteId),
      organization_id: (a.organizationId as string | null) ?? null,
      url: String(a.url),
      domain: String(a.domain),
      status: String(a.status),
      score: (a.score as number | null) ?? null,
      band: (a.band as string | null) ?? null,
      grid_version: (a.gridVersion as string | null) ?? null,
      created_at: iso(a.createdAt),
      started_at: iso(a.startedAt),
      completed_at: iso(a.completedAt),
      duration_ms: (a.durationMs as number | null) ?? null,
      error_code: (a.errorCode as string | null) ?? null,
      data: a,
    }),
  },
  findings: {
    table: 'findings',
    id: (f) => String(f.id),
    upsert: `insert into findings (id, audit_id, criterion_id, state, earned, max, created_at, data)
      select id, audit_id, criterion_id, state, earned, max, coalesce(created_at, now()), data
      from jsonb_populate_recordset(null::findings, $1::jsonb)
      on conflict (id) do update set audit_id = excluded.audit_id, criterion_id = excluded.criterion_id,
        state = excluded.state, earned = excluded.earned, max = excluded.max, data = excluded.data`,
    row: (f) => ({
      id: String(f.id),
      audit_id: String(f.auditId),
      criterion_id: String(f.criterionId),
      state: String(f.state),
      earned: Number(f.earned ?? 0),
      max: Number(f.max ?? 0),
      created_at: iso(f.createdAt),
      data: f,
    }),
  },
  evidence: {
    table: 'evidence',
    id: (e) => String(e.id),
    upsert: `insert into evidence (id, audit_id, finding_id, type, created_at, data)
      select id, audit_id, finding_id, type, coalesce(created_at, now()), data
      from jsonb_populate_recordset(null::evidence, $1::jsonb)
      on conflict (id) do update set audit_id = excluded.audit_id, finding_id = excluded.finding_id,
        type = excluded.type, data = excluded.data`,
    row: (e) => ({
      id: String(e.id),
      audit_id: String(e.auditId),
      finding_id: (e.findingId as string | null) ?? null,
      type: String(e.type),
      created_at: iso(e.createdAt),
      data: e,
    }),
  },
  reports: {
    table: 'reports',
    id: (r) => String(r.id),
    upsert: `insert into reports (id, audit_id, organization_id, public_slug, published_at, full_access, score_at_publication, data)
      select id, audit_id, organization_id, public_slug, coalesce(published_at, now()), full_access, score_at_publication, data
      from jsonb_populate_recordset(null::reports, $1::jsonb)
      on conflict (id) do update set audit_id = excluded.audit_id, organization_id = excluded.organization_id,
        public_slug = excluded.public_slug, published_at = excluded.published_at, full_access = excluded.full_access,
        score_at_publication = excluded.score_at_publication, data = excluded.data`,
    row: (r) => ({
      id: String(r.id),
      audit_id: String(r.auditId),
      organization_id: (r.organizationId as string | null) ?? null,
      public_slug: String(r.publicSlug),
      published_at: iso(r.publishedAt),
      full_access: Boolean(r.fullAccess),
      score_at_publication: Number(r.scoreAtPublication ?? 0),
      data: r,
    }),
  },
  badges: {
    table: 'badges',
    id: (b) => String(b.id),
    upsert: `insert into badges (id, audit_id, report_id, organization_id, issued_at, refresh_after, grid_version, data)
      select id, audit_id, report_id, organization_id, coalesce(issued_at, now()), refresh_after, grid_version, data
      from jsonb_populate_recordset(null::badges, $1::jsonb)
      on conflict (id) do update set audit_id = excluded.audit_id, report_id = excluded.report_id,
        organization_id = excluded.organization_id, issued_at = excluded.issued_at, refresh_after = excluded.refresh_after,
        grid_version = excluded.grid_version, data = excluded.data`,
    row: (b) => ({
      id: String(b.id),
      audit_id: String(b.auditId),
      report_id: (b.reportId as string | null) ?? null,
      organization_id: (b.organizationId as string | null) ?? null,
      issued_at: iso(b.issuedAt),
      refresh_after: iso(b.refreshAfter),
      grid_version: (b.gridVersion as string | null) ?? null,
      data: b,
    }),
  },
  subscriptions: {
    table: 'subscriptions',
    id: (s) => String(s.id),
    upsert: `insert into subscriptions (id, organization_id, provider, plan, status, created_at, updated_at, data)
      select id, organization_id, provider, plan, status, coalesce(created_at, now()), coalesce(updated_at, now()), data
      from jsonb_populate_recordset(null::subscriptions, $1::jsonb)
      on conflict (id) do update set organization_id = excluded.organization_id, provider = excluded.provider,
        plan = excluded.plan, status = excluded.status, updated_at = excluded.updated_at, data = excluded.data`,
    row: (s) => ({
      id: String(s.id),
      organization_id: String(s.organizationId),
      provider: String(s.provider ?? 'stripe'),
      plan: String(s.plan ?? 'pro'),
      status: String(s.status ?? 'inactive'),
      created_at: iso(s.createdAt),
      updated_at: iso(s.updatedAt),
      data: s,
    }),
  },
  disputes: {
    table: 'disputes',
    id: (d) => String(d.id),
    upsert: `insert into disputes (id, audit_id, site_id, organization_id, criterion_id, email, status, created_at, resolved_at, data)
      select id, audit_id, site_id, organization_id, criterion_id, email, status, coalesce(created_at, now()), resolved_at, data
      from jsonb_populate_recordset(null::disputes, $1::jsonb)
      on conflict (id) do update set audit_id = excluded.audit_id, site_id = excluded.site_id,
        organization_id = excluded.organization_id, criterion_id = excluded.criterion_id, email = excluded.email,
        status = excluded.status, resolved_at = excluded.resolved_at, data = excluded.data`,
    row: (d) => ({
      id: String(d.id),
      audit_id: String(d.auditId),
      site_id: String(d.siteId),
      organization_id: (d.organizationId as string | null) ?? null,
      criterion_id: String(d.criterionId),
      email: String(d.email),
      status: String(d.status),
      created_at: iso(d.createdAt),
      resolved_at: iso(d.resolvedAt),
      data: d,
    }),
  },
  contactRequests: {
    table: 'contact_requests',
    id: (c) => String(c.id),
    upsert: `insert into contact_requests (id, email, status, ip_hash, created_at, data)
      select id, email, status, ip_hash, coalesce(created_at, now()), data
      from jsonb_populate_recordset(null::contact_requests, $1::jsonb)
      on conflict (id) do update set email = excluded.email, status = excluded.status, ip_hash = excluded.ip_hash, data = excluded.data`,
    row: (c) => ({
      id: String(c.id),
      email: String(c.email),
      status: String(c.status),
      ip_hash: (c.ipHash as string | null) ?? null,
      created_at: iso(c.createdAt),
      data: c,
    }),
  },
  rateLimitEvents: {
    table: 'rate_limit_events',
    id: (r) => String(r.id),
    upsert: `insert into rate_limit_events (id, scope, key, at, data)
      select id, scope, key, coalesce(at, now()), data
      from jsonb_populate_recordset(null::rate_limit_events, $1::jsonb)
      on conflict (id) do update set scope = excluded.scope, key = excluded.key, at = excluded.at, data = excluded.data`,
    row: (r) => ({
      id: String(r.id),
      scope: String(r.scope),
      key: String(r.key),
      at: iso(r.at),
      data: r,
    }),
  },
  checklistItems: {
    table: 'checklist_items',
    id: (c) => String(c.id),
    upsert: `insert into checklist_items (id, organization_id, site_id, criterion_id, done_at, data)
      select id, organization_id, site_id, criterion_id, coalesce(done_at, now()), data
      from jsonb_populate_recordset(null::checklist_items, $1::jsonb)
      on conflict (id) do update set organization_id = excluded.organization_id, site_id = excluded.site_id,
        criterion_id = excluded.criterion_id, done_at = excluded.done_at, data = excluded.data`,
    row: (c) => ({
      id: String(c.id),
      organization_id: String(c.organizationId),
      site_id: String(c.siteId),
      criterion_id: String(c.criterionId),
      done_at: iso(c.doneAt),
      data: c,
    }),
  },
  gridVersions: {
    table: 'grid_versions',
    id: (g) => String(g.id),
    upsert: `insert into grid_versions (id, version, date, data)
      select id, version, date, data from jsonb_populate_recordset(null::grid_versions, $1::jsonb)
      on conflict (id) do update set version = excluded.version, date = excluded.date, data = excluded.data`,
    row: (g) => ({
      id: String(g.id),
      version: String(g.version),
      date: iso(g.date)?.slice(0, 10) ?? null,
      data: g,
    }),
  },
  adminLog: {
    table: 'admin_log',
    id: (l) => String(l.id),
    upsert: `insert into admin_log (id, admin_email, action, target_type, target_id, details, created_at, data)
      select id, admin_email, action, target_type, target_id, details, coalesce(created_at, now()), data
      from jsonb_populate_recordset(null::admin_log, $1::jsonb)
      on conflict (id) do nothing`,
    row: (l) => ({
      id: String(l.id),
      admin_email: (l.adminEmail as string | null) ?? null,
      action: String(l.action),
      target_type: (l.targetType as string | null) ?? null,
      target_id: (l.targetId as string | null) ?? null,
      details: (l.details as Record<string, unknown> | null) ?? null,
      created_at: iso(l.createdAt),
      data: l,
    }),
  },
};

export function parseJsonRow(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

async function upsertRows(q: Queryable, key: CollectionKey, items: Record<string, unknown>[]): Promise<void> {
  if (items.length === 0) return;
  const spec = TABLE_SPECS[key];
  const rows = items.map((item) => spec.row(item));
  await q.unsafe(spec.upsert, [q.json(rows)]);
}

async function deleteRow(q: Queryable, key: CollectionKey, id: string): Promise<void> {
  const spec = TABLE_SPECS[key];
  // Nom de table issu d'une constante interne ; paramètre lié pour l'identifiant.
  // Pas de fragment unsafe à cheval sur le pool et la transaction (postgres.js).
  await q.unsafe(`delete from ${spec.table} where id = ${spec.castId ? `$1${spec.castId}` : '$1'}`, [id]);
}

/**
 * Charge l'instantané complet en UNE seule requête (un aller-retour vers le
 * pooler), via des agrégats json. Indispensable sur Supabase distant : les
 * requêtes parallèles sur une même connexion postgres.js ne sont pas fiables.
 */
async function loadDb(q: Queryable): Promise<Database> {
  const db = emptyDb();
  const rows = (await q`select
    (select coalesce(json_agg(data), '[]'::json) from profiles) as "users",
    (select coalesce(json_agg(data), '[]'::json) from organizations) as "organizations",
    (select coalesce(json_agg(data), '[]'::json) from sites) as "sites",
    (select coalesce(json_agg(data), '[]'::json) from audits) as "audits",
    (select coalesce(json_agg(data), '[]'::json) from findings) as "findings",
    (select coalesce(json_agg(data), '[]'::json) from evidence) as "evidence",
    (select coalesce(json_agg(data), '[]'::json) from grid_versions) as "gridVersions",
    (select coalesce(json_agg(data), '[]'::json) from reports) as "reports",
    (select coalesce(json_agg(data), '[]'::json) from badges) as "badges",
    (select coalesce(json_agg(data), '[]'::json) from subscriptions) as "subscriptions",
    (select coalesce(json_agg(data), '[]'::json) from disputes) as "disputes",
    (select coalesce(json_agg(data), '[]'::json) from contact_requests) as "contactRequests",
    (select coalesce(json_agg(data), '[]'::json) from rate_limit_events) as "rateLimitEvents",
    (select coalesce(json_agg(data), '[]'::json) from checklist_items) as "checklistItems",
    (select coalesce(json_agg(data), '[]'::json) from admin_log) as "adminLog"`) as Array<Record<string, unknown>>;
  const row = rows[0];
  if (!row) return db;
  for (const key of Object.keys(TABLE_SPECS) as CollectionKey[]) {
    const raw = row[key];
    let list: unknown = raw;
    if (typeof raw === 'string') {
      try {
        list = JSON.parse(raw) as unknown;
      } catch {
        list = [];
      }
    }
    const items: Record<string, unknown>[] = [];
    if (Array.isArray(list)) {
      for (const entry of list) {
        const parsed = parseJsonRow(entry);
        if (parsed) items.push(parsed);
      }
    }
    if (key === 'gridVersions') {
      db.gridVersions = items.length > 0 ? (items as unknown as Database['gridVersions']) : db.gridVersions;
    } else {
      (db[key] as unknown[]) = items;
    }
  }
  return db;
}

const LOCK_KEY = 918_273_645;

/* ============================ Repli JSON (tests) ========================== */

let lock: Promise<unknown> = Promise.resolve();

function withLock<T>(task: () => Promise<T>): Promise<T> {
  const next = lock.then(task, task);
  lock = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function readDbFile(): Promise<Database> {
  const file = dbFile();
  let raw: string;
  try {
    raw = await fs.readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyDb();
    throw error;
  }
  type RawChecklistItem = {
    id?: string;
    organizationId?: string;
    siteId?: string;
    auditId?: string;
    criterionId?: string;
    doneAt?: string;
  };
  const parsed = JSON.parse(raw) as Partial<Database> & { checklistItems?: RawChecklistItem[] };
  const base = emptyDb();
  const audits = parsed.audits ?? [];
  const checklistItems = (parsed.checklistItems ?? [])
    .map((item) => {
      if (item.siteId) return item as Database['checklistItems'][number];
      const audit = audits.find((a) => a.id === (item as RawChecklistItem).auditId);
      if (!audit) return null;
      return {
        id: item.id ?? `chk_${Math.random().toString(36).slice(2, 14)}`,
        organizationId: item.organizationId ?? audit.organizationId ?? '',
        siteId: audit.siteId,
        criterionId: item.criterionId ?? '',
        doneAt: item.doneAt ?? new Date().toISOString(),
      };
    })
    .filter((item): item is Database['checklistItems'][number] => Boolean(item && item.siteId && item.criterionId));
  return {
    ...base,
    ...parsed,
    schemaVersion: 1,
    users: (parsed.users ?? []).map((u) => ({ ...u, role: u.role === 'admin' ? 'admin' : 'user' })),
    contactRequests: parsed.contactRequests ?? [],
    checklistItems,
    disputes: parsed.disputes ?? [],
    adminLog: parsed.adminLog ?? [],
    gridVersions: parsed.gridVersions?.length ? parsed.gridVersions : base.gridVersions,
  };
}

async function writeDbFile(db: Database): Promise<void> {
  const dir = dataDir();
  await fs.mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `${DB_FILENAME}.${process.pid}.${Date.now()}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, dbFile());
}

/* ============================== API publique ============================== */

/** Lecture seule d'un instantané cohérent. */
export async function readDb(): Promise<Database> {
  if (usesPostgres()) {
    const sql = getSql();
    return loadDb(sql);
  }
  return withLock(() => readDbFile());
}

async function writeDiff(q: Queryable, before: Database, after: Database): Promise<void> {
  for (const key of Object.keys(TABLE_SPECS) as CollectionKey[]) {
    const spec = TABLE_SPECS[key];
    const oldItems = before[key] as unknown as Record<string, unknown>[];
    const newItems = after[key] as unknown as Record<string, unknown>[];
    const oldById = new Map<string, string>();
    for (const item of oldItems) oldById.set(spec.id(item), JSON.stringify(item));
    const newIds = new Set<string>();
    const changed: Record<string, unknown>[] = [];
    for (const item of newItems) {
      const id = spec.id(item);
      newIds.add(id);
      if (oldById.get(id) !== JSON.stringify(item)) changed.push(item);
    }
    // Un seul upsert groupé par table modifiée.
    await upsertRows(q, key, changed);
    for (const id of oldById.keys()) {
      if (!newIds.has(id)) await deleteRow(q, key, id);
    }
  }
}

/** Lecture + mutation + écriture atomiques, sérialisées (verrou Postgres en production). */
export function updateDb<T>(mutator: (db: Database) => T | Promise<T>): Promise<T> {
  if (usesPostgres()) {
    return withPgTransaction(async (tx) => {
      await tx`select pg_advisory_xact_lock(${LOCK_KEY})`;
      const before = await loadDb(tx);
      // Le mutateur reçoit une copie de travail : on compare avec l'instantané initial.
      const snapshot = JSON.parse(JSON.stringify(before)) as Database;
      const result = await mutator(before);
      await writeDiff(tx, snapshot, before);
      return result;
    });
  }
  return withLock(async () => {
    const db = await readDbFile();
    const result = await mutator(db);
    await writeDbFile(db);
    return result;
  });
}
