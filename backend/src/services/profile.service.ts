import User from '../models/user.model';

export const getStudentProfile = async (id: string) => {
  const user = await User.findById(id).select('-password').populate('followedEducators', 'name');
  if (!user) throw new Error('Student not found');
  return user;
};

export const updateStudentProfile = async (
  id: string,
  updates: {
    name?: string;
    avatar?: string;
    interests?: string[];
    notificationPreferences?: {
      emailNotifications?: boolean;
      streamStarted?: boolean;
      streamScheduled?: boolean;
    };
  }
) => {
  const user = await User.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true }).select('-password');
  if (!user) throw new Error('Student not found');
  return user;
};
