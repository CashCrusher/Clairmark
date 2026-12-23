import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { Organization, Session, User } from '../domain';
import { getEnv } from '../env';
import { newId, readDb, updateDb } from '../storage/json-store';
import { randomToken, sha256Hex } from './tokens';

/**
 * Empreinte du jeton de session stockée en base. Si CLAIRMARK_SESSION_SECRET est
 * fourni, on utilise un HMAC-SHA256 avec ce secret (un vol du fichier de base ne
 * suffit alors pas à rejouer une session). Sans secret (développement/tests),
 * repli sur SHA-256 simple.
 */
function sessionTokenHash(token: string): string {
  const secret = getEnv().sessionSecret;
  if (!secret) return sha256Hex(token);
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

/**
 * Sessions serveur : jeton aléatoire dans un cookie httpOnly/secure/sameSite=lax,
 * seule l'empreinte SHA-256 est stockée en base. Expiration glissante de 30 jours.
 * La rotation a lieu à chaque connexion (nouveau jeton, ancien révoqué).
 */

export const SESSION_COOKIE = 'cm_session';
export const CSRF_COOKIE = 'cm_csrf';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SLIDING_REFRESH_MS = 60 * 1000;

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: Math.floor(SESSION_TTL_MS / 1000),
};

function newSessionRecord(userId: string, token: string, now: Date, ipHash?: string): Session {
  const nowIso = now.toISOString();
  return {
    id: newId('ses'),
    userId,
    tokenHash: sessionTokenHash(token),
    createdAt: nowIso,
    lastSeenAt: nowIso,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
    ipHash,
  };
}

/** Crée une session en base et renvoie le jeton brut (à poser dans le cookie). */
export async function createSession(userId: string, opts: { ipHash?: string; now?: Date } = {}): Promise<{ token: string; session: Session }> {
  const now = opts.now ?? new Date();
  const token = randomToken(32);
  const session = newSessionRecord(userId, token, now, opts.ipHash);
  await updateDb((db) => {
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now.getTime());
    db.sessions.push(session);
  });
  return { token, session };
}

/** Révoque une session par son jeton brut (déconnexion). */
export async function revokeSessionByToken(token: string): Promise<void> {
  if (!token) return;
  const hash = sessionTokenHash(token);
  await updateDb((db) => {
    db.sessions = db.sessions.filter((s) => s.tokenHash !== hash);
  });
}

/** Révoque toutes les sessions d'un utilisateur (déconnexion de partout, changement de mot de passe). */
export async function revokeAllSessions(userId: string): Promise<number> {
  let removed = 0;
  await updateDb((db) => {
    const before = db.sessions.length;
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    removed = before - db.sessions.length;
  });
  return removed;
}

export interface AuthContext {
  user: User;
  organization: Organization;
  session: Session;
  token: string;
}

/**
 * Valide un jeton brut sans dépendre des cookies (testable, réutilisable) :
 * vérifie l'empreinte, l'expiration, applique l'expiration glissante de 30 jours
 * et charge l'utilisateur et son organisation.
 */
export async function validateSessionToken(token: string, now = new Date()): Promise<AuthContext | null> {
  if (!token) return null;
  const hash = sessionTokenHash(token);
  const result = await updateDb((db) => {
    const session = db.sessions.find((s) => s.tokenHash === hash);
    if (!session) return null;
    if (new Date(session.expiresAt).getTime() <= now.getTime()) {
      db.sessions = db.sessions.filter((s) => s.id !== session.id);
      return null;
    }
    const user = db.users.find((u) => u.id === session.userId);
    if (!user) {
      db.sessions = db.sessions.filter((s) => s.id !== session.id);
      return null;
    }
    // Expiration glissante : chaque passage prolonge de 30 jours (écriture au plus d'une fois par minute).
    const lastSeen = new Date(session.lastSeenAt).getTime();
    if (now.getTime() - lastSeen > SLIDING_REFRESH_MS) {
      session.lastSeenAt = now.toISOString();
      session.expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
    }
    const organization = db.organizations.find((o) => o.ownerUserId === user.id) ?? null;
    return { session, user, organization };
  });
  if (!result?.organization) return null;
  return { user: result.user, organization: result.organization, session: result.session, token };
}

/** Valide le jeton du cookie, applique l'expiration glissante et charge l'utilisateur. */
export async function getAuthContext(): Promise<AuthContext | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return validateSessionToken(token);
}

/** Variante utilisable dans les routes API : renvoie null sans redirection. */
export async function getSessionTokenFromCookie(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

/** Compte les sessions actives d'un utilisateur (pour la page compte). */
export async function countActiveSessions(userId: string, now = new Date()): Promise<number> {
  const db = await readDb();
  return db.sessions.filter((s) => s.userId === userId && new Date(s.expiresAt).getTime() > now.getTime()).length;
}
