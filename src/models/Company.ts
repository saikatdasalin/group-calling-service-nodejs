import mongoose, { Schema, Types, Model } from 'mongoose';

export interface ICompany {
  name: string;
  created_by?: Types.ObjectId;
  created_at: Date;
}

const companySchema = new Schema<ICompany>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    created_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

const Company: Model<ICompany> = mongoose.model<ICompany>('Company', companySchema);
export default Company;
