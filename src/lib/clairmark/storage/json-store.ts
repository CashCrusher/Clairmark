import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Database } from '../domain';
import { GRID_V2 } from '../grid';
import { getEnv } from '../env';

/**
 * Stockage local simple et durable : un fichier JSON unique, écrit de façon
 * atomique (fichier temporaire + renommage). Les accès sont sérialisés
 * dans le processus. Remplaçable plus tard par Supabase sans changer les types.
 */

export const DB_FILENAME = 'clairmark-db.json';

export function dataDir(): string {
  return path.resolve(process.cwd(), getEnv().dataDir);
}

export function dbFile(): string {
  return path.join(dataDir(), DB_FILENAME);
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
    gridVersions: [GRID_V2],
    reports: [],
    badges: [],
    subscriptions: [],
    disputes: [],
    contactRequests: [],
    rateLimitEvents: [],
    sessions: [],
    passwordResetTokens: [],
    checklistItems: [],
  };
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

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
  // Migration douce : les cases du plan d'action étaient liées à l'audit, elles sont
  // désormais rattachées à l'organisation + au site + au critère.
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
    sessions: parsed.sessions ?? [],
    passwordResetTokens: parsed.passwordResetTokens ?? [],
    checklistItems,
    disputes: parsed.disputes ?? [],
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

/** Lecture seule d'un instantané cohérent. */
export function readDb(): Promise<Database> {
  return withLock(() => readDbFile());
}

/** Lecture + mutation + écriture atomiques, sérialisées. */
export function updateDb<T>(mutator: (db: Database) => T | Promise<T>): Promise<T> {
  return withLock(async () => {
    const db = await readDbFile();
    const result = await mutator(db);
    await writeDbFile(db);
    return result;
  });
}
