import dotenv from 'dotenv';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

export const backendDir = fileURLToPath(new URL('../', import.meta.url));
dotenv.config({
  path: [new URL('../.env.postgres.local', import.meta.url), new URL('../.env', import.meta.url)]
    .map(fileURLToPath),
  quiet: true,
});

export function createClient() {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error('DATABASE_URL is missing. Start npm run db:local or configure your PostgreSQL connection.');
  }
  return new pg.Client({ connectionString: process.env.DATABASE_URL });
}
