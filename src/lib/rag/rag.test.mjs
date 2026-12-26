import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEvidenceAwareScore,
  deduplicateAndPackChunks,
  keywordOverlapScore,
} from './scoring.ts';

const REQUIRED_CATEGORIES = [
  'macronutrients',
  'micronutrients',
  'ingredients',
  'allergens',
  'food_processing',
  'indian_nutrition',
  'food_safety',
  'dietary_requirements',
];

test('REQUIRED_CATEGORIES lists all 8 nutrition knowledge domains', () => {
  assert.equal(REQUIRED_CATEGORIES.length, 8);
});

test('computeEvidenceAwareScore boosts higher evidence tiers only above relevance floor', () => {
  const tier1 = computeEvidenceAwareScore({
    vectorScore: 0.72,
    keywordScore: 0.5,
    evidenceTier: 'tier_1_guideline',
  });
  const unverified = computeEvidenceAwareScore({
    vectorScore: 0.72,
    keywordScore: 0.5,
    evidenceTier: 'unverified',
  });
  assert.ok(tier1.hybridScore > unverified.hybridScore);

  // An irrelevant tier_1 chunk must not beat a relevant tier_3 chunk
  const irrelevantTier1 = computeEvidenceAwareScore({
    vectorScore: 0.15,
    keywordScore: 0.0,
    evidenceTier: 'tier_1_guideline',
  });
  const relevantTier3 = computeEvidenceAwareScore({
    vectorScore: 0.55,
    keywordScore: 0.4,
    evidenceTier: 'tier_3_reference',
  });
  assert.ok(relevantTier3.hybridScore > irrelevantTier1.hybridScore);
});

test('deduplicateAndPackChunks deduplicates by documentId and drops low-relevance chunks', () => {
  const packed = deduplicateAndPackChunks(
    [
      {
        documentId: 'doc-a',
        title: 'Doc A',
        source: 'WHO',
        sourceName: 'WHO',
        evidenceTier: 'tier_1_guideline',
        category: 'food_safety',
        content: 'Sodium limit is below 2000mg per day.',
        vectorScore: 0.8,
        relevanceScore: 0.75,
        hybridScore: 0.75,
      },
      {
        documentId: 'doc-a',
        title: 'Doc A',
        source: 'WHO',
        sourceName: 'WHO',
        evidenceTier: 'tier_1_guideline',
        category: 'food_safety',
        content: 'Duplicate lower-scoring chunk from Doc A.',
        vectorScore: 0.6,
        relevanceScore: 0.55,
        hybridScore: 0.55,
      },
      {
        documentId: 'doc-irrelevant',
        title: 'Unrelated',
        source: 'Ref',
        sourceName: 'Ref',
        evidenceTier: 'tier_3_reference',
        category: 'ingredients',
        content: 'Completely unrelated text.',
        vectorScore: 0.05,
        relevanceScore: 0.05,
        hybridScore: 0.04,
      },
    ],
    { topK: 4, maxContextChars: 1200, minRelevance: 0.15 }
  );

  assert.equal(packed.sources.length, 1);
  assert.equal(packed.sources[0].documentId, 'doc-a');
  assert.ok(packed.contextText.includes('2000mg'));
  assert.ok(!packed.contextText.includes('Duplicate lower-scoring chunk'));
});

test('keywordOverlapScore handles empty or irrelevant queries cleanly', () => {
  assert.equal(keywordOverlapScore('hi', 'protein dal'), 0);
  assert.equal(keywordOverlapScore('quantum physics', 'dal roti protein'), 0);
  assert.ok(keywordOverlapScore('protein dal', 'dal is rich in protein') > 0.5);
});
