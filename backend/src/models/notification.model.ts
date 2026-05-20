import mongoose, { Document, Schema } from 'mongoose';

export type NotificationType = 'stream-started' | 'stream-scheduled';

export interface INotification extends Document {
  recipient: mongoose.Types.ObjectId;
  educator: mongoose.Types.ObjectId;
  stream?: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    educator:  { type: Schema.Types.ObjectId, ref: 'Educator', required: true },
    stream:    { type: Schema.Types.ObjectId, ref: 'Stream' },
    type:      { type: String, enum: ['stream-started', 'stream-scheduled'], required: true },
    title:     { type: String, required: true },
    message:   { type: String, required: true },
    read:      { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export default mongoose.model<INotification>('Notification', NotificationSchema);
