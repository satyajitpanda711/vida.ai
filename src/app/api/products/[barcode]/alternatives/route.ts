import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Product, type IAlternativeItem } from '@/models/Product';
import {
  fetchFilteredAlternativeCandidates,
  fetchProductFromOFF,
} from '@/lib/openfoodfacts';
import {
  fetchIFCTAlternatives,
  fetchProductFromIFCT,
  isIFCTBarcode,
} from '@/lib/ifct';
import { rankAlternativesWithGroq } from '@/lib/groq';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const ALTERNATIVES_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ barcode: string }> }
) {
  try {
    await requireAuthUser(req);

    const { barcode } = await context.params;
    const cleanBarcode = barcode.trim();
    const force = req.nextUrl.searchParams.get('force') === 'true';

    await connectDB();
    let product = await Product.findOne({ barcode: cleanBarcode });

    if (!product) {
      const sourceData = isIFCTBarcode(cleanBarcode)
        ? await fetchProductFromIFCT(cleanBarcode)
        : await fetchProductFromOFF(cleanBarcode);
      if (!sourceData) {
        return jsonError(`Product with barcode "${cleanBarcode}" not found`, 404);
      }
      product = await Product.create({
        ...sourceData,
        fetchedAt: new Date(),
      });
    }

    const hasFreshAlternatives =
      product.alternatives.length > 0 &&
      product.alternativesFetchedAt &&
      Date.now() - new Date(product.alternativesFetchedAt).getTime() < ALTERNATIVES_TTL_MS;

    if (hasFreshAlternatives && !force) {
      return jsonOk({
        barcode: product.barcode,
        cached: true,
        alternatives: product.alternatives,
      });
    }

    // Step 1: Fetch real category peers & deterministically filter by nutritional criteria
    const candidates = isIFCTBarcode(product.barcode)
      ? await fetchIFCTAlternatives({
          barcode: product.barcode,
          categories: product.categories,
          per100g: product.nutrients.per100g,
        })
      : await fetchFilteredAlternativeCandidates({
          barcode: product.barcode,
          categoryTags: product.categoryTags,
          nutriScore: product.nutriScore,
          novaGroup: product.novaGroup,
          per100g: product.nutrients.per100g,
        });

    if (candidates.length === 0) {
      return jsonOk({
        barcode: product.barcode,
        cached: false,
        alternatives: [],
      });
    }

    // Step 2: Use Groq AI to rank and explain the pre-filtered real products
    const ranking = await rankAlternativesWithGroq(
      {
        barcode: product.barcode,
        name: product.name,
        brand: product.brand,
        nutriScore: product.nutriScore,
        novaGroup: product.novaGroup,
        per100g: product.nutrients.per100g,
      },
      candidates
    );

    const candidateMap = new Map(candidates.map((c) => [c.barcode, c]));
    const mergedAlternatives: IAlternativeItem[] = ranking.recommendations
      .sort((a, b) => a.rank - b.rank)
      .map((rec) => {
        const candidate = candidateMap.get(rec.barcode)!;
        return {
          barcode: candidate.barcode,
          name: candidate.name,
          brand: candidate.brand,
          imageUrl: candidate.imageUrl,
          nutriScore: candidate.nutriScore,
          novaGroup: candidate.novaGroup,
          per100g: candidate.per100g,
          rank: rec.rank,
          reason: rec.reason,
          keyImprovements: rec.keyImprovements,
        };
      });

    product.alternatives = mergedAlternatives;
    product.alternativesFetchedAt = new Date();
    await product.save();

    return jsonOk({
      barcode: product.barcode,
      cached: false,
      alternatives: mergedAlternatives,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
