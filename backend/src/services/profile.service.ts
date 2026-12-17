import * as userRepo from '../repositories/user.repository';
import { validateOptionalText } from '../utils/validation.utils';

export const getStudentProfile = async (id: string) => {
  const user = await userRepo.findUserById(id);
  if (!user) throw new Error('Student not found');
  return user;
};

export const updateStudentProfile = async (id: string, updates: {
  name?: string;
  avatar?: string;
  interests?: string[];
  notificationPreferences?: Partial<userRepo.NotificationPreferences>;
}) => {
  validateOptionalText(updates.name, 'name', true);
  validateOptionalText(updates.avatar, 'avatar');
  if (updates.interests !== undefined && (!Array.isArray(updates.interests)
      || updates.interests.some(interest => typeof interest !== 'string'))) {
    throw new Error('Interests must be a list of strings');
  }
  if (updates.notificationPreferences !== undefined) {
    const preferences = updates.notificationPreferences;
    if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)
        || Object.entries(preferences).some(([key, value]) =>
          !['emailNotifications', 'streamStarted', 'streamScheduled'].includes(key) || typeof value !== 'boolean')) {
      throw new Error('Invalid notification preferences');
    }
  }
  const user = await userRepo.updateUserById(id, updates);
  if (!user) throw new Error('Student not found');
  return user;
};
