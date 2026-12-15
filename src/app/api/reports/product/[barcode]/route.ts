import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Product } from '@/models/Product';
import { fetchProductFromOFF } from '@/lib/openfoodfacts';
import { fetchProductFromIFCT, isIFCTBarcode } from '@/lib/ifct';
import { analyzeProductWithGroq } from '@/lib/groq';
import { AIAnalysisSchema } from '@/lib/schemas';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ barcode: string }> }
) {
  try {
    await requireAuthUser(req);
    const { barcode } = await context.params;
    const cleanBarcode = barcode.trim();

    await connectDB();
    let product = await Product.findOne({ barcode: cleanBarcode });

    if (!product) {
      const sourceData = isIFCTBarcode(cleanBarcode)
        ? await fetchProductFromIFCT(cleanBarcode)
        : await fetchProductFromOFF(cleanBarcode);
      if (!sourceData) {
        return jsonError(`Product with barcode "${cleanBarcode}" not found`, 404);
      }
      product = await Product.create({ ...sourceData, fetchedAt: new Date() });
    }

    // Ensure AI analysis is present in the report
    if (!product.aiAnalysis) {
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
      product.aiAnalysis = AIAnalysisSchema.parse(analysis);
      product.aiAnalyzedAt = new Date();
      await product.save();
    }

    return jsonOk({
      reportType: 'product_nutrition_report',
      generatedAt: new Date().toISOString(),
      product: {
        barcode: product.barcode,
        name: product.name,
        brand: product.brand,
        imageUrl: product.imageUrl,
        categories: product.categories,
        nutriScore: product.nutriScore,
        novaGroup: product.novaGroup,
        servingSize: product.servingSize,
        servingQuantityGrams: product.servingQuantityGrams,
        ingredientsText: product.ingredientsText,
        nutrients: product.nutrients,
      },
      aiAnalysis: product.aiAnalysis,
      alternatives: product.alternatives,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
