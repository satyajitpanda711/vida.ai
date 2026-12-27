import mongoose, { Document, Model, Schema } from 'mongoose';
import type { AIAnalysis, NutrientProfile } from '@/lib/schemas';

export interface IAlternativeItem {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  per100g: NutrientProfile;
  rank: number;
  reason: string;
  keyImprovements: string[];
}

export interface IProduct extends Document {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  source?: 'openfoodfacts' | 'ifct2017' | 'usda_fdc' | 'manual';
  categories: string[];
  categoryTags: string[];
  ingredientsText: string;
  nutriScore: string | null;
  novaGroup: number | null;
  servingSize: string | null;
  servingQuantityGrams: number | null;
  nutrients: {
    per100g: NutrientProfile;
    perServing: NutrientProfile;
  };
  aiAnalysis: AIAnalysis | null;
  aiAnalyzedAt: Date | null;
  alternatives: IAlternativeItem[];
  alternativesFetchedAt: Date | null;
  fetchedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NutrientProfileSubSchema = new Schema<NutrientProfile>(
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

const AlternativeItemSubSchema = new Schema<IAlternativeItem>(
  {
    barcode: { type: String, required: true },
    name: { type: String, required: true },
    brand: { type: String, default: 'Unknown Brand' },
    imageUrl: { type: String, default: null },
    nutriScore: { type: String, default: null },
    novaGroup: { type: Number, default: null },
    per100g: { type: NutrientProfileSubSchema, required: true },
    rank: { type: Number, required: true },
    reason: { type: String, required: true },
    keyImprovements: { type: [String], default: [] },
  },
  { _id: false }
);

const ProductSchema = new Schema<IProduct>(
  {
    barcode: { type: String, required: true, unique: true, index: true, trim: true },
    name: { type: String, required: true, trim: true },
    brand: { type: String, default: 'Unknown Brand', trim: true },
    imageUrl: { type: String, default: null },
    source: {
      type: String,
      enum: ['openfoodfacts', 'ifct2017', 'usda_fdc', 'manual'],
      default: 'openfoodfacts',
    },
    categories: { type: [String], default: [] },
    categoryTags: { type: [String], default: [] },
    ingredientsText: { type: String, default: '' },
    nutriScore: { type: String, default: null },
    novaGroup: { type: Number, default: null },
    servingSize: { type: String, default: null },
    servingQuantityGrams: { type: Number, default: null },
    nutrients: {
      per100g: { type: NutrientProfileSubSchema, required: true },
      perServing: { type: NutrientProfileSubSchema, required: true },
    },
    aiAnalysis: { type: Schema.Types.Mixed, default: null },
    aiAnalyzedAt: { type: Date, default: null },
    alternatives: { type: [AlternativeItemSubSchema], default: [] },
    alternativesFetchedAt: { type: Date, default: null },
    fetchedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Product: Model<IProduct> =
  mongoose.models.Product || mongoose.model<IProduct>('Product', ProductSchema);
