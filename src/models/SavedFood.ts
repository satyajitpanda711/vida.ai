import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type { NutrientProfile } from '@/lib/schemas';
import type { MealType } from '@/models/FoodLog';

export interface ISavedFood extends Document {
  userId: Types.ObjectId;
  name: string;
  brand: string;
  portionLabel: string;
  defaultMealType: MealType;
  source: 'manual' | 'ai_estimated' | 'product';
  nutrients: NutrientProfile;
  usageCount: number;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NutrientSubSchema = new Schema<NutrientProfile>(
  {
    calories: { type: Number, default: null },
    protein: { type: Number, default: null },
    carbs: { type: Number, default: null },
    sugar: { type: Number, default: null },
    fat: { type: Number, default: null },
    saturatedFat: { type: Number, default: null },
    fiber: { type: Number, default: null },
    sodiumMg: { type: Number, default: null },
  },
  { _id: false }
);

const SavedFoodSchema = new Schema<ISavedFood>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    brand: { type: String, default: '', trim: true },
    portionLabel: { type: String, default: '1 serving', trim: true },
    defaultMealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'snack'],
      default: 'snack',
    },
    source: {
      type: String,
      enum: ['manual', 'ai_estimated', 'product'],
      default: 'manual',
    },
    nutrients: { type: NutrientSubSchema, required: true },
    usageCount: { type: Number, default: 1 },
    lastUsedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

SavedFoodSchema.index({ userId: 1, usageCount: -1, lastUsedAt: -1 });

export const SavedFood: Model<ISavedFood> =
  mongoose.models.SavedFood || mongoose.model<ISavedFood>('SavedFood', SavedFoodSchema);
