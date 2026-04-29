import mongoose, { Schema, Types, Model } from 'mongoose';

export interface IUserGroup {
  group_id: Types.ObjectId;
  role: 'member' | 'leader';
}

export interface IUser {
  username: string;
  password_hash: string;
  company_id?: Types.ObjectId | null;
  role: 'admin' | 'manager' | 'user';
  status: 'active' | 'inactive' | 'suspended';
  groups: IUserGroup[];
}

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
    },
    password_hash: {
      type: String,
      required: true,
    },
    company_id: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: false,
    },
    role: {
      type: String,
      enum: ['admin', 'manager', 'user'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended'],
      default: 'active',
    },
    groups: [
      {
        group_id: {
          type: Schema.Types.ObjectId,
          ref: 'Group',
        },
        role: {
          type: String,
          enum: ['member', 'leader'],
          default: 'member',
        },
      },
    ],
  },
  {
    timestamps: false,
  }
);

const User: Model<IUser> = mongoose.model<IUser>('User', userSchema);
export default User;
