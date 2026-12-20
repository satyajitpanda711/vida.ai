import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  dailyCalorieGoal: number;
  macroGoals: {
    protein: number;
    carbs: number;
    fat: number;
  };
  dietaryPreferences: string[];
  dailyWaterGoalMl: number;
  livingSetup: 'hostel_mess' | 'hostel_self' | 'home_kitchen';
  biometrics?: {
    age?: number;
    gender?: 'male' | 'female';
    heightCm?: number;
    weightKg?: number;
    activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active';
    fitnessGoal?: 'lose' | 'maintain' | 'gain';
  };
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    dailyCalorieGoal: { type: Number, default: 2000, min: 800, max: 10000 },
    macroGoals: {
      protein: { type: Number, default: 120 },
      carbs: { type: Number, default: 225 },
      fat: { type: Number, default: 65 },
    },
    dietaryPreferences: { type: [String], default: [] },
    dailyWaterGoalMl: { type: Number, default: 2500, min: 500, max: 10000 },
    livingSetup: {
      type: String,
      enum: ['hostel_mess', 'hostel_self', 'home_kitchen'],
      default: 'home_kitchen',
    },
    biometrics: {
      age: { type: Number },
      gender: { type: String, enum: ['male', 'female'] },
      heightCm: { type: Number },
      weightKg: { type: Number },
      activityLevel: { type: String, enum: ['sedentary', 'light', 'moderate', 'active'] },
      fitnessGoal: { type: String, enum: ['lose', 'maintain', 'gain'] },
    },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
