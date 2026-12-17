import { Request, Response } from 'express';
import * as authService from '../services/auth.service';

const CLIENT_ERRORS = new Set([
  'Name is required',
  'Interests must be a list of strings',
  'avatar must be a string',
  'bio must be a string',
  'subject must be a string',
  'Invalid email format',
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character',
  'Email already in use',
]);

// POST /auth/register/educator
export const registerEducator = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, bio, avatar, subject } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({ message: 'Name, email and password are required' });
      return;
    }

    const result = await authService.registerEducator(
      name, email, password, bio, avatar, subject
    );

    res.status(201).json({
      message: 'Educator registered successfully',
      educator: {
        id:     result.educator._id,
        name:   result.educator.name,
        email:  result.educator.email,
        bio:    result.educator.bio,
        avatar: result.educator.avatar,
      },
      accessToken:  result.accessToken,
      refreshToken: result.refreshToken,
      streamUserId: result.streamUserId,
      streamToken:  result.streamToken,
    });
  } catch (err: any) {
    const status = CLIENT_ERRORS.has(err.message) ? 400 : 500;
    res.status(status).json({ message: err.message });
  }
};

// POST /auth/register/student
export const registerStudent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, interests, avatar } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ message: 'Name, email and password are required' });
      return;
    }
    const result = await authService.registerStudent(name, email, password, interests, avatar);
    res.status(201).json({
      message: 'Student registered successfully',
      user: { id: result.user._id, name: result.user.name, email: result.user.email, role: result.user.role },
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      streamUserId: result.streamUserId,
      streamToken: result.streamToken,
    });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
};

// POST /auth/login
export const loginUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ message: 'Email and password are required' });
      return;
    }
    const result = await authService.loginUser(email, password);
    res.status(200).json({
      message: 'Login successful',
      user: { id: result.user._id, name: result.user.name, email: result.user.email, role: result.user.role, avatar: result.user.avatar },
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      streamUserId: result.streamUserId,
      streamToken: result.streamToken,
    });
  } catch (err: any) {
    res.status(401).json({ message: err.message });
  }
};

// POST /auth/refresh-token
export const refreshToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      res.status(400).json({ message: 'Refresh token is required' });
      return;
    }
    const result = authService.refreshAccessToken(refreshToken);
    res.status(200).json({ accessToken: result.accessToken });
  } catch {
    res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
};
