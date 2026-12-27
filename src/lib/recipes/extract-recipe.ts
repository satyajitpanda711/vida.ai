import Groq from 'groq-sdk';
import {
  ExtractedRecipeDraftSchema,
  type ExtractedRecipeDraft,
} from '@/lib/schemas/recipe';

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

/**
 * Extracts a structured recipe draft (title, servings, raw ingredients, raw instructions)
 * from webpage text, JSON-LD, video transcript, or pasted user text.
 */
export async function extractRecipeDraft(params: {
  rawText: string;
  transcript?: string | null;
  pageTitle?: string | null;
  servingsOverride?: number;
}): Promise<ExtractedRecipeDraft> {
  const combinedInput = [
    params.pageTitle ? `Page Title: ${params.pageTitle}` : null,
    params.transcript ? `Video Transcript:\n${params.transcript}` : null,
    params.rawText ? `Source Text:\n${params.rawText}` : null,
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 16000);

  if (combinedInput.trim().length < 10) {
    throw new Error('Not enough recipe content to extract ingredients.');
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY environment variable is not defined.');
  }

  const groq = new Groq({ apiKey });
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

  const systemPrompt = `You are a culinary data extractor.
Extract the recipe from the provided text or transcript into strict JSON matching:
{
  "title": "string",
  "description": "string",
  "contentKind": "single_meal" | "diet_plan",
  "servings": number,
  "prepTimeMinutes": number | null,
  "cookTimeMinutes": number | null,
  "cuisine": "string",
  "tags": ["string"],
  "ingredients": ["quantity unit ingredient name (preparation)"],
  "instructions": ["step text"]
}
Rules:
- Set "contentKind" to "diet_plan" ONLY if the source describes a multi-meal full-day/multi-day diet plan (e.g., separate breakfast + lunch + dinner); otherwise set "single_meal".
- Output all fields (title, ingredients, instructions) in clear English (translate Hindi/Hinglish ingredient names cleanly, e.g., "1 cup suji (semolina)", "100g kala chana").
- Keep every ingredient with its quantity and unit when mentioned.
- If the source is a known dish video/title whose description omits exact quantities, infer the standard core ingredients for that dish so the user can edit them, and mark it clearly in "description".
- Never return null for arrays; use [] if empty.
- Default servings to 1 if unspecified.`;

  const completion = await groq.chat.completions.create({
    model,
    temperature: 0.1,
    max_completion_tokens: 4096,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: combinedInput },
    ],
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response from recipe extraction model.');
  }

  const rawParsed = JSON.parse(extractJsonObject(content)) as Record<string, unknown>;
  if (Array.isArray(rawParsed.ingredients)) {
    rawParsed.ingredients = rawParsed.ingredients
      .map((item) => (typeof item === 'string' ? item.trim() : JSON.stringify(item)))
      .filter((item) => item.length > 0);
  }
  if (Array.isArray(rawParsed.instructions)) {
    rawParsed.instructions = rawParsed.instructions
      .map((item) => (typeof item === 'string' ? item.trim() : JSON.stringify(item)))
      .filter((item) => item.length > 0);
  }

  const parsed = ExtractedRecipeDraftSchema.parse(rawParsed);
  if (parsed.ingredients.length === 0) {
    throw new Error(
      'Could not find ingredients in this link. Try pasting the recipe caption or ingredients below.'
    );
  }

  if (params.servingsOverride && params.servingsOverride > 0) {
    parsed.servings = params.servingsOverride;
  }

  return parsed;
}
