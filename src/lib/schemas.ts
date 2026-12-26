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
  ingredientBreakdown: z
    .array(
      z.object({
        name: z.string().min(1),
        role: z.string().min(1),
        explanation: z.string().min(1),
        impact: z.enum(['positive', 'neutral', 'caution']),
      })
    )
    .max(12)
    .optional(),
  processingLevel: z.string().min(1).optional(),
  whoShouldLimit: z.string().min(1).optional(),
  scoreBreakdown: z
    .array(
      z.object({
        factor: z.string().min(1),
        points: z.number(),
        detail: z.string().min(1),
      })
    )
    .optional(),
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

/**
 * Detailed AI explanation for a single clicked ingredient.
 */
export const IngredientInsightSchema = z.object({
  ingredient: z.string().min(1),
  category: z.string().min(1),
  healthImpact: z.enum(['positive', 'neutral', 'caution', 'limit']),
  whatItIs: z.string().min(10).max(500),
  whatItDoesInFood: z.string().min(10).max(400),
  bodyEffects: z.string().min(10).max(500),
  whoShouldAvoid: z.string().min(1).max(300),
  dailyGuidance: z.string().min(10).max(350),
  scientificEvidence: z.string().max(600).optional(),
  benefitsAndLimitations: z.string().max(500).optional(),
  evidenceConfidence: z.enum(['high', 'moderate', 'limited']).optional(),
  supportingSources: z
    .array(
      z.object({
        title: z.string(),
        sourceName: z.string(),
        evidenceTier: z.string(),
        sourceUrl: z.string().optional(),
      })
    )
    .optional(),
});

export type IngredientInsight = z.infer<typeof IngredientInsightSchema>;

/**
 * AI Meal & Portion Estimator output validated with Zod.
 */
export const MealEstimateSchema = z.object({
  mealTitle: z.string().min(1).max(160),
  portionLabel: z.string().min(1).max(100),
  confidence: z.enum(['high', 'medium', 'low']),
  assumptions: z.string().min(5).max(400),
  nutrients: z.object({
    calories: z.number().nonnegative(),
    protein: z.number().nonnegative(),
    carbs: z.number().nonnegative(),
    sugar: z.number().nonnegative(),
    fat: z.number().nonnegative(),
    fiber: z.number().nonnegative(),
    sodiumMg: z.number().nonnegative(),
  }),
});

export type MealEstimate = z.infer<typeof MealEstimateSchema>;

/**
 * Reusable AI Food & Ingredient Analysis output (used in onboarding & /scan).
 */
export const FoodAnalysisSchema = z.object({
  mealTitle: z.string().min(1).max(160),
  portionLabel: z.string().min(1).max(100),
  confidence: z.enum(['high', 'medium', 'low']),
  assumptions: z.string().min(5).max(400),
  identifiedItems: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        servingSize: z.string().min(1).max(60),
        calories: z.number().nonnegative(),
        protein: z.number().nonnegative(),
        carbs: z.number().nonnegative(),
        fat: z.number().nonnegative(),
      })
    )
    .min(1)
    .max(10),
  nutrients: z.object({
    calories: z.number().nonnegative(),
    protein: z.number().nonnegative(),
    carbs: z.number().nonnegative(),
    sugar: z.number().nonnegative(),
    fat: z.number().nonnegative(),
    fiber: z.number().nonnegative(),
    sodiumMg: z.number().nonnegative(),
  }),
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        role: z.string().min(1).max(80),
        whatItDoes: z.string().min(5).max(260),
        impact: z.enum(['positive', 'neutral', 'caution']),
      })
    )
    .min(1)
    .max(8),
  improvements: z.array(z.string().min(5).max(220)).min(1).max(4),
});

export type FoodAnalysis = z.infer<typeof FoodAnalysisSchema>;

export const CreateSavedFoodSchema = z.object({
  name: z.string().trim().min(1).max(160),
  brand: z.string().trim().max(120).optional(),
  portionLabel: z.string().trim().min(1).max(80).default('1 serving'),
  defaultMealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('snack'),
  source: z.enum(['manual', 'ai_estimated', 'product']).default('manual'),
  nutrients: NutrientProfileSchema,
});

export const CreateWeightLogSchema = z.object({
  weightKg: z.number().min(20).max(350),
  note: z.string().trim().max(200).optional(),
  loggedAt: z.string().datetime().optional(),
});

export const CreateWaterLogSchema = z.object({
  amountMl: z.number().int().min(10).max(5000),
  loggedAt: z.string().datetime().optional(),
});

export const CreateMealComboSchema = z.object({
  name: z.string().trim().min(1).max(140),
  defaultMealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('breakfast'),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        portionLabel: z.string().trim().min(1).max(80).default('1 serving'),
        nutrients: NutrientProfileSchema,
      })
    )
    .min(1)
    .max(12),
});

export const NutritionLabelParseSchema = z.object({
  productName: z.string().min(1).max(160),
  servingSize: z.string().min(1).max(80),
  nutrients: z.object({
    calories: z.number().nonnegative().nullable(),
    protein: z.number().nonnegative().nullable(),
    carbs: z.number().nonnegative().nullable(),
    sugar: z.number().nonnegative().nullable(),
    fat: z.number().nonnegative().nullable(),
    fiber: z.number().nonnegative().nullable(),
    sodiumMg: z.number().nonnegative().nullable(),
  }),
});

export type NutritionLabelParse = z.infer<typeof NutritionLabelParseSchema>;

/**
 * AI Meal Planner & Grocery List output validated with Zod.
 */
export const MealPlanSchema = z.object({
  planTitle: z.string().min(1).max(160),
  dailyTargetSummary: z.string().min(5).max(300),
  days: z
    .array(
      z.object({
        dayNumber: z.number().int().min(1).max(7),
        dayLabel: z.string().min(1).max(60),
        totalCalories: z.number().nonnegative(),
        totalProtein: z.number().nonnegative(),
        meals: z.object({
          breakfast: z.object({
            name: z.string().min(1),
            portion: z.string().min(1),
            calories: z.number().nonnegative(),
            protein: z.number().nonnegative(),
            carbs: z.number().nonnegative(),
            fat: z.number().nonnegative(),
          }),
          lunch: z.object({
            name: z.string().min(1),
            portion: z.string().min(1),
            calories: z.number().nonnegative(),
            protein: z.number().nonnegative(),
            carbs: z.number().nonnegative(),
            fat: z.number().nonnegative(),
          }),
          snack: z.object({
            name: z.string().min(1),
            portion: z.string().min(1),
            calories: z.number().nonnegative(),
            protein: z.number().nonnegative(),
            carbs: z.number().nonnegative(),
            fat: z.number().nonnegative(),
          }),
          dinner: z.object({
            name: z.string().min(1),
            portion: z.string().min(1),
            calories: z.number().nonnegative(),
            protein: z.number().nonnegative(),
            carbs: z.number().nonnegative(),
            fat: z.number().nonnegative(),
          }),
        }),
      })
    )
    .min(1)
    .max(7),
  groceryList: z
    .array(
      z.object({
        category: z.string().min(1),
        items: z.array(z.string().min(1)).min(1),
      })
    )
    .min(1)
    .max(10),
});

export type MealPlan = z.infer<typeof MealPlanSchema>;

/**
 * Context-Aware Nutrition Companion response validated with Zod.
 */
export const AssistantReplySchema = z.object({
  answer: z.string().min(10).max(1200),
  recommendations: z
    .array(
      z.object({
        name: z.string().min(1).max(140),
        portion: z.string().min(1).max(80),
        mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
        calories: z.number().nonnegative(),
        protein: z.number().nonnegative(),
        carbs: z.number().nonnegative(),
        fat: z.number().nonnegative(),
        whyItFits: z.string().min(5).max(300),
      })
    )
    .max(4),
});

export type AssistantReply = z.infer<typeof AssistantReplySchema>;

export const MessMenuExtractSchema = z.object({
  days: z
    .array(
      z.object({
        day: z.enum([
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ]),
        breakfast: z.array(z.string().min(1)).default([]),
        lunch: z.array(z.string().min(1)).default([]),
        snacks: z.array(z.string().min(1)).default([]),
        dinner: z.array(z.string().min(1)).default([]),
      })
    )
    .min(1)
    .max(7),
});

export type MessMenuExtract = z.infer<typeof MessMenuExtractSchema>;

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
  dailyWaterGoalMl: z.number().int().min(500).max(10000).optional(),
  livingSetup: z.enum(['hostel_mess', 'hostel_self', 'home_kitchen']).optional(),
  biometrics: z
    .object({
      age: z.number().int().min(12).max(110).optional(),
      gender: z.enum(['male', 'female']).optional(),
      heightCm: z.number().min(100).max(250).optional(),
      weightKg: z.number().min(25).max(300).optional(),
      activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active']).optional(),
      fitnessGoal: z.enum(['lose', 'maintain', 'gain']).optional(),
    })
    .optional(),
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
  dailyWaterGoalMl: z.number().int().min(500).max(10000).optional(),
  livingSetup: z.enum(['hostel_mess', 'hostel_self', 'home_kitchen']).optional(),
  biometrics: z
    .object({
      age: z.number().int().min(12).max(110).optional(),
      gender: z.enum(['male', 'female']).optional(),
      heightCm: z.number().min(100).max(250).optional(),
      weightKg: z.number().min(25).max(300).optional(),
      activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active']).optional(),
      fitnessGoal: z.enum(['lose', 'maintain', 'gain']).optional(),
    })
    .optional(),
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
  dataSource: z
    .enum(['measured_label', 'database_derived', 'ai_estimated', 'manual'])
    .optional(),
  confidence: z.enum(['high', 'medium', 'low']).nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  loggedAt: z.string().datetime().optional(),
});

export const SubmitManualProductSchema = z.object({
  name: z.string().trim().min(2).max(200),
  brand: z.string().trim().max(120).optional(),
  servingSize: z.string().trim().max(80).optional(),
  ingredientsText: z.string().trim().max(4000).optional(),
  nutrients: NutrientProfileSchema.partial(),
});
