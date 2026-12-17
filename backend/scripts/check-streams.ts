import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mock } from 'node:test';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import streamRoutes from '../src/routes/streams.routes';
import educatorStreamRoutes from '../src/routes/educator-streams.routes';
import dashboardRoutes from '../src/routes/educator-dashboard.routes';
import notificationRoutes from '../src/routes/notification.routes';
import { closePostgresPool, getPostgresPool } from '../src/database/postgres';
import { createAccount, type Account } from '../src/repositories/account.repository';
import { generateAccessToken } from '../src/utils/jwt.utils';

// Replace only the external video boundary; all HTTP routes and SQL are real.
import { streamVideoGateway as video } from '../src/services/stream-video.service';

async function main() {
  dotenv.config({ path: [path.resolve(__dirname, '../.env.postgres.local'), path.resolve(__dirname, '../.env')], quiet: true });
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  let configured = true;
  let failStart = false;
  const calls: string[] = [];
  mock.method(video, 'isStreamConfigured', () => configured);
  mock.method(video, 'generateStreamToken', (id: string) => configured ? `test-token-${id}` : null);
  mock.method(video, 'provisionStreamUser', async (input: { userId: string }) => ({ streamUserId: input.userId, streamToken: `test-token-${input.userId}` }));
  mock.method(video, 'startCall', async (id: string) => {
    if (failStart) throw new Error('Simulated video provider failure');
    calls.push(id);
    return id;
  });
  mock.method(video, 'endCall', async () => {});

  const app = express();
  app.use(express.json());
  app.use('/streams', streamRoutes);
  app.use('/educator/streams', educatorStreamRoutes);
  app.use('/api/educator', dashboardRoutes);
  app.use('/notifications', notificationRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  const base = `http://127.0.0.1:${address.port}`;
  const accounts: Account[] = [];
  const suffix = randomUUID();

  async function request(method: string, endpoint: string, account: Account, status: number, body?: unknown) {
    const response = await fetch(`${base}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${generateAccessToken(account._id, account.role)}` },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json() as any;
    assert.equal(response.status, status, `${endpoint}: ${JSON.stringify(data)}`);
    return data;
  }

  try {
    for (const [label, role] of [['student', 'student'], ['other', 'student'], ['teacher', 'educator'], ['second', 'educator']] as const) {
      accounts.push(await createAccount({ name: `${label} ${suffix}`, email: `${label}-${suffix}@example.test`, passwordHash: 'fixture-only', role }));
    }
    const [student, other, educator, second] = accounts as [Account, Account, Account, Account];
    await getPostgresPool().query('INSERT INTO follows (student_id, educator_id) VALUES ($1, $2)', [student._id, educator._id]);
    const input = { title: 'Scheduled Physics', topics: ['Physics'], scheduledAt: new Date(Date.now() + 86400000).toISOString() };
    await request('POST', '/educator/streams/schedule', student, 403, input);
    await request('POST', '/educator/streams/schedule', educator, 400, { ...input, scheduledAt: 'invalid' });
    await request('POST', '/educator/streams/schedule', educator, 400, { ...input, topics: [1] });
    const scheduled = await request('POST', '/educator/streams/schedule', educator, 201, input);
    const id = scheduled.stream._id;
    assert.equal(scheduled.stream.educator._id, educator._id);
    assert.equal(scheduled.stream.status, 'scheduled');
    assert.deepEqual(scheduled.stream.topics, ['Physics']);
    assert.equal((await request('GET', '/streams/feed', student, 200)).upcoming[0]._id, id);
    assert.deepEqual(await request('GET', '/streams/feed', other, 200), { live: [], upcoming: [], past: [] });
    assert.equal((await request('GET', '/educator/streams', educator, 200)).length, 1);
    assert.equal((await request('GET', `/api/educator/streams/upcoming/${educator._id}`, educator, 200))[0]._id, id);
    assert.equal((await request('GET', `/api/educator/streams/detail/${id}`, student, 200)).stream.id, id);
    assert.equal((await request('GET', '/notifications/list', student, 200)).length, 0);
    await request('POST', `/streams/${id}/start`, student, 403, {});
    await request('POST', `/streams/${id}/start`, second, 403, {});
    await request('GET', `/streams/${id}/token`, student, 400);

    configured = false;
    await request('POST', `/streams/${id}/start`, educator, 503, {});
    assert.equal((await request('GET', `/streams/${id}`, student, 200)).status, 'scheduled');
    configured = true;
    failStart = true;
    await request('POST', `/streams/${id}/start`, educator, 500, {});
    assert.equal((await request('GET', `/streams/${id}`, student, 200)).status, 'scheduled');
    assert.equal((await request('GET', '/notifications/list', student, 200)).length, 0);
    failStart = false;

    const started = await request('POST', `/streams/${id}/start`, educator, 200, {});
    assert.equal(started.callId, id);
    assert.equal((await request('GET', '/streams/feed', student, 200)).live[0]._id, id);
    assert.equal((await request('GET', '/notifications/list', student, 200)).length, 1);
    assert.equal((await request('GET', '/notifications/list', other, 200)).length, 0);
    await request('POST', `/streams/${id}/start`, educator, 200, {});
    assert.equal(calls.filter(call => call === id).length, 1);
    const notifications = await request('GET', '/notifications/list', student, 200);
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].educator._id, educator._id);
    assert.equal(notifications[0].type, 'stream-started');
    assert.equal(notifications[0].read, false);
    await request('POST', '/notifications/read-all', other, 200, {});
    assert.equal((await request('GET', '/notifications/list', student, 200))[0].read, false);
    await request('POST', '/notifications/read-all', student, 200, {});
    assert.equal((await request('GET', '/notifications/list', student, 200))[0].read, true);

    await request('GET', `/streams/${id}/token`, student, 200);
    await Promise.all([0, 1].map(() => request('GET', `/streams/${id}/token`, student, 200)));
    await request('GET', `/streams/${id}/token`, educator, 200);
    assert.equal((await request('GET', `/streams/${id}`, student, 200)).viewers, 1);
    await request('GET', `/streams/${id}/token`, other, 200);
    assert.equal((await request('GET', `/streams/${id}`, student, 200)).viewers, 2);

    // Set a known elapsed time without waiting, then verify derived analytics.
    await getPostgresPool().query("UPDATE streams SET started_at = now() - interval '120 seconds' WHERE id = $1", [id]);
    await request('POST', `/streams/${id}/end`, second, 403, {});
    const ended = await request('POST', `/streams/${id}/end`, educator, 200, {});
    assert.ok(ended.durationSeconds >= 120 && ended.durationSeconds < 130);
    assert.equal((await request('GET', '/streams/feed', student, 200)).past[0]._id, id);
    const stats = await request('GET', `/api/educator/stats/${educator._id}`, educator, 200);
    assert.equal(stats.totalStreams, 1);
    assert.equal(stats.avgViewers, 2);
    assert.equal(stats.followers, 1);
    assert.equal(stats.timeTaughtSeconds, ended.durationSeconds);
    const analytics = await request('GET', `/api/educator/analytics/${educator._id}`, educator, 200);
    assert.equal(analytics.totalViewers, 2);
    assert.equal(analytics.monthlyData.length, 12);
    assert.equal(analytics.topStreams[0].id, id);
    assert.equal((await request('GET', `/api/educator/streams/recent/${educator._id}`, educator, 200))[0]._id, id);
    assert.equal((await request('GET', `/api/educator/followers/${educator._id}`, educator, 200))[0]._id, student._id);
    await request('GET', `/streams/${id}/token`, student, 400);
    await request('POST', `/streams/${id}/start`, educator, 400, {});
    await request('POST', `/streams/${id}/cancel`, educator, 400, {});

    const toCancel = (await request('POST', '/educator/streams/schedule', educator, 201, { ...input, title: 'Cancelled' })).stream._id;
    await request('POST', `/streams/${toCancel}/cancel`, second, 403, {});
    assert.equal((await request('POST', `/streams/${toCancel}/cancel`, educator, 200, {})).stream.status, 'cancelled');
    assert.equal((await request('GET', '/streams/feed', student, 200)).upcoming.length, 0);
    assert.ok(!(await request('GET', '/streams/upcoming', student, 200)).some((stream: any) => stream._id === toCancel));
    await request('POST', `/streams/${toCancel}/start`, educator, 400, {});
    const liveNow = await request('POST', '/educator/streams/go-live', educator, 201, { title: 'Instant session' });
    assert.equal(liveNow.stream.status, 'live');
    await request('POST', `/streams/${liveNow.stream._id}/end`, educator, 200, {});
    assert.equal((await request('GET', '/notifications/list', student, 200)).length, 2);

    // Opting out of in-app live notifications must survive the SQL migration.
    await getPostgresPool().query(`UPDATE users SET notification_preferences = notification_preferences || '{"streamStarted":false}'::jsonb WHERE id = $1`, [student._id]);
    const quiet = await request('POST', '/educator/streams/go-live', educator, 201, { title: 'No alert' });
    assert.equal((await request('GET', '/notifications/list', student, 200)).length, 2);
    await request('POST', `/streams/${quiet.stream._id}/end`, educator, 200, {});
    await request('GET', '/streams/not-a-uuid', student, 404);
    console.log('Passed PostgreSQL stream lifecycle HTTP checks: scheduling, feeds, ownership, video failure, live alerts, unique viewers, cancellation, and dashboard analytics.');
  } finally {
    mock.restoreAll();
    await getPostgresPool().query('DELETE FROM users WHERE id = ANY($1::uuid[])', [accounts.map(account => account._id)]);
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await closePostgresPool();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
