import Groq from 'groq-sdk';
import { z } from 'zod';

export interface BasicNormalizedIngredient {
  rawText: string;
  name: string;
  quantity: number;
  unit: string;
  grams: number;
  preparation?: string;
}

const UNIT_TO_GRAMS: Record<string, number> = {
  g: 1,
  gram: 1,
  grams: 1,
  kg: 1000,
  mg: 0.001,
  ml: 1,
  l: 1000,
  liter: 1000,
  tbsp: 15,
  tablespoon: 15,
  tablespoons: 15,
  tsp: 5,
  teaspoon: 5,
  teaspoons: 5,
  cup: 240,
  cups: 240,
  katori: 150,
  bowl: 200,
  oz: 28.35,
  lb: 453.6,
  pinch: 0.5,
  clove: 5,
  cloves: 5,
  slice: 30,
  slices: 30,
  piece: 50,
  pieces: 50,
  medium: 100,
  large: 140,
  small: 70,
};

const GroqNormalizedBatchSchema = z.object({
  items: z.array(
    z.object({
      rawText: z.string(),
      name: z.string().min(1),
      quantity: z.number().positive(),
      unit: z.string().min(1),
      grams: z.number().nonnegative(),
      preparation: z.string().optional(),
    })
  ),
});

function parseDeterministic(rawText: string): BasicNormalizedIngredient | null {
  const cleaned = rawText.trim();
  const match = cleaned.match(
    /^(\d+(?:\.\d+)?)\s*(kg|g|grams?|mg|ml|l|liters?|tbsp|tablespoons?|tsp|teaspoons?|cups?|katori|bowl|oz|lb|pinch|cloves?|slices?|pieces?|medium|large|small)\b\s*(?:of\s+)?(.+)$/i
  );
  if (!match) return null;

  const quantity = Number(match[1]);
  const unit = match[2].toLowerCase();
  const rest = match[3].trim();
  const factor = UNIT_TO_GRAMS[unit];
  if (!Number.isFinite(quantity) || !factor) return null;

  const [namePart, prepPart] = rest.split(',').map((s) => s.trim());
  return {
    rawText: cleaned,
    name: namePart || rest,
    quantity,
    unit,
    grams: Math.round(quantity * factor * 10) / 10,
    ...(prepPart ? { preparation: prepPart } : {}),
  };
}

/**
 * Normalizes raw ingredient strings into structured quantities and estimated gram weights.
 * Uses deterministic unit conversion first, then Groq for ambiguous/colloquial items.
 */
export async function normalizeIngredients(
  rawIngredients: string[]
): Promise<BasicNormalizedIngredient[]> {
  const results: Array<BasicNormalizedIngredient | null> = rawIngredients.map((raw) =>
    parseDeterministic(raw)
  );

  const unresolvedIndexes = results
    .map((item, idx) => (item === null ? idx : -1))
    .filter((idx) => idx !== -1);

  if (unresolvedIndexes.length === 0) {
    return results.filter((x): x is BasicNormalizedIngredient => x !== null);
  }

  const unresolvedTexts = unresolvedIndexes.map((idx) => rawIngredients[idx]);
  const apiKey = process.env.GROQ_API_KEY;

  if (apiKey) {
    try {
      const groq = new Groq({ apiKey });
      const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
      const completion = await groq.chat.completions.create({
        model,
        temperature: 0.1,
        max_completion_tokens: 2048,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Normalize each ingredient line into JSON {"items":[{"rawText","name","quantity":number,"unit","grams":number,"preparation"?:string}]}. Use realistic culinary gram weights (e.g. 1 onion ~ 100g, 1 egg ~ 50g, salt to taste ~ 2g).',
          },
          {
            role: 'user',
            content: JSON.stringify(unresolvedTexts),
          },
        ],
      });

      const content = completion.choices[0]?.message?.content;
      if (content) {
        const parsed = GroqNormalizedBatchSchema.parse(JSON.parse(content));
        unresolvedIndexes.forEach((origIdx, batchIdx) => {
          const item = parsed.items[batchIdx];
          if (item) {
            results[origIdx] = {
              rawText: rawIngredients[origIdx],
              name: item.name,
              quantity: item.quantity,
              unit: item.unit,
              grams: Math.max(0, Math.round(item.grams * 10) / 10),
              ...(item.preparation ? { preparation: item.preparation } : {}),
            };
          }
        });
      }
    } catch {
      // Fall back to safe defaults below
    }
  }

  return results.map((item, idx) => {
    if (item) return item;
    const raw = rawIngredients[idx].trim();
    return {
      rawText: raw,
      name: raw,
      quantity: 1,
      unit: 'serving',
      grams: 50,
    };
  });
}
