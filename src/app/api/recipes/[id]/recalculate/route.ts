import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';
import { normalizeIngredients } from '@/lib/recipes/normalize-ingredients';
import {
  calculateRecipeNutrition,
  summarizeRecipeNutrition,
} from '@/lib/recipes/calculate-nutrition';
import { Recipe } from '@/models/Recipe';

type RouteContext = { params: Promise<{ id: string }> };

const RecalculateRequestSchema = z
  .object({
    servings: z.number().positive().max(100).optional(),
    rawIngredients: z.array(z.string().min(1)).min(1).optional(),
    recomputeFromSources: z.boolean().optional(),
  })
  .optional();

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return jsonError('Invalid recipe ID', 400);
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = RecalculateRequestSchema.parse(rawBody);

    await connectDB();
    const recipe = await Recipe.findOne({ _id: id, userId: user._id });
    if (!recipe) {
      return jsonError('Recipe not found', 404);
    }

    const nextServings = parsed?.servings ?? recipe.servings;
    recipe.servings = nextServings;

    if (parsed?.rawIngredients) {
      const normalized = await normalizeIngredients(parsed.rawIngredients);
      const { ingredients, nutrition } = await calculateRecipeNutrition(
        normalized,
        nextServings
      );
      recipe.ingredients = ingredients;
      recipe.nutrition = nutrition;
    } else if (parsed?.recomputeFromSources) {
      const normalized = recipe.ingredients.map((ing) => ({
        rawText: ing.rawText,
        name: ing.name,
        quantity: ing.quantity,
        unit: ing.unit,
        grams: ing.grams,
        preparation: ing.preparation,
      }));
      const { ingredients, nutrition } = await calculateRecipeNutrition(
        normalized,
        nextServings
      );
      recipe.ingredients = ingredients;
      recipe.nutrition = nutrition;
    } else {
      recipe.nutrition = summarizeRecipeNutrition(
        recipe.ingredients,
        nextServings
      );
    }

    await recipe.save();
    return jsonOk({ recipe });
  } catch (error) {
    return handleApiError(error);
  }
}
