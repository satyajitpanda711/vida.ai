import Groq from 'groq-sdk';
import {
  AIAnalysisSchema,
  AlternativesRankingSchema,
  IngredientInsightSchema,
  MealEstimateSchema,
  MealPlanSchema,
  NutritionLabelParseSchema,
  PersonalInsightsSchema,
  type AIAnalysis,
  type AlternativesRanking,
  type IngredientInsight,
  type MealEstimate,
  type MealPlan,
  type NutrientProfile,
  type NutritionLabelParse,
  type PersonalInsights,
} from '@/lib/schemas';
import type { AlternativeCandidate } from '@/lib/openfoodfacts';

function getGroqClient(): Groq {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY environment variable is not defined.');
  }
  return new Groq({ apiKey });
}

function getGroqModel(): string {
  return process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
}

async function runStructuredJsonPrompt<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: { parse: (data: unknown) => T }
): Promise<T> {
  const groq = getGroqClient();

  const completion = await groq.chat.completions.create({
    model: getGroqModel(),
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const rawContent = completion.choices[0]?.message?.content;
  if (!rawContent) {
    throw new Error('Groq API returned an empty response.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new Error('Groq API returned invalid JSON.');
  }

  // Validate against Zod schema before returning or saving
  return schema.parse(parsedJson);
}

/**
 * Generates a Zod-validated structured nutrition analysis for a packaged food product.
 */
export async function analyzeProductWithGroq(product: {
  barcode: string;
  name: string;
  brand: string;
  categories: string[];
  ingredientsText: string;
  nutriScore: string | null;
  novaGroup: number | null;
  servingSize: string | null;
  nutrients: {
    per100g: NutrientProfile;
    perServing: NutrientProfile;
  };
}): Promise<AIAnalysis> {
  const systemPrompt = `You are VIDA AI, an expert clinical nutritionist and food scientist.
Analyze the provided packaged food product and return ONLY a valid JSON object matching this exact structure:
{
  "healthScore": integer 1-100,
  "verdict": one of "excellent" | "good" | "moderate" | "limit" | "avoid",
  "summary": string (10-600 chars, clear plain-English overview),
  "macroQuality": {
    "proteinQuality": string,
    "carbAndSugarAssessment": string,
    "fatProfile": string
  },
  "pros": string[] (up to 8 concise strengths),
  "cons": string[] (up to 8 concise concerns),
  "flaggedIngredients": [
    { "ingredient": string, "concern": string, "severity": "low" | "medium" | "high" }
  ],
  "ingredientBreakdown": [
    {
      "name": string (key ingredient from the list),
      "role": string (e.g. "Sweetener", "Emulsifier", "Base Grain", "Preservative", "Healthy Fat"),
      "explanation": string (plain-English explanation of what it is and what it does in the body),
      "impact": "positive" | "neutral" | "caution"
    }
  ] (up to 10 key ingredients),
  "processingLevel": string (clear explanation of NOVA/processing level and nutritional impact),
  "whoShouldLimit": string (who should be mindful or limit this product, e.g. blood sugar/sodium sensitivity),
  "dietaryTags": string[] (e.g. "high-sugar", "ultra-processed", "high-fiber", "gluten-free-likely"),
  "recommendedFrequency": string (e.g. "Daily staple", "Occasional treat", "Limit to once a week")
}
Be evidence-based, objective, and never invent ingredients or nutrients not present in the input.`;

  const userPrompt = JSON.stringify({
    name: product.name,
    brand: product.brand,
    categories: product.categories.slice(0, 5),
    nutriScore: product.nutriScore,
    novaGroup: product.novaGroup,
    servingSize: product.servingSize,
    nutrientsPer100g: product.nutrients.per100g,
    nutrientsPerServing: product.nutrients.perServing,
    ingredientsText: product.ingredientsText || 'Not listed',
  });

  return runStructuredJsonPrompt(systemPrompt, userPrompt, AIAnalysisSchema);
}

/**
 * Ranks pre-filtered real product candidates from Open Food Facts using Groq AI,
 * ensuring only real candidate barcodes are returned.
 */
export async function rankAlternativesWithGroq(
  sourceProduct: {
    barcode: string;
    name: string;
    brand: string;
    nutriScore: string | null;
    novaGroup: number | null;
    per100g: NutrientProfile;
  },
  candidates: AlternativeCandidate[]
): Promise<AlternativesRanking> {
  if (candidates.length === 0) {
    return { recommendations: [] };
  }

  const systemPrompt = `You are VIDA AI. Compare the source product against the pre-filtered real alternative candidates from Open Food Facts.
Select up to 5 of the genuinely healthiest alternatives and rank them 1..5.
Return ONLY a valid JSON object matching:
{
  "recommendations": [
    {
      "barcode": string (MUST be an exact barcode from the provided candidates),
      "rank": integer 1-5,
      "reason": string (10-400 chars explaining why this is a healthier swap),
      "keyImprovements": string[] (1-5 short bullet points, e.g. "60% less sugar per 100g")
    }
  ]
}`;

  const userPrompt = JSON.stringify({
    sourceProduct,
    candidates: candidates.map((c) => ({
      barcode: c.barcode,
      name: c.name,
      brand: c.brand,
      nutriScore: c.nutriScore,
      novaGroup: c.novaGroup,
      per100g: c.per100g,
    })),
  });

  const result = await runStructuredJsonPrompt(
    systemPrompt,
    userPrompt,
    AlternativesRankingSchema
  );

  // Filter out any hallucinated barcodes not in our pre-filtered candidates
  const validBarcodes = new Set(candidates.map((c) => c.barcode));
  return {
    recommendations: result.recommendations.filter((r) => validBarcodes.has(r.barcode)),
  };
}

/**
 * Generates personalized calorie & macro insights for a user's calorie report.
 */
export async function generateCalorieInsightsWithGroq(reportContext: {
  daysAnalyzed: number;
  dailyCalorieGoal: number;
  macroGoals: { protein: number; carbs: number; fat: number };
  averageDailyCalories: number;
  averageDailyMacros: {
    protein: number;
    carbs: number;
    fat: number;
    sugar: number;
    fiber: number;
  };
  dietaryPreferences: string[];
}): Promise<PersonalInsights> {
  const systemPrompt = `You are VIDA AI, a personalized nutrition coach.
Analyze the user's calorie and macronutrient report against their goals.
Return ONLY a valid JSON object matching:
{
  "overallAssessment": string (10-600 chars),
  "calorieAdherence": "under_target" | "on_target" | "over_target",
  "macroBalanceNotes": string[] (1-6 concise observations),
  "actionableTips": string[] (1-6 practical, specific recommendations)
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(reportContext),
    PersonalInsightsSchema
  );
}

/**
 * Generates a detailed plain-English AI explanation for a single food ingredient.
 */
export async function explainIngredientWithGroq(input: {
  ingredient: string;
  productName?: string;
  ingredientsText?: string;
}): Promise<IngredientInsight> {
  const systemPrompt = `You are VIDA AI, a food scientist and clinical nutritionist.
Explain the requested food ingredient in clear, objective, plain English.
Return ONLY a valid JSON object matching:
{
  "ingredient": string,
  "category": string (e.g. "Sweetener", "Emulsifier", "Preservative", "Whole Grain", "Vegetable Oil", "Flavoring"),
  "healthImpact": "positive" | "neutral" | "caution" | "limit",
  "whatItIs": string (10-500 chars),
  "whatItDoesInFood": string (10-400 chars),
  "bodyEffects": string (10-500 chars: digestion, blood sugar, cardiovascular or metabolic effects),
  "whoShouldAvoid": string (up to 300 chars: allergies, intolerances, or health conditions),
  "dailyGuidance": string (10-350 chars: practical takeaway)
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    IngredientInsightSchema
  );
}

/**
 * Estimates calories and macronutrients for natural-language home-cooked or gym meals.
 */
export async function estimateMealWithGroq(input: {
  description: string;
  mealType?: string;
}): Promise<MealEstimate> {
  const systemPrompt = `You are VIDA AI, an expert clinical nutritionist specializing in Indian home-cooked foods, regional dishes, and gym/fitness nutrition.
Estimate the calories and macronutrients for the user's described meal and portion.
Return ONLY a valid JSON object matching:
{
  "mealTitle": string (clean concise title, e.g. "Paneer Bhurji & 2 Rotis"),
  "portionLabel": string (e.g. "1 bowl + 2 rotis", "200 ml", "150 g"),
  "confidence": "high" | "medium" | "low",
  "assumptions": string (5-400 chars explaining portion & cooking oil/milk assumptions),
  "nutrients": {
    "calories": number (>= 0),
    "protein": number (grams >= 0),
    "carbs": number (grams >= 0),
    "sugar": number (grams >= 0),
    "fat": number (grams >= 0),
    "fiber": number (grams >= 0),
    "sodiumMg": number (mg >= 0)
  }
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    MealEstimateSchema
  );
}

/**
 * Parses raw OCR or pasted nutrition facts label text into structured macros.
 */
export async function parseNutritionLabelWithGroq(input: {
  rawText: string;
  productNameHint?: string;
}): Promise<NutritionLabelParse> {
  const systemPrompt = `You are VIDA AI. Extract nutrition facts from the provided raw OCR or pasted label text.
Return ONLY a valid JSON object matching:
{
  "productName": string (use hint if provided, else infer from text or "Packaged Food"),
  "servingSize": string (e.g. "30 g", "100 g", "1 pack"),
  "nutrients": {
    "calories": number | null (kcal),
    "protein": number | null (g),
    "carbs": number | null (g),
    "sugar": number | null (g),
    "fat": number | null (g),
    "fiber": number | null (g),
    "sodiumMg": number | null (mg; convert salt g * 400 if only salt is listed)
  }
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    NutritionLabelParseSchema
  );
}

/**
 * Generates a 1-day, 3-day, or 7-day personalized meal plan and grocery list.
 * Understands user diet prompts in ANY language and always responds in clear English.
 */
export async function generateMealPlanWithGroq(input: {
  days: number;
  dietRequest: string;
  dailyCalorieGoal: number;
  macroGoals: { protein: number; carbs: number; fat: number };
  dietaryPreferences: string[];
}): Promise<MealPlan> {
  const systemPrompt = `You are VIDA AI, an expert clinical and sports nutritionist.
The user may write their "dietRequest" in ANY language (English, Hindi, Hinglish, Marathi, Tamil, Spanish, etc.).
Understand their request fully regardless of input language, and ALWAYS write your entire JSON response in clear, natural ENGLISH.

Generate a ${input.days}-day practical meal plan tailored to their daily calorie/macro goals, dietary preferences, and custom request, plus an organized grocery shopping list.
Return ONLY a valid JSON object matching:
{
  "planTitle": string,
  "dailyTargetSummary": string (e.g. "~2,000 kcal · 130g Protein per day"),
  "days": [
    {
      "dayNumber": integer 1..${input.days},
      "dayLabel": string (e.g. "Day 1"),
      "totalCalories": number,
      "totalProtein": number,
      "meals": {
        "breakfast": { "name": string, "portion": string, "calories": number, "protein": number, "carbs": number, "fat": number },
        "lunch": { "name": string, "portion": string, "calories": number, "protein": number, "carbs": number, "fat": number },
        "snack": { "name": string, "portion": string, "calories": number, "protein": number, "carbs": number, "fat": number },
        "dinner": { "name": string, "portion": string, "calories": number, "protein": number, "carbs": number, "fat": number }
      }
    }
  ],
  "groceryList": [
    { "category": string (e.g. "Proteins & Dairy", "Grains & Pulses", "Vegetables & Fruits", "Pantry & Spices"), "items": string[] }
  ]
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    MealPlanSchema
  );
}
