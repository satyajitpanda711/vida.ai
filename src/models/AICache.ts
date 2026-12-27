import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IAICache extends Document {
  cacheKey: string;
  namespace: 'meal_analysis' | 'ingredient_explain' | 'meal_estimate' | 'meal_plan';
  payload: unknown;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AICacheSchema = new Schema<IAICache>(
  {
    cacheKey: { type: String, required: true, unique: true, index: true },
    namespace: {
      type: String,
      enum: ['meal_analysis', 'ingredient_explain', 'meal_estimate', 'meal_plan'],
      required: true,
      index: true,
    },
    payload: { type: Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: true,
    collection: 'ai_cache',
  }
);

// MongoDB TTL index automatically evicts expired cache entries
AICacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AICache: Model<IAICache> =
  mongoose.models.AICache || mongoose.model<IAICache>('AICache', AICacheSchema);
