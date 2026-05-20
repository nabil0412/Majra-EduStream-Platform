import dns from 'dns';
dns.setServers(['8.8.8.8']);
import dotenv from 'dotenv';
dotenv.config();

import { StreamClient } from '@stream-io/node-sdk';

const client = new StreamClient(process.env.STREAM_API_KEY, process.env.STREAM_API_SECRET);

try {
  const response = await client.queryUsers({ payload: { filter_conditions: {}, limit: 20 } });
  const users = response.users ?? [];
  console.log(`\nFound ${users.length} users in Stream:\n`);
  users.forEach(u => console.log({ id: u.id, name: u.name, role: u.role, created_at: u.created_at }));
} catch (err) {
  console.error('Error querying Stream users:', err.message);
}
