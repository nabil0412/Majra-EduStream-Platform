import { Router } from 'express';
import { cancelStream, endStream, getFeed, getStreamById, getStreamToken, getUpcomingStreams, startStream } from '../controllers/streams.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// GET /streams/feed
router.get('/feed', protect, getFeed);

// GET /streams/upcoming
router.get('/upcoming', protect, getUpcomingStreams);

// GET /streams/:id
router.get('/:id', protect, getStreamById);

// POST /streams/:id/start
router.post('/:id/start', protect, startStream);

// POST /streams/:id/end
router.post('/:id/end', protect, endStream);
router.post('/:id/cancel', protect, cancelStream);

// GET /streams/:id/token
router.get('/:id/token', protect, getStreamToken);

export default router;
