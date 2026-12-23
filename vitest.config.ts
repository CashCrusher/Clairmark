import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Les tests unitaires utilisent le stockage JSON local isolé (jamais la base Supabase).
    // Le stockage Postgres réel est vérifié par scripts/verify-app.mjs et verify-step6.mjs.
    env: { CLAIRMARK_STORAGE: 'json' },
  },
});
