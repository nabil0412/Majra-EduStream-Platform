import dns from 'dns';
dns.setServers(['8.8.8.8']);
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGO_URI);
const users = await mongoose.connection.db.collection('users').find({}).sort({ createdAt: -1 }).limit(3).toArray();
const educators = await mongoose.connection.db.collection('educators').find({}).sort({ createdAt: -1 }).limit(3).toArray();

console.log('\n=== LATEST USERS ===');
users.forEach(u => console.log({ name: u.name, email: u.email, streamUserId: u.streamUserId || 'MISSING', streamToken: u.streamToken ? u.streamToken.slice(0,30)+'...' : 'MISSING' }));

console.log('\n=== LATEST EDUCATORS ===');
educators.forEach(e => console.log({ name: e.name, email: e.email, streamUserId: e.streamUserId || 'MISSING', streamToken: e.streamToken ? e.streamToken.slice(0,30)+'...' : 'MISSING' }));

await mongoose.disconnect();
