import Groq from 'groq-sdk';
import { z } from 'zod';
import { fetchProductFromIFCT, searchIFCTProducts } from '@/lib/ifct';
import { searchCookedIndianDishes } from '@/lib/indb';
import { fetchProductFromUSDA, searchFoodsFromUSDA } from '@/lib/usda';
import type { NutrientProfile } from '@/lib/schemas';
import type {
  NormalizedRecipeIngredient,
  RecipeNutritionSummary,
} from '@/lib/schemas/recipe';
import type { BasicNormalizedIngredient } from '@/lib/recipes/normalize-ingredients';

function emptyNutrients(): NutrientProfile {
  return {
    calories: 0,
    protein: 0,
    carbs: 0,
    sugar: 0,
    fat: 0,
    saturatedFat: 0,
    fiber: 0,
    sodiumMg: 0,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function scalePer100g(per100g: NutrientProfile, grams: number): NutrientProfile {
  const factor = Math.max(0, grams) / 100;
  return {
    calories: per100g.calories !== null ? round1(per100g.calories * factor) : 0,
    protein: per100g.protein !== null ? round1(per100g.protein * factor) : 0,
    carbs: per100g.carbs !== null ? round1(per100g.carbs * factor) : 0,
    sugar: per100g.sugar !== null ? round1(per100g.sugar * factor) : 0,
    fat: per100g.fat !== null ? round1(per100g.fat * factor) : 0,
    saturatedFat:
      per100g.saturatedFat !== null ? round1(per100g.saturatedFat * factor) : 0,
    fiber: per100g.fiber !== null ? round1(per100g.fiber * factor) : 0,
    sodiumMg: per100g.sodiumMg !== null ? round1(per100g.sodiumMg * factor) : 0,
  };
}

const GroqNutrientEstimateSchema = z.object({
  calories: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  sugar: z.number().nonnegative().default(0),
  fat: z.number().nonnegative(),
  saturatedFat: z.number().nonnegative().default(0),
  fiber: z.number().nonnegative().default(0),
  sodiumMg: z.number().nonnegative().default(0),
});

async function estimateIngredientWithGroq(
  item: BasicNormalizedIngredient
): Promise<NutrientProfile> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || item.grams <= 0) return emptyNutrients();

  try {
    const groq = new Groq({ apiKey });
    const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.1,
      max_completion_tokens: 512,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Estimate nutrition for the given ingredient weight in strict JSON: {"calories":number,"protein":number,"carbs":number,"sugar":number,"fat":number,"saturatedFat":number,"fiber":number,"sodiumMg":number}.',
        },
        {
          role: 'user',
          content: `${item.name} (${item.grams}g)`,
        },
      ],
    });
    const content = completion.choices[0]?.message?.content;
    if (!content) return emptyNutrients();
    return GroqNutrientEstimateSchema.parse(JSON.parse(content));
  } catch {
    return emptyNutrients();
  }
}

async function resolveIngredientNutrition(
  item: BasicNormalizedIngredient
): Promise<NormalizedRecipeIngredient> {
  // 1. IFCT 2017 (Indian raw whole foods)
  const ifctMatches = await searchIFCTProducts(item.name, 1);
  if (ifctMatches.length > 0) {
    const fullIfct = await fetchProductFromIFCT(ifctMatches[0].barcode);
    if (fullIfct && fullIfct.nutrients.per100g.calories !== null) {
      return {
        ...item,
        matchedSource: 'ifct',
        matchedFoodName: fullIfct.name,
        confidence: 'high',
        nutrients: scalePer100g(fullIfct.nutrients.per100g, item.grams),
      };
    }
  }

  // 2. INDB (Cooked Indian dishes)
  const indbMatches = searchCookedIndianDishes(item.name, 1);
  if (indbMatches.length > 0) {
    const dish = indbMatches[0];
    // INDB entries are per serving (~150-200g); approximate per-100g using 150g baseline
    const per100g: NutrientProfile = {
      calories: round1((dish.calories / 150) * 100),
      protein: round1((dish.protein / 150) * 100),
      carbs: round1((dish.carbs / 150) * 100),
      sugar: 0,
      fat: round1((dish.fat / 150) * 100),
      saturatedFat: 0,
      fiber: round1((dish.fiber / 150) * 100),
      sodiumMg: 0,
    };
    return {
      ...item,
      matchedSource: 'indb',
      matchedFoodName: dish.name,
      confidence: 'medium',
      nutrients: scalePer100g(per100g, item.grams),
    };
  }

  // 3. USDA FoodData Central fallback
  try {
    const usdaMatches = await searchFoodsFromUSDA(item.name, 1);
    if (usdaMatches.length > 0) {
      const fullUsda = await fetchProductFromUSDA(usdaMatches[0].barcode);
      if (fullUsda && fullUsda.nutrients.per100g.calories !== null) {
        return {
          ...item,
          matchedSource: 'usda',
          matchedFoodName: fullUsda.name,
          confidence: 'high',
          nutrients: scalePer100g(fullUsda.nutrients.per100g, item.grams),
        };
      }
    }
  } catch {
    // USDA fallback is optional
  }

  // 4. Groq estimation fallback
  const estimated = await estimateIngredientWithGroq(item);
  return {
    ...item,
    matchedSource: 'estimated',
    confidence: 'low',
    nutrients: estimated,
  };
}

export function summarizeRecipeNutrition(
  ingredients: NormalizedRecipeIngredient[],
  servings: number
): RecipeNutritionSummary {
  const safeServings = servings > 0 ? servings : 1;
  const total = emptyNutrients();
  const breakdown = {
    ifctCount: 0,
    indbCount: 0,
    usdaCount: 0,
    estimatedCount: 0,
  };

  for (const ing of ingredients) {
    total.calories = (total.calories ?? 0) + (ing.nutrients.calories ?? 0);
    total.protein = (total.protein ?? 0) + (ing.nutrients.protein ?? 0);
    total.carbs = (total.carbs ?? 0) + (ing.nutrients.carbs ?? 0);
    total.sugar = (total.sugar ?? 0) + (ing.nutrients.sugar ?? 0);
    total.fat = (total.fat ?? 0) + (ing.nutrients.fat ?? 0);
    total.saturatedFat =
      (total.saturatedFat ?? 0) + (ing.nutrients.saturatedFat ?? 0);
    total.fiber = (total.fiber ?? 0) + (ing.nutrients.fiber ?? 0);
    total.sodiumMg = (total.sodiumMg ?? 0) + (ing.nutrients.sodiumMg ?? 0);

    if (ing.matchedSource === 'ifct') breakdown.ifctCount += 1;
    else if (ing.matchedSource === 'indb') breakdown.indbCount += 1;
    else if (ing.matchedSource === 'usda') breakdown.usdaCount += 1;
    else breakdown.estimatedCount += 1;
  }

  const roundedTotal: NutrientProfile = {
    calories: round1(total.calories ?? 0),
    protein: round1(total.protein ?? 0),
    carbs: round1(total.carbs ?? 0),
    sugar: round1(total.sugar ?? 0),
    fat: round1(total.fat ?? 0),
    saturatedFat: round1(total.saturatedFat ?? 0),
    fiber: round1(total.fiber ?? 0),
    sodiumMg: round1(total.sodiumMg ?? 0),
  };

  const perServing: NutrientProfile = {
    calories: round1((roundedTotal.calories ?? 0) / safeServings),
    protein: round1((roundedTotal.protein ?? 0) / safeServings),
    carbs: round1((roundedTotal.carbs ?? 0) / safeServings),
    sugar: round1((roundedTotal.sugar ?? 0) / safeServings),
    fat: round1((roundedTotal.fat ?? 0) / safeServings),
    saturatedFat: round1((roundedTotal.saturatedFat ?? 0) / safeServings),
    fiber: round1((roundedTotal.fiber ?? 0) / safeServings),
    sodiumMg: round1((roundedTotal.sodiumMg ?? 0) / safeServings),
  };

  return {
    total: roundedTotal,
    perServing,
    provenanceBreakdown: breakdown,
  };
}

/**
 * Resolves nutrition for all normalized ingredients via IFCT 2017 -> INDB -> USDA -> Groq
 * and aggregates total + per-serving nutrition.
 */
export async function calculateRecipeNutrition(
  normalizedIngredients: BasicNormalizedIngredient[],
  servings: number
): Promise<{
  ingredients: NormalizedRecipeIngredient[];
  nutrition: RecipeNutritionSummary;
}> {
  const resolved = await Promise.all(
    normalizedIngredients.map((item) => resolveIngredientNutrition(item))
  );
  return {
    ingredients: resolved,
    nutrition: summarizeRecipeNutrition(resolved, servings),
  };
}
