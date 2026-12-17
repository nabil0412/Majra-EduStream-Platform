import * as streamRepo from '../repositories/stream.repository';
import * as followRepo from '../repositories/follow.repository';
import * as accountRepo from '../repositories/account.repository';
import * as educatorRepo from '../repositories/educator.repository';
import { streamVideoGateway as streamVideo } from './stream-video.service';
import * as notificationService from './notification.service';
import { HttpError } from '../utils/http.utils';

export const getUpcomingStreams = () => streamRepo.findUpcomingStreams();

export const getStreamById = async (id: string) => {
  const stream = await streamRepo.findStreamById(id);
  if (!stream) throw new HttpError(404, 'Stream not found');
  return stream;
};

export const getFeed = async (studentId: string) => {
  const followed = await followRepo.findFollowedEducators(studentId);
  const streams = await streamRepo.findStreamsByEducatorIds(followed.map(educator => educator._id));
  return {
    live: streams.filter(stream => stream.isLive),
    upcoming: streams.filter(stream => stream.status === 'scheduled' && stream.scheduledAt >= new Date()),
    past: streams.filter(stream => stream.isCompleted),
  };
};

const parseInput = (input: Record<string, unknown>) => {
  if (typeof input.title !== 'string' || !input.title.trim()) throw new HttpError(400, 'title is required');
  for (const field of ['description', 'thumbnail'] as const) {
    if (input[field] !== undefined && typeof input[field] !== 'string') throw new HttpError(400, `${field} must be a string`);
  }
  if (input.topics !== undefined && (!Array.isArray(input.topics) || input.topics.some(topic => typeof topic !== 'string'))) {
    throw new HttpError(400, 'topics must be a list of strings');
  }
  return {
    title: input.title.trim(), description: input.description as string | undefined,
    thumbnail: input.thumbnail as string | undefined, topics: input.topics as string[] | undefined,
  };
};

export const scheduleStream = async (educatorId: string, input: Record<string, unknown>) => {
  const data = parseInput(input);
  if (typeof input.scheduledAt !== 'string') throw new HttpError(400, 'scheduledAt must be a valid future date');
  const scheduledAt = new Date(input.scheduledAt);
  if (isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) throw new HttpError(400, 'scheduledAt must be a valid future date');
  if (!await educatorRepo.findEducatorById(educatorId)) throw new HttpError(404, 'Educator not found');
  return streamRepo.createStream({ ...data, educator: educatorId, scheduledAt });
};

const ownedStream = async (streamId: string, educatorId: string) => {
  const stream = await getStreamById(streamId);
  if (stream.educator._id !== educatorId) throw new HttpError(403, 'You can only manage your own streams');
  return stream;
};

const liveCredentials = (stream: streamRepo.StreamRecord, educatorId: string) => ({
  callId: stream.callId ?? stream._id,
  streamToken: streamVideo.generateStreamToken(educatorId),
});

export const startStream = async (streamId: string, educatorId: string) => {
  const stream = await ownedStream(streamId, educatorId);
  if (!streamVideo.isStreamConfigured()) throw new HttpError(503, 'Stream Video is not configured');
  if (stream.isLive) return { stream, ...liveCredentials(stream, educatorId) };
  if (stream.status !== 'scheduled') throw new HttpError(400, 'Only scheduled streams can be started');
  await streamVideo.startCall(streamId, educatorId);
  const updated = await streamRepo.transitionStream(streamId, educatorId, 'scheduled', 'live', {
    callId: streamId, startedAt: new Date(),
  });
  if (!updated) throw new HttpError(409, 'Stream state changed; please reload');
  await notificationService.notifyFollowersStreamStarted({ educatorId, streamId, streamTitle: stream.title });
  return { stream: updated, ...liveCredentials(updated, educatorId) };
};

export const goLiveNow = async (educatorId: string, input: Record<string, unknown>) => {
  const data = parseInput(input);
  if (!streamVideo.isStreamConfigured()) throw new HttpError(503, 'Stream Video is not configured');
  if (!await educatorRepo.findEducatorById(educatorId)) throw new HttpError(404, 'Educator not found');
  const stream = await streamRepo.createStream({ ...data, educator: educatorId, scheduledAt: new Date() });
  return startStream(stream._id, educatorId);
};

export const endStream = async (streamId: string, educatorId: string) => {
  const stream = await ownedStream(streamId, educatorId);
  if (!stream.isLive) throw new HttpError(400, 'Stream is not live');
  if (streamVideo.isStreamConfigured() && stream.callId) {
    try { await streamVideo.endCall(stream.callId); }
    catch (error) { console.warn('[Stream] endCall failed; completing the database record:', error); }
  }
  const updated = await streamRepo.transitionStream(streamId, educatorId, 'live', 'completed', { endedAt: new Date() });
  if (!updated) throw new HttpError(409, 'Stream state changed; please reload');
  return updated;
};

export const cancelStream = async (streamId: string, educatorId: string) => {
  const stream = await ownedStream(streamId, educatorId);
  if (stream.status !== 'scheduled') throw new HttpError(400, 'Only scheduled streams can be cancelled');
  const cancelled = await streamRepo.transitionStream(streamId, educatorId, 'scheduled', 'cancelled');
  if (!cancelled) throw new HttpError(409, 'Stream state changed; please reload');
  return cancelled;
};

export const getStreamToken = async (streamId: string, userId: string) => {
  const stream = await getStreamById(streamId);
  if (!stream.isLive) throw new HttpError(400, 'Stream is not live yet');
  if (!streamVideo.isStreamConfigured()) throw new HttpError(503, 'Stream Video is not configured');
  const account = await accountRepo.findPublicAccountById(userId);
  if (!account) throw new HttpError(404, 'User not found');
  await streamVideo.provisionStreamUser({ userId, name: account.name, role: account.role, image: account.avatar ?? undefined });
  const streamToken = streamVideo.generateStreamToken(userId);
  if (!streamToken) throw new HttpError(503, 'Stream Video is not configured');
  if (account.role === 'student') await streamRepo.addUniqueViewer(streamId, userId);
  return { callId: stream.callId ?? stream._id, streamToken, userName: account.name };
};
