import EmbeddedPostgres from 'embedded-postgres';
import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const configPath = new URL('../.env.postgres.local', import.meta.url);
if (!existsSync(configPath)) {
  const password = randomBytes(24).toString('hex');
  writeFileSync(configPath, `DATABASE_URL=postgresql://postgres:${password}@127.0.0.1:5433/majra\n`, { mode: 0o600, flag: 'wx' });
}
const config = dotenv.parse(readFileSync(configPath));
const connection = new URL(config.DATABASE_URL);
if (!['127.0.0.1', 'localhost'].includes(connection.hostname)
    || connection.pathname !== '/majra') {
  throw new Error('db:local requires a localhost /majra URL in .env.postgres.local.');
}
const dataDirectory = fileURLToPath(new URL('../.postgres/data', import.meta.url));
const postgres = new EmbeddedPostgres({
  databaseDir: dataDirectory,
  user: decodeURIComponent(connection.username),
  password: decodeURIComponent(connection.password),
  port: Number(connection.port || 5433),
  persistent: true,
  authMethod: 'scram-sha-256',
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: () => {},
  onError: (message) => console.error(String(message).trim()),
});

try {
  if (!existsSync(new URL('../.postgres/data/PG_VERSION', import.meta.url))) {
    await postgres.initialise();
  }
  await postgres.start();
  const client = postgres.getPgClient('postgres', '127.0.0.1');
  await client.connect();
  try {
    const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', ['majra']);
    if (!result.rowCount) await client.query('CREATE DATABASE majra');
  } finally {
    await client.end();
  }
  console.log(`Local PostgreSQL ready at 127.0.0.1:${connection.port || 5433}/majra.`);
  console.log('Connection saved in ignored .env.postgres.local. Keep this terminal running.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
  await postgres.stop().catch(() => {});
}

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await postgres.stop();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
