import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { requireAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';
import { RecipeUpdateSchema } from '@/lib/schemas/recipe';
import { summarizeRecipeNutrition } from '@/lib/recipes/calculate-nutrition';
import { Recipe } from '@/models/Recipe';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return jsonError('Invalid recipe ID', 400);
    }

    await connectDB();
    const recipe = await Recipe.findOne({ _id: id, userId: user._id }).lean();
    if (!recipe) {
      return jsonError('Recipe not found', 404);
    }

    return jsonOk({ recipe });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return jsonError('Invalid recipe ID', 400);
    }

    const body = await req.json();
    const parsed = RecipeUpdateSchema.parse(body);

    await connectDB();
    const recipe = await Recipe.findOne({ _id: id, userId: user._id });
    if (!recipe) {
      return jsonError('Recipe not found', 404);
    }

    if (parsed.title !== undefined) recipe.title = parsed.title;
    if (parsed.description !== undefined) recipe.description = parsed.description;
    if (parsed.servings !== undefined) recipe.servings = parsed.servings;
    if (parsed.prepTimeMinutes !== undefined) {
      recipe.prepTimeMinutes = parsed.prepTimeMinutes;
    }
    if (parsed.cookTimeMinutes !== undefined) {
      recipe.cookTimeMinutes = parsed.cookTimeMinutes;
    }
    if (parsed.cuisine !== undefined) recipe.cuisine = parsed.cuisine;
    if (parsed.tags !== undefined) recipe.tags = parsed.tags;
    if (parsed.ingredients !== undefined) recipe.ingredients = parsed.ingredients;
    if (parsed.instructions !== undefined) {
      recipe.instructions = parsed.instructions;
    }

    if (parsed.ingredients !== undefined || parsed.servings !== undefined) {
      recipe.nutrition = summarizeRecipeNutrition(
        recipe.ingredients,
        recipe.servings
      );
    }

    await recipe.save();
    return jsonOk({ recipe });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return jsonError('Invalid recipe ID', 400);
    }

    await connectDB();
    const deleted = await Recipe.findOneAndDelete({ _id: id, userId: user._id });
    if (!deleted) {
      return jsonError('Recipe not found', 404);
    }

    return jsonOk({ deletedId: id });
  } catch (error) {
    return handleApiError(error);
  }
}
