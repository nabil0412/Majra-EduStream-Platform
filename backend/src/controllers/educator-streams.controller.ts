import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as streamRepo from '../repositories/stream.repository';
import * as streamVideo from '../services/stream-video.service';
import * as notificationService from '../services/notification.service';
import Educator from '../models/educator.model';

// POST /educator/streams/schedule
export const scheduleStream = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'educator') {
      res.status(403).json({ message: 'Only educators can schedule streams' });
      return;
    }

    const { title, description, scheduledAt, topics, thumbnail } = req.body;

    if (!title || !scheduledAt) {
      res.status(400).json({ message: 'title and scheduledAt are required' });
      return;
    }

    const date = new Date(scheduledAt);
    if (isNaN(date.getTime()) || date <= new Date()) {
      res.status(400).json({ message: 'scheduledAt must be a valid future date' });
      return;
    }

    const educatorId = req.user.userId;

    // Write to standalone Stream collection (home feed)
    const stream = await streamRepo.createStream({
      title,
      description,
      educator: educatorId,
      thumbnail,
      topics,
      scheduledAt: date,
    });

    // Also push into educator's embedded streams (educator dashboard)
    await Educator.findByIdAndUpdate(educatorId, {
      $push: {
        streams: {
          title,
          date,
          duration: 0,
          viewers: 0,
          isUpcoming: true,
          ...(thumbnail ? { thumbnail } : {}),
        },
      },
      $inc: { totalStreams: 1 },
    });

    res.status(201).json({ message: 'Stream scheduled', stream });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// POST /educator/streams/go-live — create a stream and start it immediately
export const goLiveNow = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'educator') {
      res.status(403).json({ message: 'Only educators can go live' });
      return;
    }

    const { title, description, topics, thumbnail } = req.body;
    if (!title) {
      res.status(400).json({ message: 'title is required' });
      return;
    }

    const educatorId = req.user.userId;
    const now = new Date();

    // Create in the standalone Stream collection (isLive defaults to false in schema;
    // it is set to true below only after the Stream Video call is confirmed started)
    const stream = await streamRepo.createStream({
      title,
      description,
      educator: educatorId,
      thumbnail,
      topics,
      scheduledAt: now,
    });

    const streamId = (stream._id as any).toString();

    // Start the Stream Video call and persist callId + isLive to the DB
    let callId = streamId;
    let streamToken: string | null = null;
    try {
      await streamVideo.startCall(callId, educatorId);
      streamToken = streamVideo.generateStreamToken(educatorId);
      // Only mark as live after the Stream Video call has actually started
      await streamRepo.updateStreamById(streamId, { isLive: true, callId, startedAt: now });
      // Fan out notifications to followers — non-blocking, best-effort
      void notificationService.notifyFollowersStreamStarted({
        educatorId,
        streamId,
        streamTitle: title,
      });
    } catch (err) {
      console.warn('[Stream] startCall failed — stream will NOT be marked live', err);
    }

    // Also push into educator's embedded streams
    await Educator.findByIdAndUpdate(educatorId, {
      $push: {
        streams: {
          title,
          date: now,
          duration: 0,
          viewers: 0,
          isUpcoming: false,
          ...(thumbnail ? { thumbnail } : {}),
        },
      },
      $inc: { totalStreams: 1 },
    });

    res.status(201).json({ stream, callId, streamToken });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// GET /educator/streams  — all streams for the logged-in educator
export const getMyStreams = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'educator') {
      res.status(403).json({ message: 'Only educators can access this' });
      return;
    }
    const streams = await streamRepo.findStreamsByEducator(req.user.userId);
    res.status(200).json(streams);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};
