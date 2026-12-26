import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { FoodLog } from '@/models/FoodLog';
import { Product } from '@/models/Product';
import { fetchProductFromOFF } from '@/lib/openfoodfacts';
import { fetchProductFromIFCT, isIFCTBarcode } from '@/lib/ifct';
import { requireAuthUser } from '@/lib/auth';
import { CreateFoodLogSchema, type NutrientProfile } from '@/lib/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

function scaleNutrients(profile: NutrientProfile, multiplier: number): NutrientProfile {
  const scale = (v: number | null) =>
    v !== null ? Math.round(v * multiplier * 100) / 100 : null;

  return {
    calories: scale(profile.calories),
    protein: scale(profile.protein),
    carbs: scale(profile.carbs),
    sugar: scale(profile.sugar),
    fat: scale(profile.fat),
    saturatedFat: scale(profile.saturatedFat),
    fiber: scale(profile.fiber),
    sodiumMg: scale(profile.sodiumMg),
  };
}

function emptyNutrientProfile(overrides?: Partial<NutrientProfile>): NutrientProfile {
  return {
    calories: overrides?.calories ?? null,
    protein: overrides?.protein ?? null,
    carbs: overrides?.carbs ?? null,
    sugar: overrides?.sugar ?? null,
    fat: overrides?.fat ?? null,
    saturatedFat: overrides?.saturatedFat ?? null,
    fiber: overrides?.fiber ?? null,
    sodiumMg: overrides?.sodiumMg ?? null,
  };
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const dateParam = req.nextUrl.searchParams.get('date'); // YYYY-MM-DD
    const fromParam = req.nextUrl.searchParams.get('from');
    const toParam = req.nextUrl.searchParams.get('to');

    const query: Record<string, unknown> = { userId: user._id };

    if (dateParam) {
      const start = new Date(`${dateParam}T00:00:00.000Z`);
      const end = new Date(`${dateParam}T23:59:59.999Z`);
      if (Number.isNaN(start.getTime())) {
        return jsonError('Invalid date format. Use YYYY-MM-DD.', 400);
      }
      query.loggedAt = { $gte: start, $lte: end };
    } else if (fromParam || toParam) {
      const range: Record<string, Date> = {};
      if (fromParam) range.$gte = new Date(fromParam);
      if (toParam) range.$lte = new Date(toParam);
      query.loggedAt = range;
    }

    const logs = await FoodLog.find(query).sort({ loggedAt: -1 }).limit(200);

    const totals = logs.reduce(
      (acc, log) => {
        const s = log.nutrientSnapshot;
        acc.calories += s.calories ?? 0;
        acc.protein += s.protein ?? 0;
        acc.carbs += s.carbs ?? 0;
        acc.sugar += s.sugar ?? 0;
        acc.fat += s.fat ?? 0;
        acc.saturatedFat += s.saturatedFat ?? 0;
        acc.fiber += s.fiber ?? 0;
        acc.sodiumMg += s.sodiumMg ?? 0;
        return acc;
      },
      {
        calories: 0,
        protein: 0,
        carbs: 0,
        sugar: 0,
        fat: 0,
        saturatedFat: 0,
        fiber: 0,
        sodiumMg: 0,
      }
    );

    return jsonOk({
      count: logs.length,
      totals: {
        calories: Math.round(totals.calories * 10) / 10,
        protein: Math.round(totals.protein * 10) / 10,
        carbs: Math.round(totals.carbs * 10) / 10,
        sugar: Math.round(totals.sugar * 10) / 10,
        fat: Math.round(totals.fat * 10) / 10,
        saturatedFat: Math.round(totals.saturatedFat * 10) / 10,
        fiber: Math.round(totals.fiber * 10) / 10,
        sodiumMg: Math.round(totals.sodiumMg * 10) / 10,
      },
      logs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = CreateFoodLogSchema.parse(body);

    await connectDB();

    if (parsed.idempotencyKey) {
      const existing = await FoodLog.findOne({
        userId: user._id,
        idempotencyKey: parsed.idempotencyKey,
      });
      if (existing) {
        return jsonOk({ log: existing, deduplicated: true }, 200);
      }
    }

    let productName = parsed.productName ?? '';
    let brand = parsed.brand ?? '';
    const barcode: string | null = parsed.barcode ?? null;
    let nutrientSnapshot: NutrientProfile;
    let sourceReferenceSnapshot: {
      servingSize: string | null;
      per100g: NutrientProfile | null;
      perServing: NutrientProfile | null;
    } = {
      servingSize: null,
      per100g: null,
      perServing: null,
    };

    if (barcode) {
      let product = await Product.findOne({ barcode });
      if (!product) {
        const sourceData = isIFCTBarcode(barcode)
          ? await fetchProductFromIFCT(barcode)
          : await fetchProductFromOFF(barcode);
        if (!sourceData) {
          return jsonError(`Product with barcode "${barcode}" not found`, 404);
        }
        product = await Product.create({ ...sourceData, fetchedAt: new Date() });
      }

      productName = productName || product.name;
      brand = brand || product.brand;
      sourceReferenceSnapshot = {
        servingSize: product.servingSize,
        per100g: product.nutrients.per100g,
        perServing: product.nutrients.perServing,
      };

      if (parsed.basis === 'per100g') {
        const grams = parsed.gramsConsumed ?? 100 * parsed.servings;
        nutrientSnapshot = scaleNutrients(product.nutrients.per100g, grams / 100);
      } else {
        // Prefer perServing; fall back to per100g if perServing has no calories
        const base =
          product.nutrients.perServing.calories !== null
            ? product.nutrients.perServing
            : product.nutrients.per100g;
        nutrientSnapshot = scaleNutrients(base, parsed.servings);
      }
    } else {
      if (!productName) {
        return jsonError('Either barcode or productName is required', 400);
      }
      if (!parsed.nutrients) {
        return jsonError('nutrients must be provided for custom food logs without a barcode', 400);
      }
      const base = emptyNutrientProfile(parsed.nutrients);
      nutrientSnapshot = scaleNutrients(base, parsed.servings);
    }

    const log = await FoodLog.create({
      userId: user._id,
      barcode,
      productName,
      brand,
      mealType: parsed.mealType,
      servings: parsed.servings,
      basis: parsed.basis,
      gramsConsumed: parsed.gramsConsumed ?? null,
      dataSource:
        parsed.dataSource ?? (barcode ? 'database_derived' : 'manual'),
      confidence: parsed.confidence ?? null,
      ...(parsed.idempotencyKey ? { idempotencyKey: parsed.idempotencyKey } : {}),
      nutrientSnapshot,
      sourceReferenceSnapshot,
      loggedAt: parsed.loggedAt ? new Date(parsed.loggedAt) : new Date(),
    });

    return jsonOk({ log }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
