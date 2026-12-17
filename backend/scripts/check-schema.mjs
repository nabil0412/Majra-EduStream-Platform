import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from './database.mjs';

const client = createClient();
let checks = 0;
async function reject(sql, values, code) {
  await client.query('SAVEPOINT expected_failure');
  try {
    await client.query(sql, values);
  } catch (error) {
    await client.query('ROLLBACK TO SAVEPOINT expected_failure');
    assert.equal(error.code, code);
    checks++;
    return;
  }
  assert.fail(`Expected PostgreSQL error ${code}`);
}

try {
  await client.connect();
  await client.query('BEGIN');
  const student = randomUUID();
  const educator = randomUUID();
  const stream = randomUUID();
  const email = `${student}@example.test`;
  await client.query(`INSERT INTO users (id, name, email, password_hash, role, interests)
    VALUES ($1, 'Student', $2, 'fixture-only', 'student', ARRAY['Physics']),
           ($3, 'Educator', $4, 'fixture-only', 'educator', '{}')`,
  [student, email, educator, `${educator}@example.test`]);
  await client.query('INSERT INTO educator_profiles (user_id, subject) VALUES ($1, $2)', [educator, 'Physics']);
  await reject(`INSERT INTO users (name, email, password_hash, role) VALUES ('Duplicate', $1, 'x', 'student')`, [email], '23505');
  await reject(`INSERT INTO users (name, email, password_hash, role) VALUES ('Invalid', $1, 'x', 'admin')`, [`invalid-${email}`], '23514');
  await reject('INSERT INTO educator_profiles (user_id) VALUES ($1)', [student], '23514');
  await reject("UPDATE users SET role = 'educator' WHERE id = $1", [student], '23514');
  await client.query(`INSERT INTO streams (id, educator_id, title, scheduled_at, topics)
    VALUES ($1, $2, 'Physics lesson', now() + interval '1 day', ARRAY['Physics'])`, [stream, educator]);
  await client.query('INSERT INTO follows (student_id, educator_id) VALUES ($1, $2)', [student, educator]);
  const follow = await client.query('SELECT email_alerts_enabled FROM follows WHERE student_id = $1 AND educator_id = $2', [student, educator]);
  assert.equal(follow.rows[0].email_alerts_enabled, false);
  checks++;
  await reject('INSERT INTO follows (student_id, educator_id) VALUES ($1, $2)', [student, educator], '23505');
  await reject('INSERT INTO follows (student_id, educator_id) VALUES ($1, $1)', [educator], '23514');
  await client.query('INSERT INTO stream_viewers (stream_id, student_id) VALUES ($1, $2)', [stream, student]);
  await reject('INSERT INTO stream_viewers (stream_id, student_id) VALUES ($1, $2)', [stream, student], '23505');
  await reject('INSERT INTO stream_viewers (stream_id, student_id) VALUES ($1, $2)', [stream, educator], '23514');
  await client.query(`INSERT INTO stream_viewers (stream_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [stream, student]);
  const count = await client.query('SELECT count(*)::int AS count FROM stream_viewers WHERE stream_id = $1', [stream]);
  assert.equal(count.rows[0].count, 1);
  checks++;
  await reject("UPDATE streams SET status = 'live' WHERE id = $1", [stream], '23514');
  await client.query("UPDATE streams SET status = 'live', started_at = now() WHERE id = $1", [stream]);
  await client.query(`INSERT INTO notifications (recipient_id, stream_id, title, message)
    VALUES ($1, $2, 'Educator is live', 'Physics lesson has started')`, [student, stream]);
  await reject(`INSERT INTO notifications (recipient_id, stream_id, title, message)
    VALUES ($1, $2, 'Duplicate', '')`, [student, stream], '23505');
  await reject(`INSERT INTO notifications (recipient_id, stream_id, title, message)
    VALUES ($1, $2, 'Invalid recipient', '')`, [educator, stream], '23514');
  await client.query('UPDATE notifications SET read_at = now() WHERE recipient_id = $1 AND stream_id = $2', [student, stream]);
  await client.query("UPDATE streams SET status = 'completed', ended_at = now() WHERE id = $1", [stream]);
  await client.query(`INSERT INTO streams (educator_id, title, scheduled_at, status)
    VALUES ($1, 'Cancelled lesson', now(), 'cancelled')`, [educator]);
  checks++;
  await client.query('DELETE FROM users WHERE id = $1', [educator]);
  for (const [table, column, value] of [
    ['streams', 'educator_id', educator],
    ['follows', 'educator_id', educator],
    ['stream_viewers', 'stream_id', stream],
    ['notifications', 'stream_id', stream],
  ]) {
    const result = await client.query(`SELECT count(*)::int AS count FROM ${table} WHERE ${column} = $1`, [value]);
    assert.equal(result.rows[0].count, 0);
    checks++;
  }
  console.log(`Passed ${checks} PostgreSQL schema checks. Test records rolled back.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.query('ROLLBACK').catch(() => {});
  await client.end();
}
