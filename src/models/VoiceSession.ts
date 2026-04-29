import mongoose, { Schema, Types, Model } from 'mongoose';

export interface IVoiceSession {
  type: 'group' | 'private';
  from_user: Types.ObjectId;
  to_user?: Types.ObjectId;
  group_id?: Types.ObjectId;
  start_time: Date;
  end_time?: Date;
  status: 'active' | 'ended' | 'failed';
}

const voiceSessionSchema = new Schema<IVoiceSession>(
  {
    type: {
      type: String,
      enum: ['group', 'private'],
      required: true,
    },
    from_user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    to_user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    group_id: {
      type: Schema.Types.ObjectId,
      ref: 'Group',
      required: false,
    },
    start_time: {
      type: Date,
      default: Date.now,
    },
    end_time: {
      type: Date,
      required: false,
    },
    status: {
      type: String,
      enum: ['active', 'ended', 'failed'],
      default: 'active',
    },
  },
  {
    timestamps: false,
  }
);

const VoiceSession: Model<IVoiceSession> = mongoose.model<IVoiceSession>(
  'VoiceSession',
  voiceSessionSchema
);
export default VoiceSession;
