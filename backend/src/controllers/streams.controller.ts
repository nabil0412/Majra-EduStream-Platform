import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as streamsService from '../services/streams.service';
import { respondToError } from '../utils/http.utils';

export const getFeed = async (req: AuthRequest, res: Response): Promise<void> => {
  try { res.json(await streamsService.getFeed(req.user!.userId)); }
  catch (error) { respondToError(res, error); }
};

export const getUpcomingStreams = async (_req: AuthRequest, res: Response): Promise<void> => {
  try { res.json(await streamsService.getUpcomingStreams()); }
  catch (error) { respondToError(res, error); }
};

export const getStreamById = async (req: AuthRequest, res: Response): Promise<void> => {
  try { res.json(await streamsService.getStreamById(req.params.id as string)); }
  catch (error) { respondToError(res, error); }
};

const requireEducator = (req: AuthRequest, res: Response): boolean => {
  if (req.user?.role === 'educator') return true;
  res.status(403).json({ message: 'Only educators can manage streams' });
  return false;
};

export const startStream = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireEducator(req, res)) return;
  try {
    const { callId, streamToken } = await streamsService.startStream(req.params.id as string, req.user!.userId);
    res.json({ message: 'Stream started', callId, streamToken });
  } catch (error) { respondToError(res, error); }
};

export const endStream = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireEducator(req, res)) return;
  try {
    const stream = await streamsService.endStream(req.params.id as string, req.user!.userId);
    res.json({ message: 'Stream ended', durationSeconds: stream.durationSeconds });
  } catch (error) { respondToError(res, error); }
};

export const cancelStream = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireEducator(req, res)) return;
  try {
    const stream = await streamsService.cancelStream(req.params.id as string, req.user!.userId);
    res.json({ message: 'Stream cancelled', stream });
  } catch (error) { respondToError(res, error); }
};

export const getStreamToken = async (req: AuthRequest, res: Response): Promise<void> => {
  try { res.json(await streamsService.getStreamToken(req.params.id as string, req.user!.userId)); }
  catch (error) { respondToError(res, error); }
};
