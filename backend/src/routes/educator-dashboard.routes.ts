import { Request, Response, Router } from 'express';
import Educator from '../models/educator.model';
import * as streamRepo from '../repositories/stream.repository';

const router = Router();

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// GET /api/educator/stats/:id  — real numbers derived from completed streams
router.get('/stats/:id', async (req: Request, res: Response) => {
  try {
    const educator = await Educator.findById(req.params.id);
    if (!educator) { res.status(404).json({ message: 'Educator not found' }); return; }

    const streams = await streamRepo.findCompletedStreamsByEducator(req.params.id);
    const totalStreams = streams.length;
    const totalViewers = streams.reduce((sum, s) => sum + (s.uniqueViewers?.length ?? 0), 0);
    const timeTaughtSeconds = streams.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0);
    const avgViewers = totalStreams > 0 ? Math.round(totalViewers / totalStreams) : 0;

    // Trend helpers
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const streamsThisMonth = streams.filter(s => {
      const when = s.endedAt ?? s.startedAt ?? s.scheduledAt;
      return when && new Date(when) >= startOfMonth;
    });
    const streamsLastMonth = streams.filter(s => {
      const when = s.endedAt ?? s.startedAt ?? s.scheduledAt;
      return when && new Date(when) >= startOfLastMonth && new Date(when) < startOfMonth;
    });

    const avgViewersThisMonth = streamsThisMonth.length > 0
      ? Math.round(streamsThisMonth.reduce((sum, s) => sum + (s.uniqueViewers?.length ?? 0), 0) / streamsThisMonth.length)
      : null;
    const avgViewersLastMonth = streamsLastMonth.length > 0
      ? Math.round(streamsLastMonth.reduce((sum, s) => sum + (s.uniqueViewers?.length ?? 0), 0) / streamsLastMonth.length)
      : null;

    const timeTaughtSecondsThisMonth = streamsThisMonth.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0);

    const followersThisMonth = (educator.recentFollowers ?? []).filter(
      f => f.joinedAt && new Date(f.joinedAt) >= startOfMonth
    ).length;

    res.json({
      name: educator.name,
      followers: educator.followers,
      totalStreams,
      avgViewers,
      timeTaughtSeconds,
      trends: {
        followersThisMonth,
        streamsThisMonth: streamsThisMonth.length,
        avgViewersThisMonth,
        avgViewersLastMonth,
        timeTaughtSecondsThisMonth,
      },
    });
  } catch (err: any) { res.status(500).json({ message: err.message }); }
});

// GET /api/educator/streams/upcoming/:id
router.get('/streams/upcoming/:id', async (req: Request, res: Response) => {
  try {
    const educator = await Educator.findById(req.params.id);
    if (!educator) { res.status(404).json({ message: 'Educator not found' }); return; }
    res.json(educator.streams.filter((s) => s.isUpcoming));
  } catch (err: any) { res.status(500).json({ message: err.message }); }
});

// GET /api/educator/streams/recent/:id
router.get('/streams/recent/:id', async (req: Request, res: Response) => {
  try {
    const educator = await Educator.findById(req.params.id);
    if (!educator) { res.status(404).json({ message: 'Educator not found' }); return; }
    res.json(educator.streams.filter((s) => !s.isUpcoming));
  } catch (err: any) { res.status(500).json({ message: err.message }); }
});

// GET /api/educator/followers/:id
router.get('/followers/:id', async (req: Request, res: Response) => {
  try {
    const educator = await Educator.findById(req.params.id);
    if (!educator) { res.status(404).json({ message: 'Educator not found' }); return; }
    res.json(educator.recentFollowers);
  } catch (err: any) { res.status(500).json({ message: err.message }); }
});

// GET /api/educator/analytics/:id  — aggregated from completed streams
router.get('/analytics/:id', async (req: Request, res: Response) => {
  try {
    const educator = await Educator.findById(req.params.id);
    if (!educator) { res.status(404).json({ message: 'Educator not found' }); return; }

    const streams = await streamRepo.findCompletedStreamsByEducator(req.params.id);

    const totalStreams = streams.length;
    const totalViewers = streams.reduce((sum, s) => sum + (s.uniqueViewers?.length ?? 0), 0);

    const topStreams = [...streams]
      .sort((a, b) => (b.uniqueViewers?.length ?? 0) - (a.uniqueViewers?.length ?? 0))
      .slice(0, 3)
      .map((s) => ({
        id: s._id,
        title: s.title,
        date: s.endedAt ?? s.startedAt ?? s.scheduledAt,
        durationSeconds: s.durationSeconds ?? 0,
        viewers: s.uniqueViewers?.length ?? 0,
      }));

    // Build a 12-month rolling viewers chart from startedAt timestamps
    const now = new Date();
    const monthlyMap = new Map<string, number>();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      monthlyMap.set(key, 0);
    }
    for (const s of streams) {
      const when = s.startedAt ?? s.scheduledAt;
      if (!when) continue;
      const d = new Date(when);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (monthlyMap.has(key)) {
        monthlyMap.set(key, monthlyMap.get(key)! + (s.uniqueViewers?.length ?? 0));
      }
    }
    const monthlyData = Array.from(monthlyMap.entries()).map(([key, viewers]) => {
      const [, monthIdx] = key.split('-').map(Number);
      return { month: MONTH_LABELS[monthIdx], viewers, followers: 0 };
    });

    res.json({
      totalViewers,
      totalStreams,
      totalComments: educator.totalComments,
      followers: educator.followers,
      monthlyData,
      topStreams,
    });
  } catch (err: any) { res.status(500).json({ message: err.message }); }
});

// GET /api/educator/streams/detail/:streamId
router.get('/streams/detail/:streamId', async (req: Request, res: Response) => {
  try {
    const educator = await Educator.findOne({ 'streams._id': req.params.streamId });
    if (!educator) { res.status(404).json({ message: 'Stream not found' }); return; }
    const stream = (educator.streams as any).id(req.params.streamId);
    res.json({
      stream: { id: stream._id, title: stream.title, date: stream.date, duration: stream.duration, viewers: stream.viewers, isUpcoming: stream.isUpcoming },
      educator: { id: educator._id, name: educator.name, avatar: educator.avatar, followers: educator.followers },
      relatedStreams: educator.streams
        .filter((s: any) => s._id.toString() !== stream._id.toString())
        .map((s: any) => ({ id: s._id, title: s.title, date: s.date, duration: s.duration, viewers: s.viewers, isUpcoming: s.isUpcoming })),
    });
  } catch (err: any) { res.status(500).json({ message: err.message }); }
});

export default router;
