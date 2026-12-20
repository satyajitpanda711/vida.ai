import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export interface IMessDayMenu {
  day: DayOfWeek;
  breakfast: string[];
  lunch: string[];
  snacks: string[];
  dinner: string[];
}

export interface IMessMenu extends Document {
  userId: Types.ObjectId;
  templateName: string; // e.g. "Week A", "Regular Mess"
  isActive: boolean;
  days: IMessDayMenu[];
  createdAt: Date;
  updatedAt: Date;
}

const MessDaySubSchema = new Schema<IMessDayMenu>(
  {
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      required: true,
    },
    breakfast: { type: [String], default: [] },
    lunch: { type: [String], default: [] },
    snacks: { type: [String], default: [] },
    dinner: { type: [String], default: [] },
  },
  { _id: false }
);

const MessMenuSchema = new Schema<IMessMenu>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    templateName: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    days: { type: [MessDaySubSchema], required: true },
  },
  { timestamps: true }
);

export const MessMenu: Model<IMessMenu> =
  mongoose.models.MessMenu || mongoose.model<IMessMenu>('MessMenu', MessMenuSchema);
