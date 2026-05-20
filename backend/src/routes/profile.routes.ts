import { Router } from 'express';
import { getStudentProfile, updateStudentProfile } from '../controllers/profile.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

router.get('/student/:id', protect, getStudentProfile);
router.put('/student/:id', protect, updateStudentProfile);

export default router;
