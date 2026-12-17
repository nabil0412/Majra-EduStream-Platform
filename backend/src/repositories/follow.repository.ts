import { getPostgresPool } from '../database/postgres';
import { isUuid } from '../utils/validation.utils';

export const addFollow = async (studentId: string, educatorId: string): Promise<boolean> => {
  if (!isUuid(studentId) || !isUuid(educatorId)) return false;
  const result = await getPostgresPool().query(`
    INSERT INTO follows (student_id, educator_id) VALUES ($1, $2)
    ON CONFLICT DO NOTHING RETURNING student_id`, [studentId, educatorId]);
  return result.rowCount === 1;
};

export const removeFollow = async (studentId: string, educatorId: string): Promise<boolean> => {
  if (!isUuid(studentId) || !isUuid(educatorId)) return false;
  const result = await getPostgresPool().query(`
    DELETE FROM follows WHERE student_id = $1 AND educator_id = $2 RETURNING student_id`, [studentId, educatorId]);
  return result.rowCount === 1;
};

export const findFollowedEducators = async (studentId: string) => {
  if (!isUuid(studentId)) return [];
  const result = await getPostgresPool().query(`
    SELECT u.id AS "_id", u.name, u.email, u.avatar,
           f.email_alerts_enabled AS "emailAlertsEnabled"
    FROM follows f JOIN users u ON u.id = f.educator_id
    WHERE f.student_id = $1 ORDER BY f.created_at DESC, u.id`, [studentId]);
  return result.rows as Array<{ _id: string; name: string; email: string; avatar: string | null; emailAlertsEnabled: boolean }>;
};
