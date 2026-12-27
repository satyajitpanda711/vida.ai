import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type { RecipeSourceType } from '@/lib/schemas/recipe';

export type RecipeImportStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface IRecipeImport extends Document {
  userId: Types.ObjectId;
  sourceUrl: string | null;
  sourceType: RecipeSourceType;
  status: RecipeImportStatus;
  rawContent: string;
  transcript: string | null;
  errorMessage: string | null;
  recipeId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const RecipeImportSchema = new Schema<IRecipeImport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sourceUrl: { type: String, default: null },
    sourceType: {
      type: String,
      enum: ['url', 'youtube', 'instagram', 'tiktok', 'text', 'video_file'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    rawContent: { type: String, default: '' },
    transcript: { type: String, default: null },
    errorMessage: { type: String, default: null },
    recipeId: { type: Schema.Types.ObjectId, ref: 'Recipe', default: null },
  },
  { timestamps: true }
);

RecipeImportSchema.index({ userId: 1, createdAt: -1 });

export const RecipeImport: Model<IRecipeImport> =
  mongoose.models.RecipeImport ||
  mongoose.model<IRecipeImport>('RecipeImport', RecipeImportSchema);
