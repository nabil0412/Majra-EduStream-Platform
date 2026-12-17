import bcrypt from 'bcryptjs';
import { createClient } from './database.mjs';

const connection = new URL(process.env.DATABASE_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(connection.hostname)) {
  throw new Error('Demo seeding is restricted to local PostgreSQL databases.');
}

const client = createClient();
try {
  await client.connect();
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(740113)');
  const passwordHash = await bcrypt.hash('MajraLocal!123', 12);
  const ids = {};
  for (const [role, name] of [['student', 'Demo Student'], ['educator', 'Demo Educator']]) {
    const email = `${role}@majra.local`;
    await client.query(`INSERT INTO users (name, email, password_hash, role, interests)
      VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING`,
    [name, email, passwordHash, role, role === 'student' ? ['Programming'] : []]);
    const result = await client.query('SELECT id, role FROM users WHERE email = $1', [email]);
    if (result.rows[0].role !== role) throw new Error(`Existing demo email has the wrong role: ${email}`);
    ids[role] = result.rows[0].id;
  }
  await client.query(`INSERT INTO educator_profiles (user_id, bio, subject)
    VALUES ($1, 'Local demonstration educator', 'Programming') ON CONFLICT DO NOTHING`, [ids.educator]);
  await client.query(`INSERT INTO follows (student_id, educator_id)
    VALUES ($1, $2) ON CONFLICT DO NOTHING`, [ids.student, ids.educator]);
  await client.query(`INSERT INTO streams (educator_id, title, description, topics, scheduled_at)
    SELECT $1::uuid, 'Introduction to PostgreSQL', 'A scheduled local demo session', ARRAY['Programming'], now() + interval '1 day'
    WHERE NOT EXISTS (SELECT 1 FROM streams WHERE educator_id = $1 AND title = 'Introduction to PostgreSQL')`, [ids.educator]);
  await client.query(`INSERT INTO streams
    (educator_id, title, description, topics, scheduled_at, status, started_at, ended_at)
    SELECT $1::uuid, 'Getting started with Majra', 'Completed sample data for the dashboard', ARRAY['Programming'],
      now() - interval '1 hour', 'completed', now() - interval '1 hour', now() - interval '30 minutes'
    WHERE NOT EXISTS (SELECT 1 FROM streams WHERE educator_id = $1 AND title = 'Getting started with Majra')`, [ids.educator]);
  await client.query(`INSERT INTO stream_viewers (stream_id, student_id)
    SELECT id, $2::uuid FROM streams WHERE educator_id = $1 AND title = 'Getting started with Majra'
    ON CONFLICT DO NOTHING`, [ids.educator, ids.student]);
  await client.query('COMMIT');
  console.log('Local demo data ready. Accounts: student@majra.local and educator@majra.local.');
  console.log('Demo-only password is documented in POSTGRESQL.md. Existing accounts were not overwritten.');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
