import mongoose, { Document, Model, Schema } from 'mongoose';

export type EvidenceTier =
  | 'tier_1_guideline'
  | 'tier_2_peer_reviewed'
  | 'tier_3_reference'
  | 'unverified';

export interface INutritionKnowledge extends Document {
  content: string;
  metadata: {
    documentId: string;
    title: string;
    source: string;
    sourceName?: string;
    sourceUrl?: string;
    evidenceTier?: EvidenceTier;
    publicationDate?: string;
    lastVerifiedAt?: Date;
    category: string;
    language: string;
    version: number;
    chunkIndex: number;
  };
  embedding: number[];
  createdAt: Date;
  updatedAt: Date;
}

const NutritionKnowledgeSchema = new Schema<INutritionKnowledge>(
  {
    content: { type: String, required: true },
    metadata: {
      documentId: { type: String, required: true, index: true },
      title: { type: String, required: true },
      source: { type: String, required: true },
      sourceName: { type: String, default: undefined },
      sourceUrl: { type: String, default: undefined },
      evidenceTier: {
        type: String,
        enum: ['tier_1_guideline', 'tier_2_peer_reviewed', 'tier_3_reference', 'unverified'],
        default: 'tier_3_reference',
      },
      publicationDate: { type: String, default: undefined },
      lastVerifiedAt: { type: Date, default: Date.now },
      category: { type: String, required: true, index: true },
      language: { type: String, default: 'en', index: true },
      version: { type: Number, default: 1 },
      chunkIndex: { type: Number, required: true },
    },
    embedding: { type: [Number], required: true },
  },
  {
    timestamps: true,
    collection: 'nutrition_knowledge',
  }
);

NutritionKnowledgeSchema.index(
  { 'metadata.documentId': 1, 'metadata.chunkIndex': 1 },
  { unique: true }
);

export const NutritionKnowledge: Model<INutritionKnowledge> =
  mongoose.models.NutritionKnowledge ||
  mongoose.model<INutritionKnowledge>('NutritionKnowledge', NutritionKnowledgeSchema);
