import * as notificationRepo from '../repositories/notification.repository';
import * as educatorsService from './educators.service';
import * as userRepo from '../repositories/user.repository';
import * as followRepo from '../repositories/follow.repository';
import * as snsService from './sns.service';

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
 * Followers see it by asking /api/notifications/list, so any server can answer.
 * Also sends the SNS email to the educator's confirmed subscribers.
 */
export const notifyFollowersStreamStarted = async (params: {
  educatorId: string;
  streamId: string;
  streamTitle: string;
}) => {
  const { educatorId, streamId } = params;
  try {
    const notifications = await notificationRepo.notifyFollowersForStream(streamId);
    // The saved alerts above are the source of truth. The email goes out once
    // per stream, because a second call for the same stream saves no new alerts.
    if (notifications.length > 0) {
      void snsService.publishStreamStarted(educatorId, notifications[0].title, notifications[0].message);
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
