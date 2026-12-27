import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { explainIngredientWithGroq } from '@/lib/groq';
import { retrieveNutritionKnowledge } from '@/lib/rag/retrieve';
import { fetchPubChemIngredientSummary } from '@/lib/pubchem';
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

    const [rag, pubchem] = await Promise.all([
      retrieveNutritionKnowledge({
        query: ragQuery,
        topK: 4,
        maxContextChars: 1400,
      }),
      fetchPubChemIngredientSummary(parsed.ingredient),
    ]);

    const pubchemNote = pubchem
      ? `[Source: PubChem (NIH) | CID ${pubchem.cid}${pubchem.molecularFormula ? ` | Formula: ${pubchem.molecularFormula}` : ''}]\n${pubchem.description || `Identified chemical compound in PubChem (CID ${pubchem.cid}).`}`
      : '';

    const combinedContext = [rag.contextText, pubchemNote].filter(Boolean).join('\n\n');

    const insight = await explainIngredientWithGroq({
      ingredient: parsed.ingredient,
      productName: parsed.productName,
      ingredientsText: parsed.ingredientsText,
      ragContext: combinedContext || undefined,
    });

    const supportingSources = [
      ...rag.sources.map((s) => ({
        title: s.title,
        sourceName: s.sourceName,
        evidenceTier: s.evidenceTier,
        ...(s.sourceUrl ? { sourceUrl: s.sourceUrl } : {}),
      })),
      ...(pubchem
        ? [
            {
              title: `${pubchem.name} (CID ${pubchem.cid})`,
              sourceName: 'PubChem (NIH)',
              evidenceTier: 'tier_2_peer_reviewed',
              sourceUrl: pubchem.sourceUrl,
            },
          ]
        : []),
    ];

    return jsonOk({
      insight: {
        ...insight,
        supportingSources,
        evidenceConfidence:
          supportingSources.length === 0
            ? 'limited'
            : insight.evidenceConfidence ?? 'moderate',
      },
      rag: {
        mode: rag.mode,
        sources: rag.sources,
      },
      pubchem,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
