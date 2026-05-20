import mongoose, { Document, Schema } from 'mongoose';

// Exact copy of Member 1's User model — same 'User' collection in MongoDB.
// Used for students (and educators who also authenticate via this collection).
// Educator-specific profile data lives in the separate Educator model.

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: 'student' | 'educator';
  avatar?: string;
  interests?: string[];
  bio?: string;
  followedEducators?: mongoose.Types.ObjectId[];
  notificationPreferences?: {
    emailNotifications: boolean;
    streamStarted: boolean;
    streamScheduled: boolean;
  };
  /** Stream Video SDK user id (same as Mongo _id string after signup). */
  streamUserId?: string;
  /** Latest Stream Video client token (refreshed on signup/login). */
  streamToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name:     { type: String, required: true, trim: true },
    email:    { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    role:     { type: String, enum: ['student', 'educator'], required: true },
    avatar:   { type: String },
    interests: [{ type: String }],
    bio:      { type: String },
    followedEducators: [{ type: Schema.Types.ObjectId, ref: 'Educator' }],
    notificationPreferences: {
      emailNotifications: { type: Boolean, default: true },
      streamStarted:      { type: Boolean, default: true },
      streamScheduled:    { type: Boolean, default: true },
    },
    streamUserId: { type: String },
    streamToken:  { type: String },
  },
  { timestamps: true }
);

export default mongoose.model<IUser>('User', UserSchema);
