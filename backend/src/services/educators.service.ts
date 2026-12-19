import * as educatorRepo from '../repositories/educator.repository';
import * as userRepo from '../repositories/user.repository';
import * as followRepo from '../repositories/follow.repository';
import * as snsService from './sns.service';
import { validateOptionalText } from '../utils/validation.utils';

export const getEducatorProfile = async (id: string) => {
  const educator = await educatorRepo.findEducatorById(id);
  if (!educator) throw new Error('Educator not found');
  return educator;
};

export const updateEducatorProfile = async (id: string, updates: {
  name?: string; bio?: string; avatar?: string; cover?: string;
}) => {
  validateOptionalText(updates.name, 'name', true);
  for (const field of ['bio', 'avatar', 'cover'] as const) validateOptionalText(updates[field], field);
  const educator = await educatorRepo.updateEducatorById(id, updates);
  if (!educator) throw new Error('Educator not found');
  return educator;
};

export const discoverEducators = async (search?: string, limit = 20) => {
  if (search !== undefined && typeof search !== 'string') throw new Error('Search must be a string');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Limit must be an integer between 1 and 100');
  return educatorRepo.findEducators(search, limit);
};

export const followEducator = async (educatorId: string, studentId: string) => {
  const student = await userRepo.findUserById(studentId);
  if (!student) throw new Error('Only students can follow educators');
  if (!await educatorRepo.findEducatorById(educatorId)) throw new Error('Educator not found');
  if (!await followRepo.addFollow(studentId, educatorId)) throw new Error('Already following this educator');
  // Not awaited: the follow is already saved, and SNS problems must not affect it.
  void snsService.subscribeFollower(educatorId, student);
};

export const unfollowEducator = async (educatorId: string, studentId: string) => {
  const student = await userRepo.findUserById(studentId);
  if (!student) throw new Error('Only students can unfollow educators');
  if (!await educatorRepo.findEducatorById(educatorId)) throw new Error('Educator not found');
  if (!await followRepo.removeFollow(studentId, educatorId)) throw new Error('Not following this educator');
  void snsService.unsubscribeFollower(educatorId, student);
};
