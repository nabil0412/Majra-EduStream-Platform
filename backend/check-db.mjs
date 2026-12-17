import { createClient } from './scripts/database.mjs';

const client = createClient();
try {
  await client.connect();
  const counts = await client.query(`SELECT
    (SELECT count(*)::int FROM users) AS users,
    (SELECT count(*)::int FROM educator_profiles) AS educators,
    (SELECT count(*)::int FROM streams) AS streams,
    (SELECT count(*)::int FROM follows) AS follows,
    (SELECT count(*)::int FROM stream_viewers) AS viewers,
    (SELECT count(*)::int FROM notifications) AS notifications`);
  console.table(counts.rows);
} finally {
  await client.end();
}
