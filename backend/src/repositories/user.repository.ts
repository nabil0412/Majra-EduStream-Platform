import { getPostgresPool } from '../database/postgres';
import { isUuid } from '../utils/validation.utils';
import { findFollowedEducators } from './follow.repository';

export interface NotificationPreferences {
  emailNotifications: boolean;
  streamStarted: boolean;
  streamScheduled: boolean;
}

export interface StudentProfile {
  _id: string;
  id: string;
  name: string;
  email: string;
  role: 'student';
  avatar: string | null;
  interests: string[];
  notificationPreferences: NotificationPreferences;
  createdAt: Date;
  updatedAt: Date;
  followedEducators: Awaited<ReturnType<typeof findFollowedEducators>>;
}

export const findUserById = async (id: string): Promise<StudentProfile | null> => {
  if (!isUuid(id)) return null;
  const result = await getPostgresPool().query(`
    SELECT id AS "_id", id, name, email, role, avatar, interests,
           notification_preferences AS "notificationPreferences",
           created_at AS "createdAt", updated_at AS "updatedAt"
    FROM users WHERE id = $1 AND role = 'student'`, [id]);
  if (!result.rows[0]) return null;
  return { ...result.rows[0], followedEducators: await findFollowedEducators(id) };
};

export const updateUserById = async (id: string, updates: {
  name?: string;
  avatar?: string;
  interests?: string[];
  notificationPreferences?: Partial<NotificationPreferences>;
}): Promise<StudentProfile | null> => {
  if (!isUuid(id)) return null;
  const result = await getPostgresPool().query(`
    UPDATE users SET
      name = COALESCE($2, name),
      avatar = COALESCE($3, avatar),
      interests = COALESCE($4::text[], interests),
      notification_preferences = notification_preferences || COALESCE($5::jsonb, '{}'::jsonb)
    WHERE id = $1 AND role = 'student' RETURNING id`,
  [id, updates.name?.trim(), updates.avatar, updates.interests,
    updates.notificationPreferences ? JSON.stringify(updates.notificationPreferences) : null]);
  return result.rowCount ? findUserById(id) : null;
};
