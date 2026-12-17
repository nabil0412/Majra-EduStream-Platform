import { getPostgresPool } from '../database/postgres';
import { isUuid } from '../utils/validation.utils';

export const notifyFollowersForStream = async (streamId: string) => {
  const result = await getPostgresPool().query<{ recipient: string; title: string; message: string }>(`
    INSERT INTO notifications (recipient_id, stream_id, title, message)
    SELECT f.student_id, s.id, u.name || ' is live',
      u.name || ' just started streaming: "' || s.title || '"'
    FROM streams s JOIN users u ON u.id = s.educator_id
    JOIN follows f ON f.educator_id = s.educator_id
    JOIN users student ON student.id = f.student_id
    WHERE s.id = $1 AND s.status = 'live'
      AND (student.notification_preferences ->> 'streamStarted')::boolean
    ON CONFLICT (recipient_id, stream_id) DO NOTHING
    RETURNING recipient_id AS recipient, title, message`, [streamId]);
  return result.rows;
};

export const findNotificationsForUser = async (userId: string, limit = 50) => {
  if (!isUuid(userId)) return [];
  const result = await getPostgresPool().query(`SELECT n.id AS "_id", n.recipient_id AS recipient,
    n.stream_id AS stream, 'stream-started' AS type, n.title, n.message,
    n.read_at IS NOT NULL AS read, n.created_at AS "createdAt",
    json_build_object('_id', u.id, 'name', u.name, 'avatar', u.avatar) AS educator
    FROM notifications n JOIN streams s ON s.id = n.stream_id JOIN users u ON u.id = s.educator_id
    WHERE n.recipient_id = $1 ORDER BY n.created_at DESC, n.id LIMIT $2`, [userId, limit]);
  return result.rows;
};

export const markAllReadForUser = async (userId: string) => {
  if (!isUuid(userId)) return;
  await getPostgresPool().query(`UPDATE notifications SET read_at = now()
    WHERE recipient_id = $1 AND read_at IS NULL`, [userId]);
};

export const markOneReadForUser = async (notificationId: string, userId: string) => {
  if (!isUuid(notificationId) || !isUuid(userId)) return;
  await getPostgresPool().query(`UPDATE notifications SET read_at = COALESCE(read_at, now())
    WHERE id = $1 AND recipient_id = $2`, [notificationId, userId]);
};
