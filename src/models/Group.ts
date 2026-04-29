import mongoose, { Schema, Types, Model } from 'mongoose';

export interface IGroup {
  name: string;
  company_id: Types.ObjectId;
  created_by?: Types.ObjectId;
}

const groupSchema = new Schema<IGroup>(
  {
    name: {
      type: String,
      required: true,
    },
    company_id: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
  },
  {
    timestamps: false,
  }
);

const Group: Model<IGroup> = mongoose.model<IGroup>('Group', groupSchema);
export default Group;
