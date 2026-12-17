import { getPostgresPool } from '../database/postgres';
import { isUuid } from '../utils/validation.utils';

export type StreamStatus = 'scheduled' | 'live' | 'completed' | 'cancelled';
export interface StreamRecord {
  _id: string;
  title: string;
  description: string | null;
  thumbnail: string | null;
  topics: string[];
  educator: { _id: string; name: string; avatar: string | null; bio: string | null; subject: string | null; followers: number };
  scheduledAt: Date;
  status: StreamStatus;
  isLive: boolean;
  isCompleted: boolean;
  isCancelled: boolean;
  viewers: number;
  uniqueViewers: string[];
  startedAt: Date | null;
  endedAt: Date | null;
  durationSeconds: number;
  callId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const SELECT_STREAM = `SELECT s.id AS "_id", s.title, s.description, s.thumbnail, s.topics,
  s.scheduled_at AS "scheduledAt", s.status,
  s.status = 'live' AS "isLive", s.status = 'completed' AS "isCompleted", s.status = 'cancelled' AS "isCancelled",
  s.started_at AS "startedAt", s.ended_at AS "endedAt", s.call_id AS "callId",
  s.created_at AS "createdAt", s.updated_at AS "updatedAt",
  COALESCE(floor(extract(epoch FROM (s.ended_at - s.started_at)))::int, 0) AS "durationSeconds",
  (SELECT count(*)::int FROM stream_viewers v WHERE v.stream_id = s.id) AS viewers,
  ARRAY(SELECT v.student_id FROM stream_viewers v WHERE v.stream_id = s.id ORDER BY v.first_joined_at, v.student_id) AS "uniqueViewers",
  json_build_object('_id', u.id, 'name', u.name, 'avatar', u.avatar, 'bio', p.bio, 'subject', p.subject,
    'followers', (SELECT count(*)::int FROM follows f WHERE f.educator_id = u.id)) AS educator
  FROM streams s JOIN users u ON u.id = s.educator_id JOIN educator_profiles p ON p.user_id = u.id`;

export const findUpcomingStreams = async (): Promise<StreamRecord[]> =>
  (await getPostgresPool().query<StreamRecord>(`${SELECT_STREAM}
    WHERE s.status = 'scheduled' AND s.scheduled_at >= now() ORDER BY s.scheduled_at, s.id`)).rows;

export const findStreamById = async (id: string): Promise<StreamRecord | null> => {
  if (!isUuid(id)) return null;
  const result = await getPostgresPool().query<StreamRecord>(`${SELECT_STREAM} WHERE s.id = $1`, [id]);
  return result.rows[0] ?? null;
};

export const createStream = async (data: {
  title: string; description?: string; educator: string; thumbnail?: string; topics?: string[]; scheduledAt: Date;
}): Promise<StreamRecord> => {
  const result = await getPostgresPool().query<{ id: string }>(`INSERT INTO streams
    (title, description, educator_id, thumbnail, topics, scheduled_at)
    VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
  [data.title.trim(), data.description, data.educator, data.thumbnail, data.topics ?? [], data.scheduledAt]);
  return (await findStreamById(result.rows[0]!.id))!;
};

export const transitionStream = async (id: string, educatorId: string, from: StreamStatus, to: StreamStatus,
  data: { callId?: string; startedAt?: Date; endedAt?: Date } = {}): Promise<StreamRecord | null> => {
  const result = await getPostgresPool().query(`UPDATE streams SET status = $4,
    call_id = COALESCE($5, call_id), started_at = COALESCE($6, started_at), ended_at = COALESCE($7, ended_at)
    WHERE id = $1 AND educator_id = $2 AND status = $3 RETURNING id`,
  [id, educatorId, from, to, data.callId, data.startedAt, data.endedAt]);
  return result.rowCount ? findStreamById(id) : null;
};

export const findStreamsByEducator = async (educatorId: string): Promise<StreamRecord[]> => {
  if (!isUuid(educatorId)) return [];
  return (await getPostgresPool().query<StreamRecord>(`${SELECT_STREAM}
    WHERE s.educator_id = $1 ORDER BY s.scheduled_at DESC, s.id`, [educatorId])).rows;
};

export const findStreamsByEducatorIds = async (educatorIds: string[]): Promise<StreamRecord[]> => {
  if (!educatorIds.length || educatorIds.some(id => !isUuid(id))) return [];
  return (await getPostgresPool().query<StreamRecord>(`${SELECT_STREAM}
    WHERE s.educator_id = ANY($1::uuid[]) AND s.status <> 'cancelled'
    ORDER BY s.scheduled_at DESC, s.id`, [educatorIds])).rows;
};

export const addUniqueViewer = async (streamId: string, studentId: string): Promise<void> => {
  await getPostgresPool().query(`INSERT INTO stream_viewers (stream_id, student_id)
    SELECT id, $2::uuid FROM streams WHERE id = $1 AND status = 'live'
    ON CONFLICT DO NOTHING`, [streamId, studentId]);
};

export const findCompletedStreamsByEducator = async (educatorId: string): Promise<StreamRecord[]> => {
  if (!isUuid(educatorId)) return [];
  return (await getPostgresPool().query<StreamRecord>(`${SELECT_STREAM}
    WHERE s.educator_id = $1 AND s.status = 'completed' ORDER BY s.ended_at DESC, s.id`, [educatorId])).rows;
};
