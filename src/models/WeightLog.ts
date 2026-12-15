import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IWeightLog extends Document {
  userId: Types.ObjectId;
  weightKg: number;
  note: string;
  loggedAt: Date;
  createdAt: Date;
}

const WeightLogSchema = new Schema<IWeightLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    weightKg: { type: Number, required: true, min: 20, max: 350 },
    note: { type: String, default: '', trim: true },
    loggedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

WeightLogSchema.index({ userId: 1, loggedAt: -1 });

export const WeightLog: Model<IWeightLog> =
  mongoose.models.WeightLog || mongoose.model<IWeightLog>('WeightLog', WeightLogSchema);
