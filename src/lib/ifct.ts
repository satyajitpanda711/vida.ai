import { load, type IFCTEntry } from '@ifct2017/compositions';
import type {
  AlternativeCandidate,
  NormalizedProductData,
  ProductSearchItem,
} from '@/lib/openfoodfacts';
import type { NutrientProfile } from '@/lib/schemas';

let cachedMap: Map<string, IFCTEntry> | null = null;

async function getIFCTMap(): Promise<Map<string, IFCTEntry>> {
  if (!cachedMap) {
    cachedMap = await load();
  }
  return cachedMap;
}

function round2(n: number | undefined): number | null {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

function toNutrients(entry: IFCTEntry): NutrientProfile {
  const calories =
    typeof entry.enerc === 'number' && Number.isFinite(entry.enerc)
      ? Math.round((entry.enerc / 4.184) * 10) / 10
      : null;

  const sodiumMg =
    typeof entry.na === 'number' && Number.isFinite(entry.na) && entry.na >= 0
      ? Math.round(entry.na * 1000 * 10) / 10
      : null;

  return {
    calories,
    protein: round2(entry.protcnt),
    carbs: round2(entry.choavldf),
    sugar: round2(entry.fsugar),
    fat: round2(entry.fatce),
    saturatedFat: round2(entry.fasat),
    fiber: round2(entry.fibtg),
    sodiumMg,
  };
}

export function isIFCTBarcode(barcode: string): boolean {
  return barcode.trim().toUpperCase().startsWith('IFCT-');
}

/**
 * Searches the 542-item IFCT 2017 Indian Food Composition Tables by English or regional Indian names.
 */
export async function searchIFCTProducts(
  query: string,
  limit = 8
): Promise<ProductSearchItem[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const map = await getIFCTMap();
  const matches: Array<{ score: number; item: ProductSearchItem }> = [];

  for (const entry of map.values()) {
    const name = (entry.name || '').toLowerCase();
    const lang = (entry.lang || '').toLowerCase();
    const grup = (entry.grup || '').toLowerCase();
    const scie = (entry.scie || '').toLowerCase();

    let score = 0;
    if (name.startsWith(q)) score = 3;
    else if (name.includes(q)) score = 2;
    else if (lang.includes(q) || grup.includes(q) || scie.includes(q)) score = 1;

    if (score === 0) continue;

    const profile = toNutrients(entry);
    matches.push({
      score,
      item: {
        barcode: `IFCT-${entry.code}`,
        name: entry.name,
        brand: entry.grup ? `IFCT · ${entry.grup}` : 'IFCT 2017',
        imageUrl: null,
        nutriScore: null,
        novaGroup: 1,
        caloriesPer100g: profile.calories,
      },
    });
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, limit).map((m) => m.item);
}

/**
 * Fetches a single IFCT 2017 food entry by its synthetic `IFCT-<code>` identifier.
 */
export async function fetchProductFromIFCT(
  barcode: string
): Promise<NormalizedProductData | null> {
  if (!isIFCTBarcode(barcode)) return null;
  const code = barcode.trim().slice(5).toUpperCase();
  const map = await getIFCTMap();
  const entry = map.get(code);
  if (!entry) return null;

  const per100g = toNutrients(entry);

  return {
    barcode: `IFCT-${entry.code}`,
    name: entry.name,
    brand: entry.grup ? `IFCT · ${entry.grup}` : 'IFCT 2017 (India)',
    imageUrl: null,
    categories: [entry.grup || 'Indian Foods', 'IFCT 2017'],
    categoryTags: entry.grup ? [`ifct:${entry.grup.toLowerCase()}`] : ['ifct:india'],
    ingredientsText: [
      entry.name,
      entry.scie ? `Scientific name: ${entry.scie}` : '',
      entry.lang ? `Regional names: ${entry.lang}` : '',
    ]
      .filter(Boolean)
      .join('. '),
    nutriScore: null,
    novaGroup: 1,
    servingSize: '100 g',
    servingQuantityGrams: 100,
    nutrients: {
      per100g,
      perServing: per100g,
    },
  };
}

/**
 * Finds healthier peer foods within the same IFCT food group.
 */
export async function fetchIFCTAlternatives(product: {
  barcode: string;
  categories: string[];
  per100g: NutrientProfile;
}): Promise<AlternativeCandidate[]> {
  if (!isIFCTBarcode(product.barcode)) return [];
  const map = await getIFCTMap();
  const targetGroup = product.categories[0]?.toLowerCase() ?? '';
  const candidates: AlternativeCandidate[] = [];

  for (const entry of map.values()) {
    const code = `IFCT-${entry.code}`;
    if (code === product.barcode) continue;
    if (targetGroup && (entry.grup || '').toLowerCase() !== targetGroup) continue;

    const per100g = toNutrients(entry);
    if (per100g.calories === null) continue;

    const higherProtein =
      product.per100g.protein !== null &&
      per100g.protein !== null &&
      per100g.protein > product.per100g.protein * 1.1;
    const higherFiber =
      product.per100g.fiber !== null &&
      per100g.fiber !== null &&
      per100g.fiber > product.per100g.fiber * 1.15;
    const lowerCalories =
      product.per100g.calories !== null &&
      per100g.calories < product.per100g.calories * 0.92;

    if (higherProtein || higherFiber || lowerCalories) {
      candidates.push({
        barcode: code,
        name: entry.name,
        brand: entry.grup ? `IFCT · ${entry.grup}` : 'IFCT 2017',
        imageUrl: null,
        nutriScore: null,
        novaGroup: 1,
        per100g,
      });
    }

    if (candidates.length >= 12) break;
  }

  return candidates;
}
