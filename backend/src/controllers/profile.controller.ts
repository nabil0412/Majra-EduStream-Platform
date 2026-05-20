import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as profileService from '../services/profile.service';

export const getStudentProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const user = await profileService.getStudentProfile(id);
    res.status(200).json(user);
  } catch (err: any) {
    res.status(404).json({ message: err.message });
  }
};

export const updateStudentProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    if (req.user?.userId !== id) {
      res.status(403).json({ message: 'You can only update your own profile' });
      return;
    }

    const { name, avatar, interests, notificationPreferences } = req.body;
    const user = await profileService.updateStudentProfile(id, {
      name,
      avatar,
      interests,
      notificationPreferences,
    });

    res.status(200).json({ message: 'Profile updated successfully', user });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
};
