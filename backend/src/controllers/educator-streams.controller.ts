import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as streamRepo from '../repositories/stream.repository';
import * as streamsService from '../services/streams.service';
import { respondToError } from '../utils/http.utils';

const requireEducator = (req: AuthRequest, res: Response): boolean => {
  if (req.user?.role === 'educator') return true;
  res.status(403).json({ message: 'Only educators can manage streams' });
  return false;
};

export const scheduleStream = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireEducator(req, res)) return;
  try {
    const stream = await streamsService.scheduleStream(req.user!.userId, req.body ?? {});
    res.status(201).json({ message: 'Stream scheduled', stream });
  } catch (error) { respondToError(res, error); }
};

export const goLiveNow = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireEducator(req, res)) return;
  try { res.status(201).json(await streamsService.goLiveNow(req.user!.userId, req.body ?? {})); }
  catch (error) { respondToError(res, error); }
};

export const getMyStreams = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireEducator(req, res)) return;
  try { res.json(await streamRepo.findStreamsByEducator(req.user!.userId)); }
  catch (error) { respondToError(res, error); }
};
