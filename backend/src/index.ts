console.log('Starting server...');
import dotenv from 'dotenv';
import path from 'node:path';
dotenv.config({ path: [path.resolve(__dirname, '../.env.postgres.local'), path.resolve(__dirname, '../.env')] });

import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getPostgresPool } from './database/postgres';

import authRoutes from './routes/auth.routes';
import educatorDashboardRoutes from './routes/educator-dashboard.routes';
import educatorStreamsRoutes from './routes/educator-streams.routes';
import educatorsRoutes from './routes/educators.routes';
import notificationRoutes from './routes/notification.routes';
import profileRoutes from './routes/profile.routes';
import streamsRoutes from './routes/streams.routes';

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(helmet());
app.use(express.json());

// Every real route lives under /api, so CloudFront can send /api/* to the
// load balancer and everything else to the website files in S3.
const api = express.Router();
api.use('/auth', authRoutes);
api.use('/educators', educatorsRoutes);
api.use('/streams', streamsRoutes);
api.use('/educator/streams', educatorStreamsRoutes);
api.use('/profile', profileRoutes);
api.use('/notifications', notificationRoutes);
api.use('/educator', educatorDashboardRoutes);
app.use('/api', api);

// Health check. The load balancer calls this directly, so it stays outside /api.
app.get('/', (_req, res) => {
  res.json({ message: 'EduStream API is running' });
});

getPostgresPool().query('SELECT 1')
  .then(() => {
    console.log('Connected to PostgreSQL');
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database connection error:', err);
  });
