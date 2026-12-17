import { Response } from 'express';
import * as notificationRepo from '../repositories/notification.repository';
import * as educatorsService from './educators.service';
import * as userRepo from '../repositories/user.repository';
import * as followRepo from '../repositories/follow.repository';

const clients = new Map<string, Response>();

export const addClient = (userId: string, res: Response) => {
  clients.set(userId, res);
};

export const removeClient = (userId: string) => {
  clients.delete(userId);
};

export const sendNotificationToUser = (userId: string, notification: object) => {
  const client = clients.get(userId);
  if (client) {
    client.write(`data: ${JSON.stringify(notification)}\n\n`);
  }
};

export const subscribeToEducator = async (studentId: string, educatorId: string) => {
  // Legacy in-app subscription routes share the same follow relationship.
  // They do not opt the student into email alerts.
  await educatorsService.followEducator(educatorId, studentId);
  return { message: 'Subscribed successfully' };
};

export const unsubscribeFromEducator = async (studentId: string, educatorId: string) => {
  await educatorsService.unfollowEducator(educatorId, studentId);
  return { message: 'Unsubscribed successfully' };
};

export const getSubscribedEducators = async (studentId: string) => {
  const student = await userRepo.findUserById(studentId);
  if (!student) throw new Error('Student not found');
  return followRepo.findFollowedEducators(studentId);
};

/**
 * Inserts one notification per follower when an educator goes live.
 * Best-effort: errors are logged but do not abort the stream-start flow.
 * Also fires the in-memory SSE event for any followers currently connected.
 */
export const notifyFollowersStreamStarted = async (params: {
  educatorId: string;
  streamId: string;
  streamTitle: string;
}) => {
  const { educatorId, streamId, streamTitle } = params;
  try {
    const notifications = await notificationRepo.notifyFollowersForStream(streamId);
    for (const notification of notifications) {
      sendNotificationToUser(notification.recipient, {
        type: 'stream-started',
        educatorId,
        streamId,
        title: notification.title,
        message: notification.message,
      });
    }
  } catch (err) {
    console.warn('[Notifications] notifyFollowersStreamStarted failed:', err);
  }
};

export const listNotificationsForUser = async (userId: string) => {
  return notificationRepo.findNotificationsForUser(userId);
};

export const markAllNotificationsRead = async (userId: string) => {
  await notificationRepo.markAllReadForUser(userId);
  return { message: 'All notifications marked as read' };
};
