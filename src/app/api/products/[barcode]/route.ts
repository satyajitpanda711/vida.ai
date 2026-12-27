import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Product } from '@/models/Product';
import { fetchProductFromOFF } from '@/lib/openfoodfacts';
import { fetchProductFromIFCT, isIFCTBarcode } from '@/lib/ifct';
import {
  fetchProductByBarcodeFromUSDA,
  fetchProductFromUSDA,
  isUsdaBarcode,
} from '@/lib/usda';
import { requireAuthUser } from '@/lib/auth';
import { SubmitManualProductSchema } from '@/lib/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ barcode: string }> }
) {
  try {
    const { barcode } = await context.params;
    const cleanBarcode = barcode.trim();
    if (!cleanBarcode) {
      return jsonError('Barcode is required', 400);
    }

    const forceRefresh = req.nextUrl.searchParams.get('refresh') === 'true';

    await connectDB();
    let product = await Product.findOne({ barcode: cleanBarcode });

    const isStale =
      !product ||
      forceRefresh ||
      Date.now() - new Date(product.fetchedAt).getTime() > CACHE_TTL_MS;

    if (isStale) {
      let resolvedSource: 'openfoodfacts' | 'ifct2017' | 'usda_fdc' = 'openfoodfacts';
      let sourceData = null;

      if (isIFCTBarcode(cleanBarcode)) {
        resolvedSource = 'ifct2017';
        sourceData = await fetchProductFromIFCT(cleanBarcode);
      } else if (isUsdaBarcode(cleanBarcode)) {
        resolvedSource = 'usda_fdc';
        sourceData = await fetchProductFromUSDA(cleanBarcode);
      } else {
        sourceData = await fetchProductFromOFF(cleanBarcode);
        if (!sourceData) {
          const usdaFallback = await fetchProductByBarcodeFromUSDA(cleanBarcode);
          if (usdaFallback) {
            resolvedSource = 'usda_fdc';
            sourceData = usdaFallback;
          }
        }
      }

      if (!sourceData) {
        return jsonError(`Product with barcode "${cleanBarcode}" not found`, 404);
      }

      product = await Product.findOneAndUpdate(
        { barcode: cleanBarcode },
        {
          $set: {
            ...sourceData,
            source: resolvedSource,
            fetchedAt: new Date(),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    return jsonOk({ product });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ barcode: string }> }
) {
  try {
    await requireAuthUser(req);
    const { barcode } = await context.params;
    const cleanBarcode = barcode.trim();
    if (!cleanBarcode) {
      return jsonError('Barcode is required', 400);
    }

    const body = await req.json();
    const parsed = SubmitManualProductSchema.parse(body);

    await connectDB();

    const per100g = {
      calories: parsed.nutrients.calories ?? null,
      protein: parsed.nutrients.protein ?? null,
      carbs: parsed.nutrients.carbs ?? null,
      sugar: parsed.nutrients.sugar ?? null,
      fat: parsed.nutrients.fat ?? null,
      saturatedFat: parsed.nutrients.saturatedFat ?? null,
      fiber: parsed.nutrients.fiber ?? null,
      sodiumMg: parsed.nutrients.sodiumMg ?? null,
    };

    const product = await Product.findOneAndUpdate(
      { barcode: cleanBarcode },
      {
        $set: {
          barcode: cleanBarcode,
          name: parsed.name,
          brand: parsed.brand ?? '',
          servingSize: parsed.servingSize ?? '100 g',
          ingredientsText: parsed.ingredientsText ?? '',
          nutrients: {
            per100g,
            perServing: per100g,
          },
          source: 'manual',
          fetchedAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return jsonOk({ product }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
