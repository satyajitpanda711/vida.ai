import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IWaterLog extends Document {
  userId: Types.ObjectId;
  amountMl: number;
  loggedAt: Date;
  createdAt: Date;
}

const WaterLogSchema = new Schema<IWaterLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amountMl: { type: Number, required: true, min: 10, max: 5000 },
    loggedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

WaterLogSchema.index({ userId: 1, loggedAt: -1 });

export const WaterLog: Model<IWaterLog> =
  mongoose.models.WaterLog || mongoose.model<IWaterLog>('WaterLog', WaterLogSchema);
