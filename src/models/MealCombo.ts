import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type { NutrientProfile } from '@/lib/schemas';
import type { MealType } from '@/models/FoodLog';

export interface IMealComboItem {
  name: string;
  portionLabel: string;
  nutrients: NutrientProfile;
}

export interface IMealCombo extends Document {
  userId: Types.ObjectId;
  name: string;
  defaultMealType: MealType;
  items: IMealComboItem[];
  totalNutrients: NutrientProfile;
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

const MealComboItemSubSchema = new Schema<IMealComboItem>(
  {
    name: { type: String, required: true, trim: true },
    portionLabel: { type: String, default: '1 serving', trim: true },
    nutrients: { type: NutrientSubSchema, required: true },
  },
  { _id: false }
);

const MealComboSchema = new Schema<IMealCombo>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    defaultMealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'snack'],
      default: 'breakfast',
    },
    items: { type: [MealComboItemSubSchema], required: true },
    totalNutrients: { type: NutrientSubSchema, required: true },
    usageCount: { type: Number, default: 1 },
    lastUsedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const MealCombo: Model<IMealCombo> =
  mongoose.models.MealCombo || mongoose.model<IMealCombo>('MealCombo', MealComboSchema);
