import Groq from 'groq-sdk';
import {
  AIAnalysisSchema,
  AlternativesRankingSchema,
  PersonalInsightsSchema,
  type AIAnalysis,
  type AlternativesRanking,
  type NutrientProfile,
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
