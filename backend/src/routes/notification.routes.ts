import { Router } from 'express';
import {
    getSubscribedEducators,
    listNotifications,
    readAllNotifications,
    subscribeToEducator,
    unsubscribeFromEducator,
} from '../controllers/notification.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

router.get('/list', protect, listNotifications);
router.post('/read-all', protect, readAllNotifications);
router.get('/educators', protect, getSubscribedEducators);
router.post('/subscribe/:educatorId', protect, subscribeToEducator);
router.delete('/unsubscribe/:educatorId', protect, unsubscribeFromEducator);

export default router;
