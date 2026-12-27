import Groq from 'groq-sdk';
import {
  AIAnalysisSchema,
  AlternativesRankingSchema,
  AssistantReplySchema,
  FoodAnalysisSchema,
  IngredientInsightSchema,
  MealEstimateSchema,
  MealPlanSchema,
  MessMenuExtractSchema,
  NutritionLabelParseSchema,
  PersonalInsightsSchema,
  type AIAnalysis,
  type AlternativesRanking,
  type AssistantReply,
  type FoodAnalysis,
  type IngredientInsight,
  type MealEstimate,
  type MealPlan,
  type MessMenuExtract,
  type NutrientProfile,
  type NutritionLabelParse,
  type PersonalInsights,
} from '@/lib/schemas';
import { computeDeterministicHealthScore } from '@/lib/scoring';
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

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function runStructuredJsonPrompt<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: { parse: (data: unknown) => T },
  maxCompletionTokens = 8192
): Promise<T> {
  const groq = getGroqClient();
  const model = getGroqModel();

  const callGroq = async (useStrictJsonFormat: boolean, extraHint?: string) => {
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.2,
      max_completion_tokens: maxCompletionTokens,
      ...(useStrictJsonFormat ? { response_format: { type: 'json_object' as const } } : {}),
      messages: [
        {
          role: 'system',
          content: extraHint ? `${systemPrompt}\n\n${extraHint}` : systemPrompt,
        },
        { role: 'user', content: userPrompt },
      ],
    });
    return completion.choices[0]?.message?.content;
  };

  let rawContent: string | null | undefined;
  try {
    rawContent = await callGroq(true);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.includes('json_validate_failed') && !msg.includes('400')) {
      throw err;
    }
    rawContent = await callGroq(
      false,
      'CRITICAL: Output ONLY a raw valid JSON object with no markdown fences or extra commentary.'
    );
  }

  if (!rawContent) {
    throw new Error('Groq API returned an empty response.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(extractJsonText(rawContent));
  } catch {
    // Retry once without strict json_object and request compact JSON in case of truncation/formatting glitch
    const retryContent = await callGroq(
      false,
      'CRITICAL: Output ONLY compact, valid JSON matching the schema. Keep strings concise so the JSON is not truncated.'
    );
    if (!retryContent) {
      throw new Error('Groq API returned an empty response.');
    }
    try {
      parsedJson = JSON.parse(extractJsonText(retryContent));
    } catch {
      throw new Error('Groq API returned invalid JSON. Please try fewer days or retry.');
    }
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

  const deterministic = computeDeterministicHealthScore({
    nutriScore: product.nutriScore,
    novaGroup: product.novaGroup,
    per100g: product.nutrients.per100g,
  });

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
    deterministicHealthScore: deterministic.score,
    deterministicVerdict: deterministic.verdict,
    scoreBreakdown: deterministic.breakdown,
  });

  const aiResult = await runStructuredJsonPrompt(
    systemPrompt,
    userPrompt,
    AIAnalysisSchema
  );

  // Enforce deterministic score & verdict so scoring is 100% auditable
  return {
    ...aiResult,
    healthScore: deterministic.score,
    verdict: deterministic.verdict,
    scoreBreakdown: deterministic.breakdown,
  };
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
  ragContext?: string;
}): Promise<IngredientInsight> {
  const systemPrompt = `You are VIDA AI, a food scientist and clinical nutritionist.
Explain the requested food ingredient in clear, objective, plain English.
If retrieved scientific context is provided in \`ragContext\`, ground your explanation in it.
Never invent citations, study names, or unsupported medical claims. Never infer allergen safety from incomplete ingredient lists.
If \`ragContext\` is empty or does not directly cover this ingredient, state clearly in \`scientificEvidence\` that no specific guideline excerpt was retrieved and set \`evidenceConfidence\` to "limited".
Return ONLY a valid JSON object matching:
{
  "ingredient": string,
  "category": string (e.g. "Sweetener", "Emulsifier", "Preservative", "Whole Grain", "Vegetable Oil", "Flavoring"),
  "healthImpact": "positive" | "neutral" | "caution" | "limit",
  "whatItIs": string (10-500 chars),
  "whatItDoesInFood": string (10-400 chars),
  "bodyEffects": string (10-500 chars: digestion, blood sugar, cardiovascular or metabolic effects),
  "whoShouldAvoid": string (up to 300 chars: allergies, intolerances, or health conditions),
  "dailyGuidance": string (10-350 chars: practical takeaway),
  "scientificEvidence": string (up to 600 chars summarizing retrieved guideline evidence or noting limited direct evidence),
  "benefitsAndLimitations": string (up to 500 chars balancing benefits vs limitations),
  "evidenceConfidence": "high" | "moderate" | "limited"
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
 * Reusable AI Food & Ingredient Analyzer for both first-time onboarding and returning users.
 */
export async function analyzeFoodWithGroq(input: {
  description: string;
  goal?: 'lose' | 'gain' | 'eat_healthier' | 'maintain';
  ocrText?: string;
  ragContext?: string;
  cookedReferences?: Array<{
    name: string;
    servingLabel: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  }>;
}): Promise<FoodAnalysis> {
  const systemPrompt = `You are VIDA AI, a practical, supportive nutritionist specializing in Indian everyday meals, packaged foods, and fitness nutrition.
Analyze the user's food or meal description (and optional OCR label text).
If \`ragContext\` is provided, use that scientific knowledge to ground your ingredient explanations and practical improvements.
Never invent citations or unsupported medical claims, and never infer allergen safety from incomplete ingredient data.
Provide concrete, data-backed estimates and explain key ingredients in plain, manageable language — focus on what each ingredient actually is and how it affects energy, satiety, blood sugar, or digestion, rather than generic filler.
Keep tone supportive and non-judgmental. Never shame the user.
Return ONLY a valid JSON object matching:
{
  "mealTitle": string (concise meal/product title),
  "portionLabel": string (e.g. "2 rotis + 1 bowl dal", "1 pack (50g)"),
  "confidence": "high" | "medium" | "low",
  "assumptions": string (5-400 chars explaining portion, oil/ghee, or label assumptions),
  "identifiedItems": [
    {
      "name": string,
      "servingSize": string,
      "calories": number (>= 0),
      "protein": number (g >= 0),
      "carbs": number (g >= 0),
      "fat": number (g >= 0)
    }
  ] (1-10 items),
  "nutrients": {
    "calories": number (>= 0),
    "protein": number (g >= 0),
    "carbs": number (g >= 0),
    "sugar": number (g >= 0),
    "fat": number (g >= 0),
    "fiber": number (g >= 0),
    "sodiumMg": number (mg >= 0)
  },
  "ingredients": [
    {
      "name": string (key ingredient or component, e.g. "Toor Dal", "Refined Wheat Flour", "Palm Oil", "Ghee"),
      "role": string (short role, e.g. "Plant protein & fiber", "Fast-digesting carb", "Cooking fat"),
      "whatItDoes": string (1-2 clear sentences on what it actually does in the body),
      "impact": "positive" | "neutral" | "caution"
    }
  ] (1-8 key ingredients),
  "improvements": [
    string (1-4 practical, supportive swaps or additions tailored to user goal if provided)
  ]
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    FoodAnalysisSchema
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
  selectedMeals?: Array<'breakfast' | 'lunch' | 'snack' | 'dinner'>;
  livingSetup?: 'hostel_mess' | 'hostel_self' | 'home_kitchen';
  messMenuDays?: MessMenuExtract['days'];
}): Promise<MealPlan> {
  const mealsToPlan = input.selectedMeals?.length
    ? input.selectedMeals.join(', ')
    : 'breakfast, lunch, snack, dinner';

  const messInstructions =
    input.livingSetup === 'hostel_mess' && input.messMenuDays?.length
      ? `The user lives in a HOSTEL MESS. Prioritize foods from their provided "messMenuDays" for each day. Where the mess meal is low in protein, add budget-friendly hostel add-ons (e.g., boiled eggs, curd/dahi, roasted chana, paneer, or whey) and note them clearly in portion/name.`
      : `Living setup: ${input.livingSetup ?? 'home_kitchen'}.`;

  const systemPrompt = `You are VIDA AI, an expert clinical and sports nutritionist.
The user may write their "dietRequest" in ANY language (English, Hindi, Hinglish, Marathi, Tamil, Spanish, etc.).
Understand their request fully regardless of input language, and ALWAYS write your entire JSON response in clear, natural ENGLISH.

${messInstructions}
Focus on planning these meals: ${mealsToPlan}. (For any unselected meal slot, still include a lightweight "Not planned (0 kcal)" placeholder with 0 calories/macros.)
Be realistic about how close the plan gets to their targets (${input.dailyCalorieGoal} kcal, ${input.macroGoals.protein}g P, ${input.macroGoals.carbs}g C, ${input.macroGoals.fat}g F) and state it in dailyTargetSummary.

Return ONLY a valid JSON object matching:
{
  "planTitle": string,
  "dailyTargetSummary": string,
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
    { "category": string, "items": string[] }
  ]
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    MealPlanSchema
  );
}

/**
 * Extracts raw mess menu text (PDF, Excel, CSV, or OCR) into a structured Monday-Sunday schedule.
 */
export async function parseMessMenuWithGroq(rawText: string): Promise<MessMenuExtract> {
  const systemPrompt = `You are VIDA AI. Extract the provided weekly hostel/PG mess menu text into a structured Monday-to-Sunday schedule.
Return ONLY a valid JSON object matching:
{
  "days": [
    {
      "day": "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday",
      "breakfast": string[],
      "lunch": string[],
      "snacks": string[],
      "dinner": string[]
    }
  ]
}
Include all 7 days if present (or as many days as found). Keep dish names concise and clean.`;

  return runStructuredJsonPrompt(
    systemPrompt,
    rawText.slice(0, 12000),
    MessMenuExtractSchema
  );
}

/**
 * Context-aware Nutrition Companion grounded in live food logs, remaining macros,
 * Nutrition Memory (staples & 7-day habits), and IFCT 2017 candidates.
 */
export async function askNutritionCompanionWithGroq(input: {
  question: string;
  remainingBudget: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  dietaryPreferences: string[];
  nutritionMemory: {
    topStaples: Array<{ name: string; portionLabel: string; calories: number | null; protein: number | null }>;
    frequentFoods7d: string[];
    skippedMealsHint: string;
  };
  ifctCandidates: Array<{ name: string; caloriesPer100g: number | null }>;
  knowledgeContext?: string;
}): Promise<AssistantReply> {
  const systemPrompt = `You are VIDA AI, a personalized nutrition companion.
You have the user's ACTUAL remaining calorie & macro budget for today, their Nutrition Memory (saved staples & 7-day habits), dietary preferences, and grounded IFCT food candidates.
- If the user's message is about food, meals, ingredients, nutrition, fitness, or what to eat: answer directly using their budget, memory, and retrieved knowledge, and provide up to 4 practical meal recommendations when helpful.
- If the user's message is off-topic (e.g. a person's name, non-food trivia, or unrelated topic) or just a greeting: politely clarify that you are Vida.ai's Nutrition Companion focused on food, ingredients, and nutrition, invite them to ask a nutrition or meal question, and return an empty "recommendations": [] array. Do NOT force meal recommendations for off-topic messages.
Return ONLY a valid JSON object matching:
{
  "answer": string (10-1200 chars, friendly & actionable coaching reply referencing their exact remaining budget),
  "recommendations": [
    {
      "name": string,
      "portion": string,
      "mealType": "breakfast" | "lunch" | "dinner" | "snack",
      "calories": number,
      "protein": number,
      "carbs": number,
      "fat": number,
      "whyItFits": string
    }
  ] (up to 4 concrete meal options)
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    AssistantReplySchema
  );
}

const SingleMealSchema = MealPlanSchema.shape.days.element.shape.meals.shape.breakfast;

/**
 * Regenerates or substitutes a single meal slot without rewriting the entire plan.
 */
export async function regenerateSingleMealWithGroq(input: {
  mealType: 'breakfast' | 'lunch' | 'snack' | 'dinner';
  currentMealName: string;
  targetCalories: number;
  targetProtein: number;
  dietaryPreferences: string[];
  livingSetup: string;
  reason?: string;
}) {
  const systemPrompt = `You are VIDA AI. Generate ONE replacement meal for the requested meal slot that fits the calorie/protein targets, dietary preferences, and living setup.
Return ONLY a valid JSON object matching:
{
  "name": string,
  "portion": string,
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number
}`;

  return runStructuredJsonPrompt(
    systemPrompt,
    JSON.stringify(input),
    SingleMealSchema
  );
}
