import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type { MealPlan as MealPlanType } from '@/lib/schemas';

export interface ISavedMealPlan extends Document {
  userId: Types.ObjectId;
  planTitle: string;
  dailyTargetSummary: string;
  startDate: string; // YYYY-MM-DD
  targets: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  selectedMeals: Array<'breakfast' | 'lunch' | 'snack' | 'dinner'>;
  days: MealPlanType['days'];
  groceryList: MealPlanType['groceryList'];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SavedMealPlanSchema = new Schema<ISavedMealPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planTitle: { type: String, required: true },
    dailyTargetSummary: { type: String, default: '' },
    startDate: { type: String, required: true },
    targets: {
      calories: { type: Number, required: true },
      protein: { type: Number, required: true },
      carbs: { type: Number, required: true },
      fat: { type: Number, required: true },
    },
    selectedMeals: {
      type: [String],
      default: ['breakfast', 'lunch', 'snack', 'dinner'],
    },
    days: { type: Schema.Types.Mixed, default: [] },
    groceryList: { type: Schema.Types.Mixed, default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const SavedMealPlan: Model<ISavedMealPlan> =
  mongoose.models.SavedMealPlan ||
  mongoose.model<ISavedMealPlan>('SavedMealPlan', SavedMealPlanSchema);
