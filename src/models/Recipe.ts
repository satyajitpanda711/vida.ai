import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type {
  NormalizedRecipeIngredient,
  RecipeInstructionStep,
  RecipeNutritionSummary,
  RecipeSourceType,
} from '@/lib/schemas/recipe';

export interface IRecipe extends Document {
  userId: Types.ObjectId;
  importId?: Types.ObjectId | null;
  title: string;
  description: string;
  contentKind: 'single_meal' | 'diet_plan';
  imageUrl: string | null;
  sourceUrl: string | null;
  sourceType: RecipeSourceType;
  servings: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  cuisine: string;
  tags: string[];
  ingredients: NormalizedRecipeIngredient[];
  instructions: RecipeInstructionStep[];
  nutrition: RecipeNutritionSummary;
  createdAt: Date;
  updatedAt: Date;
}

const NutrientSubSchema = new Schema(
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

const IngredientSubSchema = new Schema<NormalizedRecipeIngredient>(
  {
    rawText: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true },
    unit: { type: String, required: true },
    grams: { type: Number, required: true },
    preparation: { type: String, default: undefined },
    matchedSource: {
      type: String,
      enum: ['ifct', 'indb', 'usda', 'estimated'],
      required: true,
    },
    matchedFoodName: { type: String, default: undefined },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      required: true,
    },
    nutrients: { type: NutrientSubSchema, required: true },
  },
  { _id: false }
);

const InstructionSubSchema = new Schema<RecipeInstructionStep>(
  {
    stepNumber: { type: Number, required: true },
    title: { type: String, required: true },
    instruction: { type: String, required: true },
    durationMinutes: { type: Number, default: undefined },
    tip: { type: String, default: undefined },
  },
  { _id: false }
);

const RecipeSchema = new Schema<IRecipe>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    importId: { type: Schema.Types.ObjectId, ref: 'RecipeImport', default: null },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    contentKind: {
      type: String,
      enum: ['single_meal', 'diet_plan'],
      default: 'single_meal',
    },
    imageUrl: { type: String, default: null },
    sourceUrl: { type: String, default: null },
    sourceType: {
      type: String,
      enum: ['url', 'youtube', 'instagram', 'tiktok', 'text', 'video_file'],
      required: true,
    },
    servings: { type: Number, required: true, min: 0.1, default: 1 },
    prepTimeMinutes: { type: Number, default: null },
    cookTimeMinutes: { type: Number, default: null },
    cuisine: { type: String, default: '' },
    tags: { type: [String], default: [] },
    ingredients: { type: [IngredientSubSchema], default: [] },
    instructions: { type: [InstructionSubSchema], default: [] },
    nutrition: {
      total: { type: NutrientSubSchema, required: true },
      perServing: { type: NutrientSubSchema, required: true },
      provenanceBreakdown: {
        ifctCount: { type: Number, default: 0 },
        indbCount: { type: Number, default: 0 },
        usdaCount: { type: Number, default: 0 },
        estimatedCount: { type: Number, default: 0 },
      },
    },
  },
  { timestamps: true }
);

RecipeSchema.index({ userId: 1, createdAt: -1 });

export const Recipe: Model<IRecipe> =
  mongoose.models.Recipe || mongoose.model<IRecipe>('Recipe', RecipeSchema);
