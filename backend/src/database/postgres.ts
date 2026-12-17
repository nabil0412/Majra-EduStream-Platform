import { Pool } from 'pg';

let pool: Pool | undefined;

export const getPostgresPool = (): Pool => {
  if (!pool) {
    if (!process.env.DATABASE_URL?.trim()) {
      throw new Error('DATABASE_URL is required for PostgreSQL authentication');
    }
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      connectionTimeoutMillis: 5000,
    });
    pool.on('error', (error) => console.error('PostgreSQL idle connection error:', error.message));
  }
  return pool;
};

export const closePostgresPool = async (): Promise<void> => {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
};
