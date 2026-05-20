import bcrypt from 'bcryptjs';
import User from '../models/user.model';
import * as educatorRepo from '../repositories/educator.repository';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt.utils';
import * as streamVideo from './stream-video.service';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Min 8 chars, at least one uppercase, one lowercase, one digit, one special character
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;

const attachStreamCredentials = async (
  userId: string,
  name: string,
  role: streamVideo.StreamRole,
  image?: string
): Promise<{ streamUserId: string; streamToken: string } | null> => {
  try {
    return await streamVideo.provisionStreamUser({ userId, name, role, image });
  } catch (err) {
    console.warn('[Stream] Failed to provision user — registration continues without stream token:', err);
    return null;
  }
};

export const registerEducator = async (
  name: string,
  email: string,
  password: string,
  bio?: string,
  avatar?: string,
  subject?: string
) => {
  if (!EMAIL_REGEX.test(email)) {
    throw new Error('Invalid email format');
  }

  if (!PASSWORD_REGEX.test(password)) {
    throw new Error(
      'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character'
    );
  }

  const existing = await educatorRepo.findEducatorByEmail(email);
  if (existing) {
    throw new Error('Email already in use');
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const educator = await educatorRepo.createEducator({
    name,
    email,
    password: hashedPassword,
    bio,
    avatar,
    subject,
  });

  const educatorId = educator._id.toString();
  const streamCreds = await attachStreamCredentials(educatorId, name, 'educator', avatar);
  if (streamCreds) {
    await educatorRepo.updateEducatorById(educatorId, {
      streamUserId: streamCreds.streamUserId,
      streamToken: streamCreds.streamToken,
    });
    educator.streamUserId = streamCreds.streamUserId;
    educator.streamToken = streamCreds.streamToken;
  }

  const accessToken = generateAccessToken(educatorId, 'educator');
  const refreshToken = generateRefreshToken(educatorId, 'educator');

  return { educator, accessToken, refreshToken, streamUserId: streamCreds?.streamUserId, streamToken: streamCreds?.streamToken };
};

export const registerStudent = async (
  name: string,
  email: string,
  password: string,
  interests?: string[],
  avatar?: string
) => {
  const existing = await User.findOne({ email });
  if (existing) throw new Error('Email already in use');

  if (!PASSWORD_REGEX.test(password)) {
    throw new Error(
      'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character'
    );
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, password: hashedPassword, role: 'student', interests, avatar });

  const userId = user._id.toString();
  const streamCreds = await attachStreamCredentials(userId, name, 'student', avatar);
  if (streamCreds) {
    user.streamUserId = streamCreds.streamUserId;
    user.streamToken = streamCreds.streamToken;
    await user.save();
  }

  const accessToken = generateAccessToken(userId, user.role);
  const refreshToken = generateRefreshToken(userId, user.role);
  return {
    user,
    accessToken,
    refreshToken,
    streamUserId: streamCreds?.streamUserId,
    streamToken: streamCreds?.streamToken,
  };
};

const refreshStreamTokenForUser = async (
  streamUserId: string | undefined,
  userId: string,
  name: string,
  role: streamVideo.StreamRole,
  image?: string
): Promise<{ streamUserId: string; streamToken: string } | null> => {
  try {
    if (streamUserId) {
      const token = streamVideo.generateStreamToken(streamUserId);
      return token ? { streamUserId, streamToken: token } : null;
    }
    return await attachStreamCredentials(userId, name, role, image);
  } catch (err) {
    console.warn('[Stream] Failed to refresh stream token — login continues without stream token:', err);
    return null;
  }
};

export const loginUser = async (email: string, password: string) => {
  // Check User collection first (students)
  const user = await User.findOne({ email });
  if (user) {
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new Error('Invalid email or password');

    const streamCreds = await refreshStreamTokenForUser(
      user.streamUserId,
      user._id.toString(),
      user.name,
      'student',
      user.avatar
    );
    if (streamCreds) {
      user.streamUserId = streamCreds.streamUserId;
      user.streamToken = streamCreds.streamToken;
      await user.save();
    }

    const accessToken = generateAccessToken(user._id.toString(), user.role);
    const refreshToken = generateRefreshToken(user._id.toString(), user.role);
    return {
      user: { _id: user._id, name: user.name, email: user.email, role: user.role },
      accessToken,
      refreshToken,
      streamUserId: streamCreds?.streamUserId ?? user.streamUserId,
      streamToken: streamCreds?.streamToken ?? user.streamToken,
    };
  }

  // Fall back to Educator collection
  const { default: Educator } = await import('../models/educator.model');
  const educator = await Educator.findOne({ email });
  if (!educator) throw new Error('Invalid email or password');
  const isMatch = await bcrypt.compare(password, educator.password);
  if (!isMatch) throw new Error('Invalid email or password');

  const streamCreds = await refreshStreamTokenForUser(
    educator.streamUserId,
    educator._id.toString(),
    educator.name,
    'educator',
    educator.avatar
  );
  if (streamCreds) {
    educator.streamUserId = streamCreds.streamUserId;
    educator.streamToken = streamCreds.streamToken;
    await educator.save();
  }

  const accessToken = generateAccessToken(educator._id.toString(), 'educator');
  const refreshToken = generateRefreshToken(educator._id.toString(), 'educator');
  return {
    user: { _id: educator._id, name: educator.name, email: educator.email, role: 'educator' as const },
    accessToken,
    refreshToken,
    streamUserId: streamCreds?.streamUserId ?? educator.streamUserId,
    streamToken: streamCreds?.streamToken ?? educator.streamToken,
  };
};

export const refreshAccessToken = (token: string) => {
  const decoded = verifyRefreshToken(token) as { userId: string; role: string };
  const newAccessToken = generateAccessToken(decoded.userId, decoded.role);
  return { accessToken: newAccessToken };
};
