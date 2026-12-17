import { getPostgresPool } from '../database/postgres';
import { isUuid } from '../utils/validation.utils';

export type AccountRole = 'student' | 'educator';

export interface Account {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: AccountRole;
  avatar?: string;
  interests: string[];
  bio?: string;
  subject?: string;
}

interface AccountRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: AccountRole;
  avatar: string | null;
  interests: string[];
  bio: string | null;
  subject: string | null;
}

const toAccount = (row: AccountRow): Account => ({
  _id: row.id,
  name: row.name,
  email: row.email,
  passwordHash: row.password_hash,
  role: row.role,
  avatar: row.avatar ?? undefined,
  interests: row.interests,
  bio: row.bio ?? undefined,
  subject: row.subject ?? undefined,
});

export const findAccountByEmail = async (email: string): Promise<Account | null> => {
  const result = await getPostgresPool().query<AccountRow>(`
    SELECT u.*, p.bio, p.subject
    FROM users u LEFT JOIN educator_profiles p ON p.user_id = u.id
    WHERE u.email = $1`, [email.trim().toLowerCase()]);
  return result.rows[0] ? toAccount(result.rows[0]) : null;
};

export const findPublicAccountById = async (id: string) => {
  if (!isUuid(id)) return null;
  const result = await getPostgresPool().query<{
    _id: string; name: string; role: AccountRole; avatar: string | null;
  }>('SELECT id AS "_id", name, role, avatar FROM users WHERE id = $1', [id]);
  return result.rows[0] ?? null;
};

export const createAccount = async (data: {
  name: string;
  email: string;
  passwordHash: string;
  role: AccountRole;
  avatar?: string;
  interests?: string[];
  bio?: string;
  subject?: string;
}): Promise<Account> => {
  const client = await getPostgresPool().connect();
  try {
    await client.query('BEGIN');
    const result = await client.query<AccountRow>(`
      INSERT INTO users (name, email, password_hash, role, avatar, interests)
      VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [data.name.trim(), data.email.trim().toLowerCase(), data.passwordHash,
      data.role, data.avatar ?? null, data.interests ?? []]);
    const row = result.rows[0]!;
    if (data.role === 'educator') {
      await client.query(`INSERT INTO educator_profiles (user_id, bio, subject)
        VALUES ($1, $2, $3)`, [row.id, data.bio ?? null, data.subject ?? null]);
    }
    await client.query('COMMIT');
    return toAccount({ ...row, bio: data.bio ?? null, subject: data.subject ?? null });
  } catch (error) {
    await client.query('ROLLBACK');
    if ((error as { code?: string }).code === '23505') throw new Error('Email already in use');
    throw error;
  } finally {
    client.release();
  }
};
