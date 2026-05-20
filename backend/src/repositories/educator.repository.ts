import Educator from '../models/educator.model';

// All direct MongoDB calls for the Educator collection live here.

export const findEducatorByEmail = (email: string) =>
  Educator.findOne({ email });

export const findEducatorById = (id: string) =>
  Educator.findById(id).select('-password');

export const createEducator = (data: {
  name: string;
  email: string;
  password: string;
  bio?: string;
  avatar?: string;
  subject?: string;
}) => Educator.create(data);

export const updateEducatorById = (
  id: string,
  updates: Record<string, unknown>
) =>
  Educator.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('-password');

export const findEducators = (
  filter: Record<string, unknown>,
  limit: number
) =>
  Educator.find(filter)
    .select('name bio avatar cover followers totalStreams subject')
    .limit(limit)
    .sort({ followers: -1 });

export const incrementFollowers = (educatorId: string, amount: 1 | -1) =>
  Educator.findByIdAndUpdate(educatorId, { $inc: { followers: amount } });
