import { getPostgresPool } from '../database/postgres';
import { isUuid } from '../utils/validation.utils';

export interface EducatorProfile {
  _id: string;
  id: string;
  name: string;
  email: string;
  role: 'educator';
  avatar: string | null;
  bio: string | null;
  cover: string | null;
  subject: string | null;
  followers: number;
  totalStreams: number;
  createdAt: Date;
  updatedAt: Date;
}

const PROFILE_SELECT = `SELECT u.id AS "_id", u.id, u.name, u.email, u.role, u.avatar,
  p.bio, p.cover, p.subject, u.created_at AS "createdAt",
  GREATEST(u.updated_at, p.updated_at) AS "updatedAt",
  (SELECT count(*)::int FROM follows f WHERE f.educator_id = u.id) AS followers,
  (SELECT count(*)::int FROM streams s WHERE s.educator_id = u.id AND s.status <> 'cancelled') AS "totalStreams"
  FROM users u JOIN educator_profiles p ON p.user_id = u.id`;

export const findEducatorById = async (id: string): Promise<EducatorProfile | null> => {
  if (!isUuid(id)) return null;
  const result = await getPostgresPool().query<EducatorProfile>(`${PROFILE_SELECT} WHERE u.id = $1`, [id]);
  return result.rows[0] ?? null;
};

export const updateEducatorById = async (id: string, updates: {
  name?: string; bio?: string; avatar?: string; cover?: string;
}): Promise<EducatorProfile | null> => {
  if (!isUuid(id)) return null;
  const client = await getPostgresPool().connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`UPDATE users SET name = COALESCE($2, name), avatar = COALESCE($3, avatar)
      WHERE id = $1 AND role = 'educator' RETURNING id`, [id, updates.name?.trim(), updates.avatar]);
    if (result.rowCount) {
      await client.query(`UPDATE educator_profiles SET bio = COALESCE($2, bio), cover = COALESCE($3, cover)
        WHERE user_id = $1`, [id, updates.bio, updates.cover]);
    }
    await client.query('COMMIT');
    return result.rowCount ? findEducatorById(id) : null;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const findEducators = async (search: string | undefined, limit: number): Promise<EducatorProfile[]> => {
  // strpos treats search input literally, including SQL wildcard characters.
  const result = await getPostgresPool().query<EducatorProfile>(`${PROFILE_SELECT}
    WHERE $1::text IS NULL OR strpos(lower(u.name), lower($1)) > 0
    ORDER BY followers DESC, u.name, u.id LIMIT $2`, [search || null, limit]);
  return result.rows;
};

export const findRecentFollowers = async (educatorId: string) => {
  if (!isUuid(educatorId)) return [];
  const result = await getPostgresPool().query<{ _id: string; name: string; joinedAt: Date }>(`
    SELECT u.id AS "_id", u.name, f.created_at AS "joinedAt"
    FROM follows f JOIN users u ON u.id = f.student_id
    WHERE f.educator_id = $1 ORDER BY f.created_at DESC, u.id`, [educatorId]);
  return result.rows.map(follower => ({
    ...follower, initials: follower.name.split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase(),
  }));
};
