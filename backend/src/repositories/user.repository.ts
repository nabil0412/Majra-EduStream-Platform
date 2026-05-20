import mongoose from 'mongoose';
import User from '../models/user.model';

// All direct MongoDB calls for the User (student) collection live here.

export const findUserByEmail = (email: string) =>
  User.findOne({ email });

export const findUserById = (id: string) =>
  User.findById(id).select('-password');

export const createUser = (data: {
  name: string;
  email: string;
  password: string;
  role: 'student' | 'educator';
  avatar?: string;
  interests?: string[];
  bio?: string;
}) => User.create(data);

export const updateUserById = (
  id: string,
  updates: Record<string, unknown>
) =>
  User.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('-password');

export const pushFollowedEducator = (
  studentId: string,
  educatorOid: mongoose.Types.ObjectId
) =>
  User.findByIdAndUpdate(studentId, { $push: { followedEducators: educatorOid } });

export const pullFollowedEducator = (
  studentId: string,
  educatorOid: mongoose.Types.ObjectId
) =>
  User.findByIdAndUpdate(studentId, { $pull: { followedEducators: educatorOid } });

