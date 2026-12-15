import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Product } from '@/models/Product';
import { fetchProductFromOFF } from '@/lib/openfoodfacts';
import { fetchProductFromIFCT, isIFCTBarcode } from '@/lib/ifct';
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
      const sourceData = isIFCTBarcode(cleanBarcode)
        ? await fetchProductFromIFCT(cleanBarcode)
        : await fetchProductFromOFF(cleanBarcode);
      if (!sourceData) {
        return jsonError(`Product with barcode "${cleanBarcode}" not found`, 404);
      }

      product = await Product.findOneAndUpdate(
        { barcode: cleanBarcode },
        {
          $set: {
            ...sourceData,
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
