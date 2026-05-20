import { Router } from 'express';
import { protect } from '../middleware/auth.middleware';
import { getMyStreams, goLiveNow, scheduleStream } from '../controllers/educator-streams.controller';

const router = Router();

// POST /educator/streams/schedule
router.post('/schedule', protect, scheduleStream);

// POST /educator/streams/go-live
router.post('/go-live', protect, goLiveNow);

// GET /educator/streams
router.get('/', protect, getMyStreams);

export default router;
