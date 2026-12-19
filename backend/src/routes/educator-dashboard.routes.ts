import { Request, Response, Router } from 'express';
import { AuthRequest, protect } from '../middleware/auth.middleware';
import * as educatorRepo from '../repositories/educator.repository';
import * as streamRepo from '../repositories/stream.repository';
import { HttpError, respondToError } from '../utils/http.utils';
import { isUuid } from '../utils/validation.utils';

const router = Router();
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const educatorById = async (id: string) => {
  const educator = await educatorRepo.findEducatorById(id);
  if (!educator) throw new HttpError(404, 'Educator not found');
  return educator;
};
const legacyStream = (stream: streamRepo.StreamRecord) => ({
  ...stream, id: stream._id, date: stream.scheduledAt,
  duration: Math.round(stream.durationSeconds / 60), isUpcoming: stream.status === 'scheduled',
});

// Every dashboard route needs a login. This runs before the checks below.
// Stream details (title, date, educator name) stay open to any logged-in user,
// like /api/streams/:id. Only the personal figures below are owner-only.
router.use(protect);

// An educator may only open their own figures, so the id in the address
// must match the id inside their login token.
router.param('id', (req: AuthRequest, res, next, id) => {
  if (!isUuid(id)) { res.status(404).json({ message: 'Educator not found' }); return; }
  if (req.user?.role !== 'educator' || req.user.userId !== id) {
    res.status(403).json({ message: 'You can only view your own dashboard' });
    return;
  }
  next();
});

router.get('/stats/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    const educator = await educatorById(req.params.id);
    const [streams, followers] = await Promise.all([
      streamRepo.findCompletedStreamsByEducator(req.params.id), educatorRepo.findRecentFollowers(req.params.id),
    ]);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const dateOf = (stream: streamRepo.StreamRecord) => stream.endedAt ?? stream.startedAt ?? stream.scheduledAt;
    const thisMonth = streams.filter(stream => dateOf(stream) >= startOfMonth);
    const lastMonth = streams.filter(stream => dateOf(stream) >= startOfLastMonth && dateOf(stream) < startOfMonth);
    const average = (items: streamRepo.StreamRecord[]) => items.length
      ? Math.round(items.reduce((sum, stream) => sum + stream.viewers, 0) / items.length) : null;
    res.json({
      name: educator.name, followers: educator.followers, totalStreams: streams.length,
      avgViewers: average(streams) ?? 0,
      timeTaughtSeconds: streams.reduce((sum, stream) => sum + stream.durationSeconds, 0),
      trends: {
        followersThisMonth: followers.filter(follower => follower.joinedAt >= startOfMonth).length,
        streamsThisMonth: thisMonth.length,
        avgViewersThisMonth: average(thisMonth), avgViewersLastMonth: average(lastMonth),
        timeTaughtSecondsThisMonth: thisMonth.reduce((sum, stream) => sum + stream.durationSeconds, 0),
      },
    });
  } catch (error) { respondToError(res, error); }
});

router.get('/streams/upcoming/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    await educatorById(req.params.id);
    const streams = await streamRepo.findStreamsByEducator(req.params.id);
    res.json(streams.filter(stream => stream.status === 'scheduled').map(legacyStream));
  } catch (error) { respondToError(res, error); }
});

router.get('/streams/recent/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    await educatorById(req.params.id);
    const streams = await streamRepo.findStreamsByEducator(req.params.id);
    res.json(streams.filter(stream => stream.isLive || stream.isCompleted).map(legacyStream));
  } catch (error) { respondToError(res, error); }
});

router.get('/followers/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    await educatorById(req.params.id);
    res.json(await educatorRepo.findRecentFollowers(req.params.id));
  } catch (error) { respondToError(res, error); }
});

router.get('/analytics/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    const educator = await educatorById(req.params.id);
    const [streams, followers] = await Promise.all([
      streamRepo.findCompletedStreamsByEducator(req.params.id), educatorRepo.findRecentFollowers(req.params.id),
    ]);
    const now = new Date();
    const monthlyMap = new Map<string, { month: string; viewers: number; followers: number }>();
    for (let i = 11; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthlyMap.set(`${month.getFullYear()}-${month.getMonth()}`, { month: MONTH_LABELS[month.getMonth()]!, viewers: 0, followers: 0 });
    }
    for (const stream of streams) {
      const when = stream.startedAt ?? stream.scheduledAt;
      const month = monthlyMap.get(`${when.getFullYear()}-${when.getMonth()}`);
      if (month) month.viewers += stream.viewers;
    }
    for (const follower of followers) {
      const when = follower.joinedAt;
      const month = monthlyMap.get(`${when.getFullYear()}-${when.getMonth()}`);
      if (month) month.followers++;
    }
    res.json({
      totalViewers: streams.reduce((sum, stream) => sum + stream.viewers, 0), totalStreams: streams.length,
      totalComments: 0, // Live chat is not persisted by this app.
      followers: educator.followers, monthlyData: Array.from(monthlyMap.values()),
      topStreams: [...streams].sort((a, b) => b.viewers - a.viewers).slice(0, 3).map(stream => ({
        id: stream._id, title: stream.title, date: stream.endedAt ?? stream.startedAt ?? stream.scheduledAt,
        durationSeconds: stream.durationSeconds, viewers: stream.viewers,
      })),
    });
  } catch (error) { respondToError(res, error); }
});

router.get('/streams/detail/:streamId', async (req: Request<{ streamId: string }>, res: Response) => {
  try {
    const stream = await streamRepo.findStreamById(req.params.streamId);
    if (!stream) throw new HttpError(404, 'Stream not found');
    const educator = await educatorById(stream.educator._id);
    const related = await streamRepo.findStreamsByEducator(educator._id);
    res.json({
      stream: legacyStream(stream),
      educator: { id: educator._id, name: educator.name, avatar: educator.avatar, followers: educator.followers },
      relatedStreams: related.filter(item => item._id !== stream._id && !item.isCancelled).map(legacyStream),
    });
  } catch (error) { respondToError(res, error); }
});

export default router;
