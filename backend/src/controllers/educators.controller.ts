import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import * as educatorsService from '../services/educators.service';

// GET /educators/discover
export const discoverEducators = async (req: Request, res: Response): Promise<void> => {
  try {
    const { search, limit } = req.query;
    const educators = await educatorsService.discoverEducators(
      search as string | undefined,
      limit ? Number(limit) : 20
    );
    res.status(200).json(educators);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// GET /educators/profile/:id
export const getEducatorProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const educator = await educatorsService.getEducatorProfile(req.params.id as string);
    res.status(200).json(educator);
  } catch (err: any) {
    res.status(404).json({ message: err.message });
  }
};

// PUT /educators/profile/:id
export const updateEducatorProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    if (req.user?.userId !== id) {
      res.status(403).json({ message: 'You can only update your own profile' });
      return;
    }

    const { name, bio, avatar, cover } = req.body;
    const educator = await educatorsService.updateEducatorProfile(id, {
      name, bio, avatar, cover,
    });

    res.status(200).json({ message: 'Profile updated successfully', educator });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
};

// POST /educators/:id/follow
export const followEducator = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const studentId = req.user!.userId;
    await educatorsService.followEducator(req.params.id as string, studentId);
    res.status(200).json({ message: 'Now following educator' });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
};

// DELETE /educators/:id/unfollow
export const unfollowEducator = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const studentId = req.user!.userId;
    await educatorsService.unfollowEducator(req.params.id as string, studentId);
    res.status(200).json({ message: 'Unfollowed educator' });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
};
