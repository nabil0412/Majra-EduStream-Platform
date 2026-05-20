import Notification from '../models/notification.model';

export const insertManyNotifications = (docs: Array<Record<string, unknown>>) =>
  Notification.insertMany(docs, { ordered: false });

export const findNotificationsForUser = (userId: string, limit = 50) =>
  Notification.find({ recipient: userId })
    .populate('educator', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(limit);

export const markAllReadForUser = (userId: string) =>
  Notification.updateMany({ recipient: userId, read: false }, { $set: { read: true } });

export const markOneReadForUser = (notificationId: string, userId: string) =>
  Notification.updateOne(
    { _id: notificationId, recipient: userId },
    { $set: { read: true } }
  );
