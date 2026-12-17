import bcrypt from 'bcryptjs';
import * as accountRepo from '../repositories/account.repository';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt.utils';
import * as streamVideo from './stream-video.service';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
const PASSWORD_ERROR = 'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character';

const attachStreamCredentials = async (account: accountRepo.Account) => {
  try {
    // SQL account UUID is the Stream user ID. Generate tokens as needed.
    return await streamVideo.provisionStreamUser({
      userId: account._id,
      name: account.name,
      role: account.role,
      image: account.avatar,
    });
  } catch (error) {
    console.warn('[Stream] User provisioning failed; authentication continues:', error);
    return null;
  }
};

const publicAccount = (account: accountRepo.Account) => ({
  _id: account._id,
  name: account.name,
  email: account.email,
  role: account.role,
  avatar: account.avatar,
  interests: account.interests,
  bio: account.bio,
  subject: account.subject,
});

const credentialsFor = async (account: accountRepo.Account) => {
  const stream = await attachStreamCredentials(account);
  return {
    accessToken: generateAccessToken(account._id, account.role),
    refreshToken: generateRefreshToken(account._id, account.role),
    streamUserId: stream?.streamUserId,
    streamToken: stream?.streamToken,
  };
};

const registerAccount = async (data: {
  name: string;
  email: string;
  password: string;
  role: accountRepo.AccountRole;
  interests?: string[];
  avatar?: string;
  bio?: string;
  subject?: string;
}) => {
  if (typeof data.name !== 'string' || !data.name.trim()) throw new Error('Name is required');
  if (typeof data.email !== 'string' || !EMAIL_REGEX.test(data.email.trim())) throw new Error('Invalid email format');
  if (typeof data.password !== 'string' || !PASSWORD_REGEX.test(data.password)) throw new Error(PASSWORD_ERROR);
  if (data.interests !== undefined
      && (!Array.isArray(data.interests) || data.interests.some(interest => typeof interest !== 'string'))) {
    throw new Error('Interests must be a list of strings');
  }
  for (const field of ['avatar', 'bio', 'subject'] as const) {
    if (data[field] !== undefined && typeof data[field] !== 'string') {
      throw new Error(`${field} must be a string`);
    }
  }
  if (await accountRepo.findAccountByEmail(data.email)) throw new Error('Email already in use');
  const passwordHash = await bcrypt.hash(data.password, 12);
  return accountRepo.createAccount({ ...data, passwordHash });
};

export const registerEducator = async (
  name: string, email: string, password: string, bio?: string, avatar?: string, subject?: string
) => {
  const account = await registerAccount({ name, email, password, bio, avatar, subject, role: 'educator' });
  return { educator: publicAccount(account), ...await credentialsFor(account) };
};

export const registerStudent = async (
  name: string, email: string, password: string, interests?: string[], avatar?: string
) => {
  const account = await registerAccount({ name, email, password, interests, avatar, role: 'student' });
  return { user: publicAccount(account), ...await credentialsFor(account) };
};

export const loginUser = async (email: string, password: string) => {
  if (typeof email !== 'string' || typeof password !== 'string') throw new Error('Invalid email or password');
  const account = await accountRepo.findAccountByEmail(email);
  if (!account || !await bcrypt.compare(password, account.passwordHash)) throw new Error('Invalid email or password');
  return { user: publicAccount(account), ...await credentialsFor(account) };
};

export const refreshAccessToken = (token: string) => {
  const decoded = verifyRefreshToken(token) as { userId: string; role: string };
  return { accessToken: generateAccessToken(decoded.userId, decoded.role) };
};
