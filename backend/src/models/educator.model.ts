import { Document, Schema, model } from 'mongoose';

export interface IStream {
  _id?: any;
  title: string;
  date: Date;
  duration: number;
  viewers: number;
  isUpcoming: boolean;
  thumbnail?: string;
}

export interface IMonthlyData {
  month: string;
  viewers: number;
  followers: number;
}

export interface IRecentFollower {
  name: string;
  initials: string;
  joinedAt: Date;
}

export interface IEducator extends Document {
  name: string;
  email: string;
  password: string;
  bio?: string;
  avatar?: string;
  cover?: string;
  followers: number;
  totalStreams: number;
  avgViewers: number;
  hoursTaught: number;
  totalComments: number;
  subject?: string;
  streams: IStream[];
  monthlyData: IMonthlyData[];
  recentFollowers: IRecentFollower[];
  /** Stream Video SDK user id (same as Mongo _id string after signup). */
  streamUserId?: string;
  /** Latest Stream Video client token (refreshed on signup/login). */
  streamToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StreamSchema = new Schema<IStream>({
  title: String,
  date: Date,
  duration: Number,
  viewers: Number,
  isUpcoming: Boolean,
  thumbnail: String,
});

const MonthlyDataSchema = new Schema<IMonthlyData>({
  month: String,
  viewers: Number,
  followers: Number,
});

const RecentFollowerSchema = new Schema<IRecentFollower>({
  name: String,
  initials: String,
  joinedAt: Date,
});

const EducatorSchema = new Schema<IEducator>(
  {
    name:     { type: String, required: true, trim: true },
    email:    { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    bio:      { type: String },
    avatar:   { type: String },
    cover:    { type: String },
    followers:     { type: Number, default: 0 },
    totalStreams:   { type: Number, default: 0 },
    avgViewers:    { type: Number, default: 0 },
    hoursTaught:   { type: Number, default: 0 },
    totalComments: { type: Number, default: 0 },
    subject:        { type: String },
    streams:        { type: [StreamSchema], default: [] },
    monthlyData:    { type: [MonthlyDataSchema], default: [] },
    recentFollowers:{ type: [RecentFollowerSchema], default: [] },
    streamUserId: { type: String },
    streamToken:  { type: String },
  },
  { timestamps: true }
);

export default model<IEducator>('Educator', EducatorSchema);
