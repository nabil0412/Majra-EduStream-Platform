console.log('Starting server...');
import dotenv from 'dotenv';
dotenv.config();

import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';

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

// Routes
app.use('/auth', authRoutes);
app.use('/educators', educatorsRoutes);
app.use('/streams', streamsRoutes);
app.use('/educator/streams', educatorStreamsRoutes);
app.use('/profile', profileRoutes);
app.use('/notifications', notificationRoutes);
app.use('/api/educator', educatorDashboardRoutes);

// Health check
app.get('/', (_req, res) => {
  res.json({ message: 'EduStream API is running' });
});

// Connect to MongoDB and start server
mongoose
  .connect(process.env.MONGO_URI as string)
  .then(() => {
    console.log('Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });
