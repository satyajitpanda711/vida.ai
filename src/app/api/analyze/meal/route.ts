import { NextRequest } from 'next/server';
import { z } from 'zod';
import { analyzeFoodWithGroq } from '@/lib/groq';
import { retrieveNutritionKnowledge } from '@/lib/rag/retrieve';
import { searchCookedIndianDishes } from '@/lib/indb';
import { withAiCache } from '@/lib/ai-cache';
import { handleApiError, jsonOk } from '@/lib/api-response';

const AnalyzeMealRequestSchema = z.object({
  description: z.string().trim().min(2, 'Please describe your food or upload a label.').max(600),
  goal: z.enum(['lose', 'gain', 'eat_healthier', 'maintain']).optional(),
  ocrText: z.string().trim().max(4000).optional(),
  force: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = AnalyzeMealRequestSchema.parse(body);

    const normalizedDesc = parsed.description.toLowerCase();
    const normalizedOcr = (parsed.ocrText ?? '').trim().toLowerCase();

    const { value, cached, cachedAt } = await withAiCache({
      namespace: 'meal_analysis',
      ttlDays: 30,
      force: parsed.force,
      keyInput: {
        description: normalizedDesc,
        goal: parsed.goal ?? 'eat_healthier',
        ocrText: normalizedOcr,
      },
      compute: async () => {
        const [rag, cookedMatches] = await Promise.all([
          retrieveNutritionKnowledge({
            query: parsed.description,
            topK: 3,
            maxContextChars: 1100,
          }),
          Promise.resolve(searchCookedIndianDishes(parsed.description, 4)),
        ]);

        const analysis = await analyzeFoodWithGroq({
          description: parsed.description,
          goal: parsed.goal,
          ocrText: parsed.ocrText,
          ragContext: rag.contextText || undefined,
          cookedReferences: cookedMatches.length > 0 ? cookedMatches : undefined,
        });

        return {
          analysis,
          rag: {
            mode: rag.mode,
            sources: rag.sources,
          },
          cookedReferences: cookedMatches,
        };
      },
    });

    return jsonOk({
      ...value,
      cached,
      cachedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
