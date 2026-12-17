import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import profileRoutes from '../src/routes/profile.routes';
import educatorRoutes from '../src/routes/educators.routes';
import notificationRoutes from '../src/routes/notification.routes';
import { closePostgresPool, getPostgresPool } from '../src/database/postgres';
import { createAccount, type Account } from '../src/repositories/account.repository';
import { generateAccessToken } from '../src/utils/jwt.utils';

async function main() {
  dotenv.config({ path: [path.resolve(__dirname, '../.env.postgres.local'), path.resolve(__dirname, '../.env')], quiet: true });
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  const suffix = randomUUID();
  const accounts: Account[] = [];
  const app = express();
  app.use(express.json());
  app.use('/profile', profileRoutes);
  app.use('/educators', educatorRoutes);
  app.use('/notifications', notificationRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  const base = `http://127.0.0.1:${address.port}`;

  async function request(method: string, endpoint: string, account: Account | null, status: number, body?: unknown) {
    const response = await fetch(`${base}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(account ? { Authorization: `Bearer ${generateAccessToken(account._id, account.role)}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json() as any;
    assert.equal(response.status, status, `${endpoint}: ${JSON.stringify(data)}`);
    assert.ok(!JSON.stringify(data).includes('password'));
    return data;
  }

  try {
    for (const [label, role] of [['student', 'student'], ['other', 'student'], ['teacher', 'educator'], ['second', 'educator']] as const) {
      accounts.push(await createAccount({
        name: `${label} ${suffix}`, email: `${label}-${suffix}@example.test`,
        passwordHash: 'fixture-only-not-a-real-login', role,
        interests: role === 'student' ? ['Physics'] : [], subject: role === 'educator' ? 'Physics' : undefined,
      }));
    }
    const [student, other, educator, second] = accounts as [Account, Account, Account, Account];
    const studentPath = `/profile/student/${student._id}`;
    const educatorPath = `/educators/profile/${educator._id}`;
    await request('GET', studentPath, null, 401);
    const original = await request('GET', studentPath, student, 200);
    assert.equal(original._id, student._id);
    assert.equal(original.id, student._id);
    assert.deepEqual(original.interests, ['Physics']);
    assert.deepEqual(original.followedEducators, []);

    await request('PUT', studentPath, other, 403, { name: 'Unauthorized' });
    await request('PUT', studentPath, student, 400, { name: ' ' });
    await request('PUT', studentPath, student, 400, { interests: ['Physics', 1] });
    await request('PUT', studentPath, student, 400, { notificationPreferences: { streamStarted: 'yes' } });
    await request('PUT', studentPath, student, 400, { notificationPreferences: { unknown: true } });
    const updated = await request('PUT', studentPath, student, 200, {
      name: ' Updated Student ', avatar: 'https://example.test/student.png', interests: ['Programming'],
      notificationPreferences: { emailNotifications: false }, role: 'educator', email: 'ignored@example.test',
    });
    assert.equal(updated.user.name, 'Updated Student');
    assert.equal(updated.user.role, 'student');
    assert.equal(updated.user.email, student.email);
    assert.deepEqual(updated.user.interests, ['Programming']);
    assert.deepEqual(updated.user.notificationPreferences, { emailNotifications: false, streamStarted: true, streamScheduled: false });
    const reloaded = await request('GET', studentPath, student, 200);
    assert.equal(reloaded.avatar, 'https://example.test/student.png');
    await request('GET', '/profile/student/not-a-uuid', student, 404);
    await request('GET', `/profile/student/${educator._id}`, student, 404);

    await request('PUT', educatorPath, second, 403, { bio: 'Unauthorized' });
    await request('PUT', educatorPath, student, 403, { bio: 'Unauthorized' });
    await request('PUT', educatorPath, educator, 400, { bio: {} });
    const teacherName = `Teacher % ${suffix}`;
    const teacher = await request('PUT', educatorPath, educator, 200, {
      name: teacherName, bio: 'Updated bio', cover: 'https://example.test/cover.png', avatar: 'https://example.test/teacher.png',
    });
    assert.equal(teacher.educator.name, teacherName);
    assert.equal(teacher.educator.bio, 'Updated bio');
    assert.equal(teacher.educator.cover, 'https://example.test/cover.png');
    assert.equal(teacher.educator.followers, 0);
    assert.equal((await request('GET', educatorPath, student, 200)).name, teacherName);

    const discovered = await request('GET', `/educators/discover?search=${suffix}&limit=100`, student, 200);
    assert.equal(discovered.length, 2);
    const literalSearch = await request('GET', `/educators/discover?search=${encodeURIComponent(`teacher % ${suffix}`)}`, student, 200);
    assert.equal(literalSearch.length, 1);
    assert.equal(literalSearch[0]._id, educator._id);
    await request('GET', '/educators/discover?limit=-1', student, 400);
    await request('GET', '/educators/discover?limit=abc', student, 400);
    assert.deepEqual(await request('GET', `/educators/discover?search=${encodeURIComponent(`' OR 1=1 -- ${suffix}`)}`, student, 200), []);

    const followPath = `/educators/${educator._id}/follow`;
    await request('POST', followPath, student, 200, {});
    await request('POST', followPath, student, 400, {});
    await request('POST', followPath, second, 400, {});
    await request('POST', '/educators/not-a-uuid/follow', student, 400, {});
    const followedProfile = await request('GET', studentPath, student, 200);
    assert.equal(followedProfile.followedEducators[0]._id, educator._id);
    assert.equal(followedProfile.followedEducators[0].emailAlertsEnabled, false);
    assert.equal((await request('GET', educatorPath, student, 200)).followers, 1);

    // Simultaneous requests must create one follow, never two counter updates.
    const statuses = await Promise.all([0, 1].map(async () => {
      const response = await fetch(`${base}${followPath}`, {
        method: 'POST', headers: { Authorization: `Bearer ${generateAccessToken(other._id, other.role)}` },
      });
      await response.json();
      return response.status;
    }));
    assert.deepEqual(statuses.sort(), [200, 400]);
    assert.equal((await request('GET', educatorPath, student, 200)).followers, 2);
    await request('DELETE', `/educators/${educator._id}/unfollow`, student, 200);
    await request('DELETE', `/educators/${educator._id}/unfollow`, student, 400);
    assert.equal((await request('GET', educatorPath, student, 200)).followers, 1);
    await request('DELETE', `/notifications/unsubscribe/${educator._id}`, other, 200);
    assert.equal((await request('GET', educatorPath, student, 200)).followers, 0);
    await request('POST', `/notifications/subscribe/${educator._id}`, student, 200, {});
    const subscribed = await request('GET', '/notifications/educators', student, 200);
    assert.equal(subscribed[0]._id, educator._id);
    assert.equal(subscribed[0].emailAlertsEnabled, false);
    await request('DELETE', `/notifications/unsubscribe/${educator._id}`, student, 200);
    assert.deepEqual((await request('GET', studentPath, student, 200)).followedEducators, []);
    assert.equal((await request('GET', educatorPath, student, 200)).followers, 0);
    console.log('Passed PostgreSQL profile/follow HTTP checks: persistence, ownership, discovery, validation, concurrent follows, and legacy subscription routes.');
  } finally {
    await getPostgresPool().query('DELETE FROM users WHERE id = ANY($1::uuid[])', [accounts.map(account => account._id)]);
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await closePostgresPool();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
