import Groq from 'groq-sdk';
import { z } from 'zod';
import {
  RecipeInstructionStepSchema,
  type NormalizedRecipeIngredient,
  type RecipeInstructionStep,
} from '@/lib/schemas/recipe';

const InstructionBatchSchema = z.object({
  steps: z.array(RecipeInstructionStepSchema),
});

/**
 * Converts raw instruction lines into numbered, structured cooking steps.
 * Falls back to deterministic step formatting if Groq is unavailable.
 */
export async function generateRecipeInstructions(params: {
  title: string;
  rawInstructions: string[];
  ingredients: NormalizedRecipeIngredient[];
}): Promise<RecipeInstructionStep[]> {
  const apiKey = process.env.GROQ_API_KEY;
  if (apiKey) {
    try {
      const groq = new Groq({ apiKey });
      const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
      const completion = await groq.chat.completions.create({
        model,
        temperature: 0.2,
        max_completion_tokens: 2048,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Structure the cooking steps into strict JSON {"steps":[{"stepNumber":1,"title":"string","instruction":"string","durationMinutes"?:number,"tip"?:string}]}. Keep steps concise, accurate, and grounded in the listed ingredients.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              title: params.title,
              ingredients: params.ingredients.map((i) => `${i.quantity} ${i.unit} ${i.name}`),
              rawInstructions: params.rawInstructions,
            }),
          },
        ],
      });
      const content = completion.choices[0]?.message?.content;
      if (content) {
        const parsed = InstructionBatchSchema.parse(JSON.parse(content));
        if (parsed.steps.length > 0) {
          return parsed.steps;
        }
      }
    } catch {
      // Fall back to deterministic step formatting
    }
  }

  if (params.rawInstructions.length > 0) {
    return params.rawInstructions.map((line, index) => ({
      stepNumber: index + 1,
      title: `Step ${index + 1}`,
      instruction: line.trim(),
    }));
  }

  return [
    {
      stepNumber: 1,
      title: 'Prepare ingredients',
      instruction: `Prepare and combine ${params.ingredients.map((i) => i.name).join(', ')}.`,
    },
  ];
}
