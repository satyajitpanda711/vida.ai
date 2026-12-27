import type { NormalizedProductData } from '@/lib/openfoodfacts';
import type { NutrientProfile } from '@/lib/schemas';

const USDA_BASE_URL = 'https://api.nal.usda.gov/fdc/v1';

function getUsdaApiKey(): string {
  return process.env.USDA_FDC_API_KEY || 'DEMO_KEY';
}

export function isUsdaBarcode(barcode: string): boolean {
  return barcode.toUpperCase().startsWith('USDA-');
}

interface UsdaFoodNutrient {
  nutrientId?: number;
  nutrientName?: string;
  nutrientNumber?: string;
  unitName?: string;
  value?: number;
  amount?: number;
  nutrient?: {
    id?: number;
    number?: string;
    name?: string;
    unitName?: string;
  };
}

interface UsdaFoodItem {
  fdcId: number;
  description?: string;
  brandOwner?: string;
  brandName?: string;
  gtinUpc?: string;
  ingredients?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  foodCategory?: string;
  foodNutrients?: UsdaFoodNutrient[];
}

function extractUsdaNutrient(
  nutrients: UsdaFoodNutrient[] | undefined,
  numbers: string[],
  nameIncludes?: string
): number | null {
  if (!nutrients || nutrients.length === 0) return null;
  for (const n of nutrients) {
    const num = n.nutrientNumber ?? n.nutrient?.number ?? '';
    const name = (n.nutrientName ?? n.nutrient?.name ?? '').toLowerCase();
    const val = n.value ?? n.amount;
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) continue;

    if (numbers.includes(num) || (nameIncludes && name.includes(nameIncludes))) {
      return Math.round(val * 100) / 100;
    }
  }
  return null;
}

function mapUsdaToNutrientProfile(nutrients: UsdaFoodNutrient[] | undefined): NutrientProfile {
  return {
    calories: extractUsdaNutrient(nutrients, ['208', '957', '958'], 'energy'),
    protein: extractUsdaNutrient(nutrients, ['203'], 'protein'),
    carbs: extractUsdaNutrient(nutrients, ['205'], 'carbohydrate'),
    sugar: extractUsdaNutrient(nutrients, ['269'], 'sugars, total'),
    fat: extractUsdaNutrient(nutrients, ['204'], 'total lipid'),
    saturatedFat: extractUsdaNutrient(nutrients, ['606'], 'fatty acids, total saturated'),
    fiber: extractUsdaNutrient(nutrients, ['291'], 'fiber, total dietary'),
    sodiumMg: extractUsdaNutrient(nutrients, ['307'], 'sodium'),
  };
}

function normalizeUsdaFood(food: UsdaFoodItem, barcodeOverride?: string): NormalizedProductData {
  const per100g = mapUsdaToNutrientProfile(food.foodNutrients);
  const servingGrams =
    typeof food.servingSize === 'number' &&
    food.servingSize > 0 &&
    (food.servingSizeUnit ?? '').toLowerCase().startsWith('g')
      ? food.servingSize
      : null;

  const scale = (v: number | null) =>
    v !== null && servingGrams ? Math.round(((v * servingGrams) / 100) * 100) / 100 : null;

  const perServing: NutrientProfile = servingGrams
    ? {
        calories: scale(per100g.calories),
        protein: scale(per100g.protein),
        carbs: scale(per100g.carbs),
        sugar: scale(per100g.sugar),
        fat: scale(per100g.fat),
        saturatedFat: scale(per100g.saturatedFat),
        fiber: scale(per100g.fiber),
        sodiumMg: scale(per100g.sodiumMg),
      }
    : {
        calories: null,
        protein: null,
        carbs: null,
        sugar: null,
        fat: null,
        saturatedFat: null,
        fiber: null,
        sodiumMg: null,
      };

  return {
    barcode: barcodeOverride || `USDA-${food.fdcId}`,
    name: food.description || `USDA Food ${food.fdcId}`,
    brand: food.brandOwner || food.brandName || 'USDA FoodData Central',
    imageUrl: null,
    categories: food.foodCategory ? [food.foodCategory] : ['USDA FoodData Central'],
    categoryTags: [],
    ingredientsText: food.ingredients || '',
    nutriScore: null,
    novaGroup: null,
    servingSize:
      food.servingSize && food.servingSizeUnit
        ? `${food.servingSize} ${food.servingSizeUnit}`
        : '100 g',
    servingQuantityGrams: servingGrams,
    nutrients: {
      per100g,
      perServing,
    },
  };
}

export async function searchFoodsFromUSDA(
  query: string,
  limit = 6
): Promise<
  Array<{
    barcode: string;
    name: string;
    brand: string;
    imageUrl: string | null;
    nutriScore: string | null;
    novaGroup: number | null;
    caloriesPer100g: number | null;
    source: 'usda_fdc';
  }>
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const url = `${USDA_BASE_URL}/foods/search?api_key=${encodeURIComponent(
      getUsdaApiKey()
    )}&query=${encodeURIComponent(query)}&pageSize=${limit}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];

    const data = (await res.json()) as { foods?: UsdaFoodItem[] };
    return (data.foods ?? []).map((food) => {
      const profile = mapUsdaToNutrientProfile(food.foodNutrients);
      return {
        barcode: food.gtinUpc || `USDA-${food.fdcId}`,
        name: food.description || `USDA Food ${food.fdcId}`,
        brand: food.brandOwner || food.brandName || 'USDA FoodData Central',
        imageUrl: null,
        nutriScore: null,
        novaGroup: null,
        caloriesPer100g: profile.calories,
        source: 'usda_fdc' as const,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchProductFromUSDA(
  fdcBarcode: string
): Promise<NormalizedProductData | null> {
  const fdcId = fdcBarcode.replace(/^USDA-/i, '').trim();
  if (!/^\d+$/.test(fdcId)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const url = `${USDA_BASE_URL}/food/${fdcId}?api_key=${encodeURIComponent(getUsdaApiKey())}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const food = (await res.json()) as UsdaFoodItem;
    if (!food?.fdcId) return null;
    return normalizeUsdaFood(food, `USDA-${food.fdcId}`);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchProductByBarcodeFromUSDA(
  gtinUpc: string
): Promise<NormalizedProductData | null> {
  const cleaned = gtinUpc.trim();
  if (!/^\d{6,14}$/.test(cleaned)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const url = `${USDA_BASE_URL}/foods/search?api_key=${encodeURIComponent(
      getUsdaApiKey()
    )}&query=${encodeURIComponent(cleaned)}&dataType=Branded&pageSize=3`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const data = (await res.json()) as { foods?: UsdaFoodItem[] };
    const exact = (data.foods ?? []).find(
      (f) => f.gtinUpc && f.gtinUpc.replace(/^0+/, '') === cleaned.replace(/^0+/, '')
    );
    if (!exact) return null;
    return normalizeUsdaFood(exact, cleaned);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
