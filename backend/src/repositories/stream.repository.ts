import Stream from '../models/stream.model';

// All direct MongoDB calls for the Stream collection live here.

export const findUpcomingStreams = () => {
  const now = new Date();
  return Stream.find({ scheduledAt: { $gte: now }, isCompleted: false })
    .populate('educator', 'name avatar topics')
    .sort({ scheduledAt: 1 });
};

export const findStreamById = (id: string) =>
  Stream.findById(id).populate('educator', 'name avatar bio topics followers');

export const createStream = (data: {
  title: string;
  description?: string;
  educator: string;
  thumbnail?: string;
  topics?: string[];
  scheduledAt: Date;
}) => Stream.create(data);

export const updateStreamById = (id: string, updates: Record<string, unknown>) =>
  Stream.findByIdAndUpdate(id, { $set: updates }, { new: true });

export const findStreamsByEducator = (educatorId: string) =>
  Stream.find({ educator: educatorId }).sort({ scheduledAt: -1 });

export const findStreamsByEducatorIds = (educatorIds: string[]) =>
  Stream.find({ educator: { $in: educatorIds } })
    .populate('educator', 'name avatar')
    .sort({ scheduledAt: -1 });

// Adds a viewer to the stream's uniqueViewers list (no-op if already present).
// Also bumps the legacy `viewers` count to match unique count.
export const addUniqueViewer = async (streamId: string, userId: string) => {
  const result = await Stream.findByIdAndUpdate(
    streamId,
    { $addToSet: { uniqueViewers: userId } },
    { new: true }
  );
  if (result) {
    await Stream.updateOne(
      { _id: streamId },
      { $set: { viewers: result.uniqueViewers.length } }
    );
  }
  return result;
};

// Returns all completed streams for an educator — used for analytics aggregation.
export const findCompletedStreamsByEducator = (educatorId: string) =>
  Stream.find({ educator: educatorId, isCompleted: true }).sort({ endedAt: -1 });
