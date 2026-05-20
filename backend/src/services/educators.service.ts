import mongoose from 'mongoose';
import * as educatorRepo from '../repositories/educator.repository';
import * as userRepo from '../repositories/user.repository';

export const getEducatorProfile = async (id: string) => {
  const educator = await educatorRepo.findEducatorById(id);
  if (!educator) {
    throw new Error('Educator not found');
  }
  return educator;
};

export const updateEducatorProfile = async (
  id: string,
  updates: {
    name?: string;
    bio?: string;
    avatar?: string;
    cover?: string;
  }
) => {
  const educator = await educatorRepo.updateEducatorById(id, updates);
  if (!educator) {
    throw new Error('Educator not found');
  }
  return educator;
};

export const discoverEducators = async (search?: string, limit = 20) => {
  const filter: Record<string, unknown> = {};
  if (search) filter.name = { $regex: search, $options: 'i' };
  return educatorRepo.findEducators(filter, limit);
};

export const followEducator = async (educatorId: string, studentId: string) => {
  const educator = await educatorRepo.findEducatorById(educatorId);
  if (!educator) throw new Error('Educator not found');

  const student = await userRepo.findUserById(studentId);
  if (!student) throw new Error('Only students can follow educators');

  const oid = new mongoose.Types.ObjectId(educatorId);
  const alreadyFollowing = student.followedEducators?.some((id) => id.equals(oid));
  if (alreadyFollowing) throw new Error('Already following this educator');

  await userRepo.pushFollowedEducator(studentId, oid);
  await educatorRepo.incrementFollowers(educatorId, 1);
};

export const unfollowEducator = async (educatorId: string, studentId: string) => {
  const educator = await educatorRepo.findEducatorById(educatorId);
  if (!educator) throw new Error('Educator not found');

  const student = await userRepo.findUserById(studentId);
  if (!student) throw new Error('Only students can unfollow educators');

  const oid = new mongoose.Types.ObjectId(educatorId);
  const isFollowing = student.followedEducators?.some((id) => id.equals(oid));
  if (!isFollowing) throw new Error('Not following this educator');

  await userRepo.pullFollowedEducator(studentId, oid);
  await educatorRepo.incrementFollowers(educatorId, -1);
};
