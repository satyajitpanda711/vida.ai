import { z } from 'zod';

/**
 * Nutrient profile preserving exact values (nullable when source data omits a field).
 */
export const NutrientProfileSchema = z.object({
  calories: z.number().nonnegative().nullable(),
  protein: z.number().nonnegative().nullable(),
  carbs: z.number().nonnegative().nullable(),
  sugar: z.number().nonnegative().nullable(),
  fat: z.number().nonnegative().nullable(),
  saturatedFat: z.number().nonnegative().nullable(),
  fiber: z.number().nonnegative().nullable(),
  sodiumMg: z.number().nonnegative().nullable(),
});

export type NutrientProfile = z.infer<typeof NutrientProfileSchema>;

/**
 * Structured AI nutrition analysis validated with Zod before persisting to MongoDB.
 */
export const AIAnalysisSchema = z.object({
  healthScore: z.number().int().min(1).max(100),
  verdict: z.enum(['excellent', 'good', 'moderate', 'limit', 'avoid']),
  summary: z.string().min(10).max(600),
  macroQuality: z.object({
    proteinQuality: z.string().min(1),
    carbAndSugarAssessment: z.string().min(1),
    fatProfile: z.string().min(1),
  }),
  pros: z.array(z.string().min(1)).max(8),
  cons: z.array(z.string().min(1)).max(8),
  flaggedIngredients: z.array(
    z.object({
      ingredient: z.string().min(1),
      concern: z.string().min(1),
      severity: z.enum(['low', 'medium', 'high']),
    })
  ),
  dietaryTags: z.array(z.string().min(1)).max(12),
  recommendedFrequency: z.string().min(1),
});

export type AIAnalysis = z.infer<typeof AIAnalysisSchema>;

/**
 * Groq AI ranking output for pre-filtered Open Food Facts alternative candidates.
 */
export const AlternativesRankingSchema = z.object({
  recommendations: z
    .array(
      z.object({
        barcode: z.string().min(1),
        rank: z.number().int().min(1).max(10),
        reason: z.string().min(10).max(400),
        keyImprovements: z.array(z.string().min(1)).min(1).max(5),
      })
    )
    .max(5),
});

export type AlternativesRanking = z.infer<typeof AlternativesRankingSchema>;

/**
 * Groq AI personal nutrition insights for calorie reports.
 */
export const PersonalInsightsSchema = z.object({
  overallAssessment: z.string().min(10).max(600),
  calorieAdherence: z.enum(['under_target', 'on_target', 'over_target']),
  macroBalanceNotes: z.array(z.string().min(1)).min(1).max(6),
  actionableTips: z.array(z.string().min(1)).min(1).max(6),
});

export type PersonalInsights = z.infer<typeof PersonalInsightsSchema>;

// --- API Request Validation Schemas ---

export const RegisterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  dailyCalorieGoal: z.number().int().min(800).max(10000).optional(),
  macroGoals: z
    .object({
      protein: z.number().nonnegative().max(1000),
      carbs: z.number().nonnegative().max(1500),
      fat: z.number().nonnegative().max(500),
    })
    .optional(),
  dietaryPreferences: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
});

export const LoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  dailyCalorieGoal: z.number().int().min(800).max(10000).optional(),
  macroGoals: z
    .object({
      protein: z.number().nonnegative().max(1000),
      carbs: z.number().nonnegative().max(1500),
      fat: z.number().nonnegative().max(500),
    })
    .optional(),
  dietaryPreferences: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
});

export const CreateFoodLogSchema = z.object({
  barcode: z.string().trim().min(4).max(32).optional(),
  productName: z.string().trim().min(1).max(200).optional(),
  brand: z.string().trim().max(120).optional(),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  servings: z.number().positive().max(50).default(1),
  basis: z.enum(['perServing', 'per100g']).default('perServing'),
  gramsConsumed: z.number().positive().max(5000).optional(),
  // Optional manual nutrient overrides when logging a custom food without a barcode
  nutrients: NutrientProfileSchema.partial().optional(),
  loggedAt: z.string().datetime().optional(),
});
