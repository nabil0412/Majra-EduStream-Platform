import { Response } from 'express';
import User from '../models/user.model';
import Educator from '../models/educator.model';
import * as notificationRepo from '../repositories/notification.repository';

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
  const student = await User.findById(studentId);
  if (!student) throw new Error('Student not found');

  const alreadyFollowing = student.followedEducators?.some((id) => id.toString() === educatorId);
  if (alreadyFollowing) throw new Error('Already subscribed to this educator');

  await User.findByIdAndUpdate(studentId, { $push: { followedEducators: educatorId } });
  return { message: 'Subscribed successfully' };
};

export const unsubscribeFromEducator = async (studentId: string, educatorId: string) => {
  const student = await User.findById(studentId);
  if (!student) throw new Error('Student not found');

  await User.findByIdAndUpdate(studentId, { $pull: { followedEducators: educatorId } });
  return { message: 'Unsubscribed successfully' };
};

export const getSubscribedEducators = async (studentId: string) => {
  const student = await User.findById(studentId).populate('followedEducators', 'name email');
  if (!student) throw new Error('Student not found');
  return (student.followedEducators || []).filter(Boolean);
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
    const [educator, followers] = await Promise.all([
      Educator.findById(educatorId).select('name'),
      User.find({ followedEducators: educatorId }).select('_id'),
    ]);
    if (!followers.length) return;

    const educatorName = educator?.name ?? 'An educator';
    const docs = followers.map(f => ({
      recipient: f._id,
      educator: educatorId,
      stream: streamId,
      type: 'stream-started' as const,
      title: `${educatorName} is live`,
      message: `${educatorName} just started streaming: "${streamTitle}"`,
      read: false,
    }));

    await notificationRepo.insertManyNotifications(docs);

    for (const f of followers) {
      sendNotificationToUser(f._id.toString(), {
        type: 'stream-started',
        educatorId,
        streamId,
        title: `${educatorName} is live`,
        message: `${educatorName} just started streaming: "${streamTitle}"`,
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
