import mongoose, { Document, Schema } from 'mongoose';

// Standalone Stream collection — used for the global Home Feed.
// Member 3 embeds streams inside the Educator document for per-educator views.
// This collection serves GET /streams/upcoming (all upcoming streams across all educators).

export interface IStream extends Document {
  title: string;
  description?: string;
  educator: mongoose.Types.ObjectId;
  thumbnail?: string;
  topics?: string[];
  scheduledAt: Date;
  isLive: boolean;
  isCompleted: boolean;
  viewers: number;
  /** Distinct user IDs who joined this stream (deduped via $addToSet). */
  uniqueViewers: mongoose.Types.ObjectId[];
  /** Wall-clock time the call actually went live. */
  startedAt?: Date;
  /** Wall-clock time the call ended. */
  endedAt?: Date;
  /** Duration in seconds — computed from startedAt/endedAt on end. */
  durationSeconds?: number;
  /** Stream Video call ID — set when the stream is started */
  callId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StreamSchema = new Schema<IStream>(
  {
    title:       { type: String, required: true, trim: true },
    description: { type: String },
    educator:    { type: Schema.Types.ObjectId, ref: 'Educator', required: true },
    thumbnail:   { type: String },
    topics:      [{ type: String }],
    scheduledAt: { type: Date, required: true },
    isLive:      { type: Boolean, default: false },
    isCompleted: { type: Boolean, default: false },
    viewers:     { type: Number, default: 0 },
    uniqueViewers:   { type: [Schema.Types.ObjectId], default: [] },
    startedAt:       { type: Date },
    endedAt:         { type: Date },
    durationSeconds: { type: Number, default: 0 },
    callId:      { type: String },
  },
  { timestamps: true }
);

export default mongoose.model<IStream>('Stream', StreamSchema);
