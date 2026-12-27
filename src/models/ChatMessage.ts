import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type { AssistantReply } from '@/lib/schemas';

export interface IChatMessage extends Document {
  userId: Types.ObjectId;
  role: 'user' | 'assistant';
  text: string;
  recommendations: AssistantReply['recommendations'];
  sources: Array<{
    documentId?: string;
    title: string;
    source: string;
    score: number;
    excerpt?: string;
  }>;
  retrievalMode?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, required: true, trim: true },
    recommendations: { type: Schema.Types.Mixed, default: [] },
    sources: { type: Schema.Types.Mixed, default: [] },
    retrievalMode: { type: String, default: undefined },
  },
  { timestamps: true }
);

ChatMessageSchema.index({ userId: 1, createdAt: 1 });

export const ChatMessage: Model<IChatMessage> =
  mongoose.models.ChatMessage ||
  mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
