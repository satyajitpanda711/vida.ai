import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Product } from '@/models/Product';
import {
  searchProductsByNameFromOFF,
  type ProductSearchItem,
} from '@/lib/openfoodfacts';
import { searchIFCTProducts } from '@/lib/ifct';
import { searchFoodsFromUSDA } from '@/lib/usda';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get('q') ?? '').trim();
    if (q.length < 2) {
      return jsonError('Search query must be at least 2 characters', 400);
    }

    await connectDB();

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const localMatches = await Product.find({
      $or: [{ name: regex }, { brand: regex }],
    })
      .limit(6)
      .lean();

    const [ifctMatches, offMatches, usdaMatches] = await Promise.all([
      searchIFCTProducts(q, 6).catch(() => [] as ProductSearchItem[]),
      searchProductsByNameFromOFF(q, 10).catch(() => [] as ProductSearchItem[]),
      searchFoodsFromUSDA(q, 5).catch(() => [] as ProductSearchItem[]),
    ]);

    const seen = new Set<string>();
    const results: ProductSearchItem[] = [];

    for (const item of ifctMatches) {
      if (seen.has(item.barcode)) continue;
      seen.add(item.barcode);
      results.push(item);
    }

    for (const p of localMatches) {
      if (seen.has(p.barcode)) continue;
      seen.add(p.barcode);
      results.push({
        barcode: p.barcode,
        name: p.name,
        brand: p.brand,
        imageUrl: p.imageUrl,
        nutriScore: p.nutriScore,
        novaGroup: p.novaGroup,
        caloriesPer100g: p.nutrients?.per100g?.calories ?? null,
      });
    }

    for (const item of offMatches) {
      if (seen.has(item.barcode)) continue;
      seen.add(item.barcode);
      results.push(item);
    }

    for (const item of usdaMatches) {
      if (seen.has(item.barcode)) continue;
      seen.add(item.barcode);
      results.push(item);
    }

    return jsonOk({
      query: q,
      count: results.length,
      results: results.slice(0, 15),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
