import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as notificationService from '../services/notification.service';

export const subscribeToEducator = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const studentId = req.user?.userId as string;
    const educatorId = req.params.educatorId as string;
    const result = await notificationService.subscribeToEducator(studentId, educatorId);
    res.status(200).json(result);
  } catch (err: unknown) {
    const error = err as Error;
    res.status(400).json({ message: error.message });
  }
};

export const unsubscribeFromEducator = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const studentId = req.user?.userId as string;
    const educatorId = req.params.educatorId as string;
    const result = await notificationService.unsubscribeFromEducator(studentId, educatorId);
    res.status(200).json(result);
  } catch (err: unknown) {
    const error = err as Error;
    res.status(400).json({ message: error.message });
  }
};

export const getSubscribedEducators = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const studentId = req.user?.userId as string;
    const educators = await notificationService.getSubscribedEducators(studentId);
    res.status(200).json(educators);
  } catch (err: unknown) {
    const error = err as Error;
    res.status(404).json({ message: error.message });
  }
};

export const streamNotifications = (req: AuthRequest, res: Response): void => {
  const userId = req.user?.userId as string;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Connected to notifications' })}\n\n`);

  notificationService.addClient(userId, res);

  req.on('close', () => {
    notificationService.removeClient(userId);
  });
};

// GET /notifications/list — persisted notifications for the current user
export const listNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId as string;
    const notifications = await notificationService.listNotificationsForUser(userId);
    res.status(200).json(notifications);
  } catch (err: unknown) {
    const error = err as Error;
    res.status(500).json({ message: error.message });
  }
};

// POST /notifications/read-all — mark all notifications as read
export const readAllNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId as string;
    const result = await notificationService.markAllNotificationsRead(userId);
    res.status(200).json(result);
  } catch (err: unknown) {
    const error = err as Error;
    res.status(500).json({ message: error.message });
  }
};
