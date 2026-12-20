import type { NutrientProfile } from '@/lib/schemas';

export interface ScoreFactor {
  factor: string;
  points: number;
  detail: string;
}

export interface DeterministicScoreResult {
  score: number;
  verdict: 'excellent' | 'good' | 'moderate' | 'limit' | 'avoid';
  breakdown: ScoreFactor[];
}

const NUTRI_BASE: Record<string, number> = {
  a: 88,
  b: 74,
  c: 58,
  d: 42,
  e: 26,
};

/**
 * Computes a deterministic, scientifically grounded 1-100 health score
 * from Nutri-Score, NOVA processing level, and per-100g WHO/NHS thresholds.
 */
export function computeDeterministicHealthScore(input: {
  nutriScore: string | null;
  novaGroup: number | null;
  per100g: NutrientProfile;
}): DeterministicScoreResult {
  const breakdown: ScoreFactor[] = [];

  // 1. Nutri-Score baseline
  const ns = input.nutriScore?.toLowerCase() ?? '';
  let score = NUTRI_BASE[ns] ?? 64;
  breakdown.push({
    factor: ns ? `Nutri-Score ${ns.toUpperCase()}` : 'Baseline (Ungraded)',
    points: score,
    detail: ns
      ? `Official Nutri-Score ${ns.toUpperCase()} starting baseline`
      : 'Neutral starting baseline when Nutri-Score is unavailable',
  });

  // 2. NOVA Processing Level
  if (input.novaGroup === 1) {
    score += 8;
    breakdown.push({
      factor: 'NOVA 1 (Unprocessed)',
      points: 8,
      detail: 'Minimally processed whole food',
    });
  } else if (input.novaGroup === 3) {
    score -= 6;
    breakdown.push({
      factor: 'NOVA 3 (Processed)',
      points: -6,
      detail: 'Processed food with added culinary ingredients',
    });
  } else if (input.novaGroup === 4) {
    score -= 16;
    breakdown.push({
      factor: 'NOVA 4 (Ultra-Processed)',
      points: -16,
      detail: 'Ultra-processed formulation with industrial additives',
    });
  }

  const n = input.per100g;

  // 3. Sugar thresholds per 100g
  if (n.sugar !== null) {
    if (n.sugar > 22.5) {
      score -= 16;
      breakdown.push({
        factor: 'Very High Sugar',
        points: -16,
        detail: `${n.sugar}g sugar per 100g (> 22.5g threshold)`,
      });
    } else if (n.sugar > 12) {
      score -= 10;
      breakdown.push({
        factor: 'High Sugar',
        points: -10,
        detail: `${n.sugar}g sugar per 100g (> 12g threshold)`,
      });
    } else if (n.sugar > 5) {
      score -= 4;
      breakdown.push({
        factor: 'Moderate Sugar',
        points: -4,
        detail: `${n.sugar}g sugar per 100g`,
      });
    } else if (n.sugar <= 2) {
      score += 4;
      breakdown.push({
        factor: 'Low Sugar',
        points: 4,
        detail: `Only ${n.sugar}g sugar per 100g`,
      });
    }
  }

  // 4. Saturated Fat thresholds per 100g
  if (n.saturatedFat !== null) {
    if (n.saturatedFat > 5) {
      score -= 12;
      breakdown.push({
        factor: 'High Saturated Fat',
        points: -12,
        detail: `${n.saturatedFat}g saturated fat per 100g (> 5g)`,
      });
    } else if (n.saturatedFat > 1.5) {
      score -= 5;
      breakdown.push({
        factor: 'Moderate Saturated Fat',
        points: -5,
        detail: `${n.saturatedFat}g saturated fat per 100g`,
      });
    }
  }

  // 5. Sodium thresholds per 100g
  if (n.sodiumMg !== null) {
    if (n.sodiumMg > 600) {
      score -= 12;
      breakdown.push({
        factor: 'High Sodium',
        points: -12,
        detail: `${n.sodiumMg}mg sodium per 100g (> 600mg)`,
      });
    } else if (n.sodiumMg > 300) {
      score -= 5;
      breakdown.push({
        factor: 'Moderate Sodium',
        points: -5,
        detail: `${n.sodiumMg}mg sodium per 100g`,
      });
    }
  }

  // 6. Protein & Fiber bonuses per 100g
  if (n.protein !== null) {
    if (n.protein >= 15) {
      score += 10;
      breakdown.push({
        factor: 'High Protein',
        points: 10,
        detail: `${n.protein}g protein per 100g`,
      });
    } else if (n.protein >= 8) {
      score += 6;
      breakdown.push({
        factor: 'Good Protein',
        points: 6,
        detail: `${n.protein}g protein per 100g`,
      });
    } else if (n.protein >= 4) {
      score += 3;
      breakdown.push({
        factor: 'Moderate Protein',
        points: 3,
        detail: `${n.protein}g protein per 100g`,
      });
    }
  }

  if (n.fiber !== null) {
    if (n.fiber >= 6) {
      score += 8;
      breakdown.push({
        factor: 'High Fiber',
        points: 8,
        detail: `${n.fiber}g fiber per 100g`,
      });
    } else if (n.fiber >= 3) {
      score += 4;
      breakdown.push({
        factor: 'Source of Fiber',
        points: 4,
        detail: `${n.fiber}g fiber per 100g`,
      });
    }
  }

  const clamped = Math.min(Math.max(Math.round(score), 1), 100);
  const verdict: DeterministicScoreResult['verdict'] =
    clamped >= 80
      ? 'excellent'
      : clamped >= 65
        ? 'good'
        : clamped >= 45
          ? 'moderate'
          : clamped >= 25
            ? 'limit'
            : 'avoid';

  return { score: clamped, verdict, breakdown };
}
