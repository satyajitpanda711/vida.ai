import { NextRequest } from 'next/server';
import { requireAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { handleApiError, jsonOk } from '@/lib/api-response';
import { RecipeImportRequestSchema } from '@/lib/schemas/recipe';
import { runRecipeImportPipeline } from '@/lib/recipes/recipe-pipeline';
import { Recipe } from '@/models/Recipe';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const recipes = await Recipe.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return jsonOk({ recipes });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const input = RecipeImportRequestSchema.parse(body);

    const { recipe, importId } = await runRecipeImportPipeline({
      userId: user._id,
      input,
    });

    return jsonOk({ recipe, importId }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
