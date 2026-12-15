import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Product } from '@/models/Product';
import { fetchProductFromOFF } from '@/lib/openfoodfacts';
import { fetchProductFromIFCT, isIFCTBarcode } from '@/lib/ifct';
import { analyzeProductWithGroq } from '@/lib/groq';
import { AIAnalysisSchema } from '@/lib/schemas';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(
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

    if (product.aiAnalysis && !force) {
      return jsonOk({
        barcode: product.barcode,
        cached: true,
        aiAnalysis: product.aiAnalysis,
        aiAnalyzedAt: product.aiAnalyzedAt,
      });
    }

    const analysis = await analyzeProductWithGroq({
      barcode: product.barcode,
      name: product.name,
      brand: product.brand,
      categories: product.categories,
      ingredientsText: product.ingredientsText,
      nutriScore: product.nutriScore,
      novaGroup: product.novaGroup,
      servingSize: product.servingSize,
      nutrients: product.nutrients,
    });

    // Double-check Zod validation right before saving to MongoDB
    const validatedAnalysis = AIAnalysisSchema.parse(analysis);

    product.aiAnalysis = validatedAnalysis;
    product.aiAnalyzedAt = new Date();
    await product.save();

    return jsonOk({
      barcode: product.barcode,
      cached: false,
      aiAnalysis: product.aiAnalysis,
      aiAnalyzedAt: product.aiAnalyzedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
