import { StreamClient } from '@stream-io/node-sdk';

let streamClient: StreamClient | null = null;

/** Default token lifetime returned on signup/login (24 hours). */
const TOKEN_VALIDITY_SECONDS = 24 * 60 * 60;

export type StreamRole = 'student' | 'educator';

export interface StreamCredentials {
  streamUserId: string;
  streamToken: string;
}

export const isStreamConfigured = (): boolean =>
  Boolean(process.env.STREAM_API_KEY?.trim() && process.env.STREAM_API_SECRET?.trim());

const getClient = (): StreamClient => {
  if (!isStreamConfigured()) {
    throw new Error('Stream Video is not configured');
  }
  if (!streamClient) {
    streamClient = new StreamClient(
      process.env.STREAM_API_KEY!.trim(),
      process.env.STREAM_API_SECRET!.trim()
    );
  }
  return streamClient;
};

/**
 * Registers the user in Stream Video and returns a client SDK token.
 * Skips silently when Stream env vars are missing (local dev without Stream).
 */
export const provisionStreamUser = async (params: {
  userId: string;
  name: string;
  role: StreamRole;
  image?: string;
}): Promise<StreamCredentials | null> => {
  if (!isStreamConfigured()) {
    console.warn('[Stream] STREAM_API_KEY/STREAM_API_SECRET not set — skipping user provisioning');
    return null;
  }

  const { userId, name, role, image } = params;
  const client = getClient();

  // Stream built-in roles: user, admin, moderator, host, guest
  // educators get 'host' so they can start calls; students get 'user'
  const streamRole = role === 'educator' ? 'host' : 'user';

  await client.upsertUsers([
    {
      id: userId,
      name,
      role: streamRole,
      ...(image ? { image } : {}),
    },
  ]);

  const streamToken = client.generateUserToken({
    user_id: userId,
    validity_in_seconds: TOKEN_VALIDITY_SECONDS,
  });

  return { streamUserId: userId, streamToken };
};

/** Issues a fresh Stream token for an existing Stream user id. */
export const generateStreamToken = (streamUserId: string): string | null => {
  if (!isStreamConfigured()) return null;
  return getClient().generateUserToken({
    user_id: streamUserId,
    validity_in_seconds: TOKEN_VALIDITY_SECONDS,
  });
};

/**
 * Creates the Stream Video call and goes live.
 * Call type 'livestream' — educator is host, students join as viewers.
 * Uses the stream's UUID as the call id.
 */
export const startCall = async (callId: string, educatorUserId: string) => {
  const client = getClient();
  const call = client.video.call('livestream', callId);
  await call.getOrCreate({
    data: { created_by_id: educatorUserId },
  });
  await call.goLive();
  return callId;
};

/** Ends the Stream Video call and marks it as complete. */
export const endCall = async (callId: string) => {
  const client = getClient();
  await client.video.call('livestream', callId).end();
};

// Keep the external SDK boundary replaceable for local integration tests.
export const streamVideoGateway = {
  isStreamConfigured, provisionStreamUser, generateStreamToken, startCall, endCall,
};
