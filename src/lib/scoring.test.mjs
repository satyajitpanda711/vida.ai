import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeDeterministicHealthScore } from './scoring.ts';

describe('computeDeterministicHealthScore', () => {
  it('scores an unprocessed high-fiber, high-protein Nutri-Score A food as excellent', () => {
    const result = computeDeterministicHealthScore({
      nutriScore: 'a',
      novaGroup: 1,
      per100g: {
        calories: 350,
        protein: 16,
        carbs: 55,
        sugar: 1.5,
        fat: 4,
        saturatedFat: 0.8,
        fiber: 7,
        sodiumMg: 10,
      },
    });

    assert.equal(result.verdict, 'excellent');
    assert.ok(result.score >= 80 && result.score <= 100);
    assert.ok(result.breakdown.some((b) => b.factor.includes('NOVA 1')));
    assert.ok(result.breakdown.some((b) => b.factor.includes('High Protein')));
  });

  it('penalizes ultra-processed high-sugar, high-saturated-fat spreads accurately', () => {
    const result = computeDeterministicHealthScore({
      nutriScore: 'e',
      novaGroup: 4,
      per100g: {
        calories: 539,
        protein: 6.3,
        carbs: 57.5,
        sugar: 56.3,
        fat: 30.9,
        saturatedFat: 10.6,
        fiber: 0,
        sodiumMg: 42,
      },
    });

    assert.equal(result.verdict, 'avoid');
    assert.ok(result.score >= 1 && result.score < 25);
    assert.ok(result.breakdown.some((b) => b.factor === 'Very High Sugar' && b.points === -16));
    assert.ok(result.breakdown.some((b) => b.factor === 'High Saturated Fat' && b.points === -12));
  });

  it('uses neutral baseline (64) when Nutri-Score is null and clamps between 1 and 100', () => {
    const result = computeDeterministicHealthScore({
      nutriScore: null,
      novaGroup: null,
      per100g: {
        calories: 200,
        protein: null,
        carbs: null,
        sugar: null,
        fat: null,
        saturatedFat: null,
        fiber: null,
        sodiumMg: null,
      },
    });

    assert.equal(result.score, 64);
    assert.equal(result.verdict, 'moderate');
  });
});
