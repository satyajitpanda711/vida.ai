import type { NutrientProfile } from '@/lib/schemas';

const OFF_BASE_URL = 'https://world.openfoodfacts.org';
const USER_AGENT = 'VIDA-AI/1.0 (https://github.com/vida-ai)';

export interface NormalizedProductData {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  categories: string[];
  categoryTags: string[];
  ingredientsText: string;
  nutriScore: string | null;
  novaGroup: number | null;
  servingSize: string | null;
  servingQuantityGrams: number | null;
  nutrients: {
    per100g: NutrientProfile;
    perServing: NutrientProfile;
  };
}

export interface AlternativeCandidate {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  per100g: NutrientProfile;
}

function toNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return Math.round(val * 100) / 100;
  }
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed * 100) / 100;
    }
  }
  return null;
}

function extractSodiumMg(
  nutriments: Record<string, unknown>,
  suffix: '_100g' | '_serving'
): number | null {
  const sodiumGrams = toNum(nutriments[`sodium${suffix}`]);
  if (sodiumGrams !== null) {
    return Math.round(sodiumGrams * 1000 * 10) / 10;
  }
  const saltGrams = toNum(nutriments[`salt${suffix}`]);
  if (saltGrams !== null) {
    // Salt to sodium conversion (~400mg sodium per 1g salt)
    return Math.round(saltGrams * 400 * 10) / 10;
  }
  return null;
}

function extractNutrients(
  nutriments: Record<string, unknown>,
  suffix: '_100g' | '_serving'
): NutrientProfile {
  return {
    calories: toNum(nutriments[`energy-kcal${suffix}`]),
    protein: toNum(nutriments[`proteins${suffix}`]),
    carbs: toNum(nutriments[`carbohydrates${suffix}`]),
    sugar: toNum(nutriments[`sugars${suffix}`]),
    fat: toNum(nutriments[`fat${suffix}`]),
    saturatedFat: toNum(nutriments[`saturated-fat${suffix}`]),
    fiber: toNum(nutriments[`fiber${suffix}`]),
    sodiumMg: extractSodiumMg(nutriments, suffix),
  };
}

function hasAnyNutrient(profile: NutrientProfile): boolean {
  return Object.values(profile).some((v) => v !== null);
}

function scalePer100g(per100g: NutrientProfile, grams: number): NutrientProfile {
  const factor = grams / 100;
  const scale = (v: number | null) =>
    v !== null ? Math.round(v * factor * 100) / 100 : null;

  return {
    calories: scale(per100g.calories),
    protein: scale(per100g.protein),
    carbs: scale(per100g.carbs),
    sugar: scale(per100g.sugar),
    fat: scale(per100g.fat),
    saturatedFat: scale(per100g.saturatedFat),
    fiber: scale(per100g.fiber),
    sodiumMg: scale(per100g.sodiumMg),
  };
}

/**
 * Fetches a single product by barcode from Open Food Facts v2 API
 * and preserves per100g and perServing nutrient profiles separately.
 */
export async function fetchProductFromOFF(
  barcode: string
): Promise<NormalizedProductData | null> {
  const cleanBarcode = barcode.trim();
  const url = `${OFF_BASE_URL}/api/v2/product/${encodeURIComponent(cleanBarcode)}.json`;

  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Open Food Facts API error: ${res.status}`);
  }

  const data = (await res.json()) as {
    status?: number;
    product?: Record<string, unknown>;
  };

  if (data.status !== 1 || !data.product) {
    return null;
  }

  const p = data.product;
  const nutriments = (p.nutriments as Record<string, unknown>) ?? {};

  const per100g = extractNutrients(nutriments, '_100g');
  let perServing = extractNutrients(nutriments, '_serving');

  const servingQuantityGrams = toNum(p.serving_quantity);
  if (!hasAnyNutrient(perServing) && servingQuantityGrams && servingQuantityGrams > 0) {
    perServing = scalePer100g(per100g, servingQuantityGrams);
  }

  const rawCategories =
    typeof p.categories === 'string'
      ? p.categories
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

  const categoryTags = Array.isArray(p.categories_tags)
    ? p.categories_tags.filter((t): t is string => typeof t === 'string')
    : [];

  const nutriScore =
    typeof p.nutriscore_grade === 'string' && p.nutriscore_grade.length === 1
      ? p.nutriscore_grade.toLowerCase()
      : null;

  const novaGroup =
    typeof p.nova_group === 'number' && p.nova_group >= 1 && p.nova_group <= 4
      ? p.nova_group
      : null;

  return {
    barcode: cleanBarcode,
    name:
      (typeof p.product_name === 'string' && p.product_name.trim()) ||
      (typeof p.generic_name === 'string' && p.generic_name.trim()) ||
      `Product ${cleanBarcode}`,
    brand:
      (typeof p.brands === 'string' && p.brands.trim()) || 'Unknown Brand',
    imageUrl:
      (typeof p.image_front_url === 'string' && p.image_front_url) ||
      (typeof p.image_url === 'string' && p.image_url) ||
      null,
    categories: rawCategories,
    categoryTags,
    ingredientsText:
      (typeof p.ingredients_text_en === 'string' && p.ingredients_text_en.trim()) ||
      (typeof p.ingredients_text === 'string' && p.ingredients_text.trim()) ||
      '',
    nutriScore,
    novaGroup,
    servingSize:
      typeof p.serving_size === 'string' && p.serving_size.trim()
        ? p.serving_size.trim()
        : null,
    servingQuantityGrams,
    nutrients: {
      per100g,
      perServing,
    },
  };
}

const NUTRI_SCORE_RANK: Record<string, number> = {
  a: 1,
  b: 2,
  c: 3,
  d: 4,
  e: 5,
};

/**
 * Fetches real category peers from Open Food Facts and deterministically filters
 * for nutritionally better candidates BEFORE sending them to Groq AI for ranking.
 */
export async function fetchFilteredAlternativeCandidates(product: {
  barcode: string;
  categoryTags: string[];
  nutriScore: string | null;
  novaGroup: number | null;
  per100g: NutrientProfile;
}): Promise<AlternativeCandidate[]> {
  if (!product.categoryTags || product.categoryTags.length === 0) {
    return [];
  }

  // Most specific category tag is usually last in Open Food Facts categories_tags
  const targetCategory = product.categoryTags[product.categoryTags.length - 1];
  const params = new URLSearchParams({
    categories_tags: targetCategory,
    fields:
      'code,product_name,brands,image_front_small_url,nutriscore_grade,nova_group,nutriments',
    sort_by: 'nutriscore_score',
    page_size: '40',
  });

  const url = `${OFF_BASE_URL}/api/v2/search?${params.toString()}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    return [];
  }

  const data = (await res.json()) as {
    products?: Array<Record<string, unknown>>;
  };

  const rawProducts = data.products ?? [];
  const baseNutriRank = product.nutriScore ? NUTRI_SCORE_RANK[product.nutriScore] ?? 5 : 5;

  const candidates: AlternativeCandidate[] = [];

  for (const item of rawProducts) {
    const code = typeof item.code === 'string' ? item.code.trim() : '';
    const name = typeof item.product_name === 'string' ? item.product_name.trim() : '';
    if (!code || !name || code === product.barcode) continue;

    const nutriments = (item.nutriments as Record<string, unknown>) ?? {};
    const per100g = extractNutrients(nutriments, '_100g');
    if (per100g.calories === null) continue;

    const nutriScore =
      typeof item.nutriscore_grade === 'string' && item.nutriscore_grade.length === 1
        ? item.nutriscore_grade.toLowerCase()
        : null;
    const novaGroup =
      typeof item.nova_group === 'number' && item.nova_group >= 1 && item.nova_group <= 4
        ? item.nova_group
        : null;

    // Deterministic nutritional pre-filtering:
    // Candidate must show at least one concrete nutritional advantage over the source product.
    const candidateNutriRank = nutriScore ? NUTRI_SCORE_RANK[nutriScore] ?? 5 : 5;
    const betterNutriScore = candidateNutriRank < baseNutriRank;
    const lowerSugar =
      product.per100g.sugar !== null &&
      per100g.sugar !== null &&
      per100g.sugar < product.per100g.sugar * 0.85;
    const lowerCalories =
      product.per100g.calories !== null &&
      per100g.calories !== null &&
      per100g.calories < product.per100g.calories * 0.9;
    const lowerSatFat =
      product.per100g.saturatedFat !== null &&
      per100g.saturatedFat !== null &&
      per100g.saturatedFat < product.per100g.saturatedFat * 0.85;
    const higherProtein =
      product.per100g.protein !== null &&
      per100g.protein !== null &&
      per100g.protein > product.per100g.protein * 1.2;
    const lessProcessed =
      product.novaGroup !== null && novaGroup !== null && novaGroup < product.novaGroup;

    if (
      betterNutriScore ||
      lowerSugar ||
      lowerCalories ||
      lowerSatFat ||
      higherProtein ||
      lessProcessed
    ) {
      candidates.push({
        barcode: code,
        name,
        brand:
          (typeof item.brands === 'string' && item.brands.trim()) || 'Unknown Brand',
        imageUrl:
          typeof item.image_front_small_url === 'string'
            ? item.image_front_small_url
            : null,
        nutriScore,
        novaGroup,
        per100g,
      });
    }

    if (candidates.length >= 12) break;
  }

  return candidates;
}

export interface ProductSearchItem {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  caloriesPer100g: number | null;
}

/**
 * Searches Open Food Facts by product name / keywords when a barcode is not available.
 */
export async function searchProductsByNameFromOFF(
  query: string,
  limit = 12
): Promise<ProductSearchItem[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const params = new URLSearchParams({
    search_terms: cleanQuery,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: String(limit),
    fields:
      'code,product_name,brands,image_front_small_url,nutriscore_grade,nova_group,nutriments',
  });

  const url = `${OFF_BASE_URL}/cgi/search.pl?${params.toString()}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    next: { revalidate: 1800 },
  });

  if (!res.ok) {
    throw new Error(`Open Food Facts search error: ${res.status}`);
  }

  const data = (await res.json()) as {
    products?: Array<Record<string, unknown>>;
  };

  const results: ProductSearchItem[] = [];
  for (const item of data.products ?? []) {
    const code = typeof item.code === 'string' ? item.code.trim() : '';
    const name = typeof item.product_name === 'string' ? item.product_name.trim() : '';
    if (!code || !name) continue;

    const nutriments = (item.nutriments as Record<string, unknown>) ?? {};
    const nutriScore =
      typeof item.nutriscore_grade === 'string' && item.nutriscore_grade.length === 1
        ? item.nutriscore_grade.toLowerCase()
        : null;
    const novaGroup =
      typeof item.nova_group === 'number' && item.nova_group >= 1 && item.nova_group <= 4
        ? item.nova_group
        : null;

    results.push({
      barcode: code,
      name,
      brand: (typeof item.brands === 'string' && item.brands.trim()) || 'Unknown Brand',
      imageUrl:
        typeof item.image_front_small_url === 'string' ? item.image_front_small_url : null,
      nutriScore,
      novaGroup,
      caloriesPer100g: toNum(nutriments['energy-kcal_100g']),
    });
  }

  return results;
}
