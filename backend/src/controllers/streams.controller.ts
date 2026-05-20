import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as streamsService from '../services/streams.service';
import * as streamRepo from '../repositories/stream.repository';
import * as streamVideo from '../services/stream-video.service';
import * as notificationService from '../services/notification.service';
import User from '../models/user.model';

// GET /streams/feed — live, upcoming, past from followed educators
export const getFeed = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!.userId).select('followedEducators');
    const followed = (user?.followedEducators ?? []).map(String);

    if (followed.length === 0) {
      res.status(200).json({ live: [], upcoming: [], past: [] });
      return;
    }

    const streams = await streamRepo.findStreamsByEducatorIds(followed);
    const now = new Date();

    res.status(200).json({
      live:     streams.filter(s => s.isLive && !s.isCompleted),
      upcoming: streams.filter(s => !s.isLive && !s.isCompleted && new Date(s.scheduledAt) >= now),
      past:     streams.filter(s => s.isCompleted),
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// GET /streams/upcoming
export const getUpcomingStreams = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const streams = await streamsService.getUpcomingStreams();
    res.status(200).json(streams);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// GET /streams/:id
export const getStreamById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const stream = await streamsService.getStreamById(req.params.id as string);
    res.status(200).json(stream);
  } catch (err: any) {
    res.status(404).json({ message: err.message });
  }
};

// POST /streams/:id/start  — educator only
export const startStream = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'educator') {
      res.status(403).json({ message: 'Only educators can start streams' });
      return;
    }

    const stream = await streamRepo.findStreamById(req.params.id as string);
    if (!stream) {
      res.status(404).json({ message: 'Stream not found' });
      return;
    }

    const educatorId = (stream.educator as any)._id?.toString() ?? stream.educator.toString();
    if (educatorId !== req.user.userId) {
      res.status(403).json({ message: 'You can only start your own streams' });
      return;
    }

    if (stream.isLive) {
      res.status(400).json({ message: 'Stream is already live' });
      return;
    }

    const callId = stream._id.toString();

    if (streamVideo.isStreamConfigured()) {
      await streamVideo.startCall(callId, req.user.userId);
    }

    await streamRepo.updateStreamById(stream._id.toString(), {
      isLive: true,
      callId,
      scheduledAt: stream.scheduledAt ?? new Date(),
      startedAt: new Date(),
    });

    void notificationService.notifyFollowersStreamStarted({
      educatorId: req.user.userId,
      streamId: stream._id.toString(),
      streamTitle: stream.title,
    });

    const streamToken = streamVideo.generateStreamToken(req.user.userId);

    res.status(200).json({ message: 'Stream started', callId, streamToken });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// POST /streams/:id/end  — educator only
export const endStream = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'educator') {
      res.status(403).json({ message: 'Only educators can end streams' });
      return;
    }

    const stream = await streamRepo.findStreamById(req.params.id as string);
    if (!stream) {
      res.status(404).json({ message: 'Stream not found' });
      return;
    }

    const educatorId = (stream.educator as any)._id?.toString() ?? stream.educator.toString();
    if (educatorId !== req.user.userId) {
      res.status(403).json({ message: 'You can only end your own streams' });
      return;
    }

    if (!stream.isLive) {
      res.status(400).json({ message: 'Stream is not live' });
      return;
    }

    if (streamVideo.isStreamConfigured() && stream.callId) {
      try {
        await streamVideo.endCall(stream.callId);
      } catch (err) {
        console.warn('[Stream] endCall failed — marking completed in DB anyway:', err);
      }
    }

    const endedAt = new Date();
    const startedAt = stream.startedAt ?? stream.scheduledAt;
    const durationSeconds = startedAt
      ? Math.max(0, Math.round((endedAt.getTime() - new Date(startedAt).getTime()) / 1000))
      : 0;

    await streamRepo.updateStreamById(stream._id.toString(), {
      isLive: false,
      isCompleted: true,
      endedAt,
      durationSeconds,
    });

    res.status(200).json({ message: 'Stream ended', durationSeconds });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// GET /streams/:id/token  — any logged-in user (student or educator joining a stream)
export const getStreamToken = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const stream = await streamRepo.findStreamById(req.params.id as string);
    if (!stream) {
      res.status(404).json({ message: 'Stream not found' });
      return;
    }

    if (!stream.isLive) {
      res.status(400).json({ message: 'Stream is not live yet' });
      return;
    }

    const userId = req.user!.userId;

    // Track unique viewers (students only — educators are the host, not a viewer)
    if (req.user!.role !== 'educator') {
      try {
        await streamRepo.addUniqueViewer(stream._id.toString(), userId);
      } catch (err) {
        console.warn('[Stream] addUniqueViewer failed:', err);
      }
    }

    // Re-upsert user in Stream so their display name is always fresh
    const dbUser = await User.findById(userId).select('name role');
    if (dbUser && streamVideo.isStreamConfigured()) {
      try {
        await streamVideo.provisionStreamUser({
          userId,
          name: dbUser.name,
          role: dbUser.role as 'student' | 'educator',
        });
      } catch {/* non-fatal */}
    }

    const streamToken = streamVideo.generateStreamToken(userId);
    if (!streamToken) {
      res.status(503).json({ message: 'Stream Video is not configured' });
      return;
    }

    res.status(200).json({
      callId: stream.callId ?? stream._id.toString(),
      streamToken,
      userName: dbUser?.name ?? '',
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};
