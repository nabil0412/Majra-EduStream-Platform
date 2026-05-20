import { Router } from 'express';
import {
    discoverEducators,
    followEducator,
    getEducatorProfile,
    unfollowEducator,
    updateEducatorProfile,
} from '../controllers/educators.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// GET /educators/discover  (Phase 3)
router.get('/discover', protect, discoverEducators);

// GET /educators/profile/:id  (Phase 2)
router.get('/profile/:id', protect, getEducatorProfile);

// PUT /educators/profile/:id  (Phase 2) — protected
router.put('/profile/:id', protect, updateEducatorProfile);

// POST /educators/:id/follow  (Phase 3)
router.post('/:id/follow', protect, followEducator);

// DELETE /educators/:id/unfollow  (Phase 3)
router.delete('/:id/unfollow', protect, unfollowEducator);

export default router;
