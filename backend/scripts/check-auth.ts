import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import bcrypt from 'bcryptjs';
import authRoutes from '../src/routes/auth.routes';
import { protect, type AuthRequest } from '../src/middleware/auth.middleware';
import { closePostgresPool, getPostgresPool } from '../src/database/postgres';

async function main() {
  dotenv.config({ path: [path.resolve(__dirname, '../.env.postgres.local'), path.resolve(__dirname, '../.env')], quiet: true });
  // This test creates no external Stream users and uses disposable JWT secrets.
  process.env.STREAM_API_KEY = '';
  process.env.STREAM_API_SECRET = '';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.JWT_REFRESH_SECRET = randomBytes(32).toString('hex');

  const app = express();
  app.use(express.json());
  app.use('/auth', authRoutes);
  app.get('/protected', protect, (req: AuthRequest, res) => res.json(req.user));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  const base = `http://127.0.0.1:${address.port}`;
  const suffix = randomUUID();
  const studentEmail = `student-${suffix}@example.test`;
  const educatorEmail = `educator-${suffix}@example.test`;
  const raceEmail = `race-${suffix}@example.test`;
  const password = `LocalTest!${randomBytes(12).toString('hex')}`;
  const avatar = 'https://example.test/avatar.png';

  async function post(endpoint: string, body: unknown, expected: number) {
    const response = await fetch(`${base}/auth${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json() as any;
    assert.equal(response.status, expected, `${endpoint}: ${JSON.stringify(data)}`);
    assert.ok(!JSON.stringify(data).includes('passwordHash'));
    assert.ok(!JSON.stringify(data).includes('password_hash'));
    assert.ok(!JSON.stringify(data).includes(password));
    return data;
  }

  try {
    const student = await post('/register/student', {
      name: ' Test Student ', email: ` ${studentEmail.toUpperCase()} `,
      password, interests: ['Physics'], avatar, role: 'educator',
    }, 201);
    assert.equal(student.user.name, 'Test Student');
    assert.equal(student.user.email, studentEmail);
    assert.equal(student.user.role, 'student');
    assert.match(student.user.id, /^[0-9a-f-]{36}$/);
    const stored = await getPostgresPool().query(`SELECT password_hash, interests FROM users WHERE id = $1`, [student.user.id]);
    assert.notEqual(stored.rows[0].password_hash, password);
    assert.ok(await bcrypt.compare(password, stored.rows[0].password_hash));
    assert.deepEqual(stored.rows[0].interests, ['Physics']);

    const educator = await post('/register/educator', {
      name: 'Test Educator', email: educatorEmail, password, bio: 'Physics teacher', subject: 'Physics', avatar,
    }, 201);
    const profile = await getPostgresPool().query('SELECT bio, subject FROM educator_profiles WHERE user_id = $1', [educator.educator.id]);
    assert.deepEqual(profile.rows, [{ bio: 'Physics teacher', subject: 'Physics' }]);
    assert.equal(educator.educator.bio, 'Physics teacher');

    for (const [email, role, id] of [
      [studentEmail, 'student', student.user.id],
      [educatorEmail, 'educator', educator.educator.id],
    ]) {
      const login = await post('/login', { email: ` ${email.toUpperCase()} `, password }, 200);
      assert.equal(login.user.id, id);
      assert.equal(login.user.role, role);
      assert.equal(login.user.avatar, avatar);
      const protectedResponse = await fetch(`${base}/protected`, {
        headers: { Authorization: `Bearer ${login.accessToken}` },
      });
      assert.equal(protectedResponse.status, 200);
      const identity = await protectedResponse.json() as any;
      assert.equal(identity.userId, id);
      assert.equal(identity.role, role);
      const refresh = await post('/refresh-token', { refreshToken: login.refreshToken }, 200);
      assert.equal((await fetch(`${base}/protected`, {
        headers: { Authorization: `Bearer ${refresh.accessToken}` },
      })).status, 200);
      await post('/refresh-token', { refreshToken: login.accessToken }, 401);
    }

    await post('/login', { email: studentEmail, password: 'WrongPassword!1' }, 401);
    await post('/login', { email: `missing-${suffix}@example.test`, password }, 401);
    await post('/login', { email: {}, password }, 401);
    await post('/register/educator', { name: 'Duplicate', email: studentEmail.toUpperCase(), password }, 400);
    await post('/register/student', { name: 'Duplicate', email: educatorEmail, password }, 400);
    await post('/register/student', { name: 'Invalid', email: 'invalid', password }, 400);
    await post('/register/student', { name: 'Invalid', email: studentEmail, password: 'weak' }, 400);
    await post('/register/educator', { name: ' ', email: educatorEmail, password }, 400);
    await post('/register/student', { name: 'Invalid', email: studentEmail, password, interests: 'Physics' }, 400);
    await post('/register/educator', { name: 'Invalid', email: educatorEmail, password, subject: {} }, 400);
    await post('/refresh-token', { refreshToken: 'invalid' }, 401);
    assert.equal((await fetch(`${base}/protected`)).status, 401);

    const race = await Promise.all(['student', 'educator'].map(async role => {
      const response = await fetch(`${base}/auth/register/${role}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Concurrent Signup', email: raceEmail, password }),
      });
      await response.json();
      return response.status;
    }));
    assert.deepEqual(race.sort(), [201, 400]);
    const raceAccounts = await getPostgresPool().query('SELECT role FROM users WHERE email = $1', [raceEmail]);
    assert.equal(raceAccounts.rowCount, 1);
    const raceProfiles = await getPostgresPool().query(`SELECT count(*)::int AS count FROM educator_profiles p
      JOIN users u ON p.user_id = u.id WHERE u.email = $1`, [raceEmail]);
    assert.equal(raceProfiles.rows[0].count, raceAccounts.rows[0].role === 'educator' ? 1 : 0);
    console.log('Passed PostgreSQL auth HTTP checks: both roles, password hashing, JWTs, refresh, validation, and concurrent duplicate signup.');
  } finally {
    await getPostgresPool().query('DELETE FROM users WHERE email = ANY($1::text[])', [[studentEmail, educatorEmail, raceEmail]]);
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await closePostgresPool();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
