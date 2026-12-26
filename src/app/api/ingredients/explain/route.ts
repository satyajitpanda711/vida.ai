import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { explainIngredientWithGroq } from '@/lib/groq';
import { retrieveNutritionKnowledge } from '@/lib/rag/retrieve';
import { handleApiError, jsonOk } from '@/lib/api-response';

const ExplainIngredientRequestSchema = z.object({
  ingredient: z.string().trim().min(1).max(160),
  productName: z.string().trim().max(200).optional(),
  ingredientsText: z.string().trim().max(2000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);
    const body = await req.json();
    const parsed = ExplainIngredientRequestSchema.parse(body);

    const ragQuery = [parsed.ingredient, parsed.productName]
      .filter(Boolean)
      .join(' ');
    const rag = await retrieveNutritionKnowledge({
      query: ragQuery,
      topK: 4,
      maxContextChars: 1400,
    });

    const insight = await explainIngredientWithGroq({
      ingredient: parsed.ingredient,
      productName: parsed.productName,
      ingredientsText: parsed.ingredientsText,
      ragContext: rag.contextText || undefined,
    });

    // Attach only verified retrieved sources (never model-invented citations)
    const supportingSources = rag.sources.map((s) => ({
      title: s.title,
      sourceName: s.sourceName,
      evidenceTier: s.evidenceTier,
      ...(s.sourceUrl ? { sourceUrl: s.sourceUrl } : {}),
    }));

    return jsonOk({
      insight: {
        ...insight,
        supportingSources,
        evidenceConfidence:
          rag.sources.length === 0 ? 'limited' : insight.evidenceConfidence ?? 'moderate',
      },
      rag: {
        mode: rag.mode,
        sources: rag.sources,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
