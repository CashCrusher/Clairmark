import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getEnv } from '../env';
import { createSupabaseAdmin } from '../supabase/server';
import { dataDir } from './json-store';

/**
 * Stockage des captures de preuve dans Supabase Storage (bucket public
 * « captures »). Chemin : <auditId>/<fichier>.png — auditId aléatoire, donc
 * chemin imprévisible. En l'absence de configuration Supabase (développement
 * hors ligne / tests), repli sur data/captures/<auditId>/.
 */

export const CAPTURES_BUCKET = 'captures';

export function capturesRemoteEnabled(): boolean {
  const env = getEnv();
  return Boolean(env.supabaseUrl && env.supabaseSecretKey);
}

/**
 * Dossier racine où le moteur dépose les captures avant leur envoi vers
 * Supabase Storage. Sur Vercel, le dossier de l'application est en lecture
 * seule : on écrit dans /tmp (tmpdir), puis le fichier part au bucket.
 */
export function capturePublicDir(): string {
  return process.env.VERCEL ? os.tmpdir() : dataDir();
}

export function localCaptureDir(auditId: string): string {
  return path.join(capturePublicDir(), 'captures', auditId);
}

/**
 * Envoie les captures locales d'un audit dans Supabase Storage puis efface la
 * copie disque. Renvoie le nombre de fichiers envoyés. Une erreur d'envoi
 * laisse le fichier local (le parcours d'audit n'échoue jamais pour une capture).
 */
export async function uploadAuditCaptures(auditId: string): Promise<number> {
  if (!capturesRemoteEnabled()) return 0;
  const dir = localCaptureDir(auditId);
  let files: string[];
  try {
    files = await fs.readdir(dir);
  } catch {
    return 0;
  }
  const pngs = files.filter((name) => name.endsWith('.png')).sort();
  if (pngs.length === 0) return 0;
  const admin = createSupabaseAdmin();
  const bucket = admin.storage.from(CAPTURES_BUCKET);
  let uploaded = 0;
  let allOk = true;
  for (const file of pngs) {
    try {
      const data = await fs.readFile(path.join(dir, file));
      const { error } = await bucket.upload(`${auditId}/${file}`, data, {
        contentType: 'image/png',
        cacheControl: '31536000',
        upsert: true,
      });
      if (error) {
        allOk = false;
        console.error(`[clairmark] envoi capture ${auditId}/${file} : ${error.message}`);
      } else {
        uploaded += 1;
      }
    } catch (error) {
      allOk = false;
      console.error(`[clairmark] lecture capture ${auditId}/${file}`, error);
    }
  }
  if (allOk) await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  return uploaded;
}

/** Supprime les captures d'un audit dans Supabase Storage (ou sur disque en repli). */
export async function deleteAuditCaptures(auditId: string): Promise<void> {
  await fs.rm(localCaptureDir(auditId), { recursive: true, force: true }).catch(() => undefined);
  if (!capturesRemoteEnabled()) return;
  try {
    const admin = createSupabaseAdmin();
    const bucket = admin.storage.from(CAPTURES_BUCKET);
    const { data } = await bucket.list(auditId, { limit: 1000 });
    if (data && data.length > 0) {
      await bucket.remove(data.map((item) => `${auditId}/${item.name}`));
    }
  } catch (error) {
    console.error(`[clairmark] suppression des captures de ${auditId}`, error);
  }
}

/** URL publique Supabase Storage d'une capture (chemin relatif au bucket). */
export function publicCaptureUrl(objectPath: string): string | null {
  if (!capturesRemoteEnabled()) return null;
  const admin = createSupabaseAdmin();
  const { data } = admin.storage.from(CAPTURES_BUCKET).getPublicUrl(objectPath);
  return data.publicUrl || null;
}

/** Lit une capture dans le bucket ; renvoie null si absente ou Supabase non configuré. */
export async function downloadCapture(objectPath: string): Promise<Uint8Array | null> {
  if (!capturesRemoteEnabled()) return null;
  try {
    const admin = createSupabaseAdmin();
    const { data, error } = await admin.storage.from(CAPTURES_BUCKET).download(objectPath);
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  } catch {
    return null;
  }
}
