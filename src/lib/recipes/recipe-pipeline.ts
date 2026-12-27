import type { Types } from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { Recipe, type IRecipe } from '@/models/Recipe';
import { RecipeImport } from '@/models/RecipeImport';
import type { RecipeImportRequest } from '@/lib/schemas/recipe';
import {
  detectSourceType,
  extractRecipeSource,
} from '@/lib/recipes/extract-source';
import { transcribeVideoIfNeeded } from '@/lib/recipes/transcribe-video';
import { extractRecipeDraft } from '@/lib/recipes/extract-recipe';
import { normalizeIngredients } from '@/lib/recipes/normalize-ingredients';
import { calculateRecipeNutrition } from '@/lib/recipes/calculate-nutrition';
import { generateRecipeInstructions } from '@/lib/recipes/generate-instructions';

/**
 * End-to-end recipe import pipeline:
 * source extraction -> optional video transcription -> structured recipe extraction ->
 * ingredient normalization -> IFCT/INDB/USDA/Groq nutrition calculation -> instructions -> MongoDB persistence.
 */
export async function runRecipeImportPipeline(params: {
  userId: Types.ObjectId;
  input: RecipeImportRequest;
}): Promise<{ recipe: IRecipe; importId: string }> {
  await connectDB();

  const sourceType = detectSourceType(
    params.input.sourceUrl,
    params.input.sourceType
  );

  const importRecord = await RecipeImport.create({
    userId: params.userId,
    sourceUrl: params.input.sourceUrl ?? null,
    sourceType,
    status: 'processing',
    rawContent: params.input.rawText ?? '',
  });

  try {
    const source = await extractRecipeSource({
      sourceUrl: params.input.sourceUrl,
      rawText: params.input.rawText,
      sourceType,
    });

    const transcription = await transcribeVideoIfNeeded({
      sourceUrl: source.sourceUrl,
      sourceType: source.sourceType,
      transcriptOverride: params.input.transcriptOverride,
    });

    importRecord.rawContent = source.rawText.slice(0, 20000);
    importRecord.transcript = transcription.transcript;
    await importRecord.save();

    const draft = await extractRecipeDraft({
      rawText: source.rawText,
      transcript: transcription.transcript,
      pageTitle: source.pageTitle,
      servingsOverride: params.input.servingsOverride,
    });

    const normalized = await normalizeIngredients(draft.ingredients);
    const { ingredients, nutrition } = await calculateRecipeNutrition(
      normalized,
      draft.servings
    );
    const instructions = await generateRecipeInstructions({
      title: draft.title,
      rawInstructions: draft.instructions,
      ingredients,
    });

    const recipe = await Recipe.create({
      userId: params.userId,
      importId: importRecord._id,
      title: draft.title,
      description: draft.description,
      contentKind: draft.contentKind,
      imageUrl: params.input.imageUrl ?? source.imageUrl ?? null,
      sourceUrl: source.sourceUrl,
      sourceType: source.sourceType,
      servings: draft.servings,
      prepTimeMinutes: draft.prepTimeMinutes,
      cookTimeMinutes: draft.cookTimeMinutes,
      cuisine: draft.cuisine,
      tags: draft.tags,
      ingredients,
      instructions,
      nutrition,
    });

    importRecord.status = 'completed';
    importRecord.recipeId = recipe._id;
    await importRecord.save();

    return {
      recipe,
      importId: String(importRecord._id),
    };
  } catch (error) {
    importRecord.status = 'failed';
    importRecord.errorMessage =
      error instanceof Error ? error.message : 'Recipe import failed.';
    await importRecord.save();
    throw error;
  }
}
