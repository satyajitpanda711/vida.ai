import { z } from 'zod';
import { NutrientProfileSchema } from '@/lib/schemas';

export const RecipeSourceTypeSchema = z.enum([
  'url',
  'youtube',
  'instagram',
  'tiktok',
  'text',
  'video_file',
]);

export type RecipeSourceType = z.infer<typeof RecipeSourceTypeSchema>;

export const IngredientMatchSourceSchema = z.enum([
  'ifct',
  'indb',
  'usda',
  'estimated',
]);

export type IngredientMatchSource = z.infer<typeof IngredientMatchSourceSchema>;

export const NormalizedRecipeIngredientSchema = z.object({
  rawText: z.string().min(1),
  name: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string().min(1),
  grams: z.number().nonnegative(),
  preparation: z.string().optional(),
  matchedSource: IngredientMatchSourceSchema,
  matchedFoodName: z.string().optional(),
  confidence: z.enum(['high', 'medium', 'low']),
  nutrients: NutrientProfileSchema,
});

export type NormalizedRecipeIngredient = z.infer<
  typeof NormalizedRecipeIngredientSchema
>;

export const RecipeInstructionStepSchema = z.object({
  stepNumber: z.number().int().positive(),
  title: z.string().min(1),
  instruction: z.string().min(1),
  durationMinutes: z.number().nonnegative().optional(),
  tip: z.string().optional(),
});

export type RecipeInstructionStep = z.infer<typeof RecipeInstructionStepSchema>;

export const RecipeNutritionSummarySchema = z.object({
  total: NutrientProfileSchema,
  perServing: NutrientProfileSchema,
  provenanceBreakdown: z.object({
    ifctCount: z.number().int().nonnegative(),
    indbCount: z.number().int().nonnegative(),
    usdaCount: z.number().int().nonnegative(),
    estimatedCount: z.number().int().nonnegative(),
  }),
});

export type RecipeNutritionSummary = z.infer<typeof RecipeNutritionSummarySchema>;

export const ExtractedRecipeDraftSchema = z.object({
  title: z.string().min(1).catch('Imported Recipe'),
  description: z.string().catch(''),
  contentKind: z.enum(['single_meal', 'diet_plan']).catch('single_meal'),
  servings: z.coerce.number().positive().catch(1),
  prepTimeMinutes: z.coerce.number().nonnegative().nullable().catch(null),
  cookTimeMinutes: z.coerce.number().nonnegative().nullable().catch(null),
  cuisine: z.string().catch(''),
  tags: z.array(z.string()).catch([]),
  ingredients: z.array(z.string().min(1)).catch([]),
  instructions: z.array(z.string().min(1)).catch([]),
});

export type ExtractedRecipeDraft = z.infer<typeof ExtractedRecipeDraftSchema>;

export const RecipeImportRequestSchema = z
  .object({
    sourceUrl: z.string().url().optional(),
    rawText: z.string().min(10).max(20000).optional(),
    imageUrl: z.string().max(1500000).optional(),
    sourceType: RecipeSourceTypeSchema.optional(),
    servingsOverride: z.number().positive().max(100).optional(),
    transcriptOverride: z.string().min(10).max(20000).optional(),
  })
  .refine((data) => Boolean(data.sourceUrl || data.rawText), {
    message: 'Provide either sourceUrl or rawText to import a recipe.',
  });

export type RecipeImportRequest = z.infer<typeof RecipeImportRequestSchema>;

export const RecipeUpdateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  servings: z.number().positive().max(100).optional(),
  prepTimeMinutes: z.number().nonnegative().nullable().optional(),
  cookTimeMinutes: z.number().nonnegative().nullable().optional(),
  cuisine: z.string().max(100).optional(),
  tags: z.array(z.string()).optional(),
  ingredients: z.array(NormalizedRecipeIngredientSchema).min(1).optional(),
  instructions: z.array(RecipeInstructionStepSchema).optional(),
});

export type RecipeUpdateRequest = z.infer<typeof RecipeUpdateSchema>;

export const RecipeLogRequestSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('lunch'),
  servingsConsumed: z.number().positive().max(50).default(1),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export type RecipeLogRequest = z.infer<typeof RecipeLogRequestSchema>;
