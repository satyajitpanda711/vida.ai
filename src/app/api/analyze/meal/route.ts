import { NextRequest } from 'next/server';
import { z } from 'zod';
import { analyzeFoodWithGroq } from '@/lib/groq';
import { retrieveNutritionKnowledge } from '@/lib/rag/retrieve';
import { handleApiError, jsonOk } from '@/lib/api-response';

const AnalyzeMealRequestSchema = z.object({
  description: z.string().trim().min(2, 'Please describe your food or upload a label.').max(600),
  goal: z.enum(['lose', 'gain', 'eat_healthier', 'maintain']).optional(),
  ocrText: z.string().trim().max(4000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = AnalyzeMealRequestSchema.parse(body);

    const rag = await retrieveNutritionKnowledge({
      query: parsed.description,
      topK: 3,
      maxContextChars: 1100,
    });

    const analysis = await analyzeFoodWithGroq({
      description: parsed.description,
      goal: parsed.goal,
      ocrText: parsed.ocrText,
      ragContext: rag.contextText || undefined,
    });

    return jsonOk({
      analysis,
      rag: {
        mode: rag.mode,
        sources: rag.sources,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
