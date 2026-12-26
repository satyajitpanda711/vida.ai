import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type { NutrientProfile } from '@/lib/schemas';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface IFoodLog extends Document {
  userId: Types.ObjectId;
  barcode: string | null;
  productName: string;
  brand: string;
  mealType: MealType;
  servings: number;
  basis: 'perServing' | 'per100g';
  gramsConsumed: number | null;
  dataSource: 'measured_label' | 'database_derived' | 'ai_estimated' | 'manual';
  confidence: 'high' | 'medium' | 'low' | null;
  idempotencyKey?: string | null;
  /**
   * Immutable snapshot of total nutrients consumed for this log entry at the time of logging.
   * Prevents historical calorie/macro reports from changing if product data is later refreshed.
   */
  nutrientSnapshot: NutrientProfile;
  /**
   * Immutable snapshot of the product's per-100g and per-serving reference at log time.
   */
  sourceReferenceSnapshot: {
    servingSize: string | null;
    per100g: NutrientProfile | null;
    perServing: NutrientProfile | null;
  };
  loggedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NutrientSnapshotSubSchema = new Schema<NutrientProfile>(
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

const FoodLogSchema = new Schema<IFoodLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    barcode: { type: String, default: null, trim: true },
    productName: { type: String, required: true, trim: true },
    brand: { type: String, default: '', trim: true },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'snack'],
      required: true,
    },
    servings: { type: Number, required: true, min: 0.01 },
    basis: { type: String, enum: ['perServing', 'per100g'], default: 'perServing' },
    gramsConsumed: { type: Number, default: null },
    dataSource: {
      type: String,
      enum: ['measured_label', 'database_derived', 'ai_estimated', 'manual'],
      default: 'manual',
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: null,
    },
    idempotencyKey: { type: String, default: undefined },
    nutrientSnapshot: { type: NutrientSnapshotSubSchema, required: true },
    sourceReferenceSnapshot: {
      servingSize: { type: String, default: null },
      per100g: { type: NutrientSnapshotSubSchema, default: null },
      perServing: { type: NutrientSnapshotSubSchema, default: null },
    },
    loggedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

FoodLogSchema.index({ userId: 1, loggedAt: -1 });
FoodLogSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

export const FoodLog: Model<IFoodLog> =
  mongoose.models.FoodLog || mongoose.model<IFoodLog>('FoodLog', FoodLogSchema);
