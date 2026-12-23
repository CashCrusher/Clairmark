import postgres, { type Sql, type TransactionSql } from 'postgres';
import { getEnv } from '../env';

/**
 * Connexion Postgres unique par processus vers Supabase (pooler transaction,
 * port 6543). `prepare: false` est requis en mode transaction : une requête
 * préparée n'est pas garantie sur la même connexion. Le pool est volontairement
 * limité (fonctions serveur sans état).
 */

declare global {
  // eslint-disable-next-line no-var
  var __clairmarkSql: Sql | undefined;
}

export function databaseUrl(): string {
  return getEnv().databaseUrl;
}

export function getSql(): Sql {
  const url = databaseUrl();
  if (!url) throw new Error('DATABASE_URL manquant : stockage Postgres indisponible.');
  if (!globalThis.__clairmarkSql) {
    globalThis.__clairmarkSql = postgres(url, {
      prepare: false,
      max: 5,
      idle_timeout: 10,
      connect_timeout: 15,
      // Le pooler Supabase présente un certificat interne : on chiffre la connexion
      // sans valider la chaîne locale (sslmode=require côté DATABASE_URL).
      ssl: /sslmode=disable/.test(url) ? false : { rejectUnauthorized: false },
      onnotice: () => undefined,
    });
  }
  return globalThis.__clairmarkSql;
}

export type Queryable = Sql | TransactionSql;

export async function withPgTransaction<T>(task: (tx: TransactionSql) => Promise<T>): Promise<T> {
  return getSql().begin(async (tx) => task(tx)) as Promise<T>;
}
