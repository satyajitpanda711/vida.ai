import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyApiFailure } from './api-error.ts';
import { CreateFoodLogSchema, SubmitManualProductSchema } from './schemas.ts';

test('classifyApiFailure handles all infrastructure & AI failure kinds', () => {
  assert.equal(classifyApiFailure({ isTimeout: true }).kind, 'timeout');
  assert.equal(classifyApiFailure({ isNetwork: true }).kind, 'network');
  assert.equal(classifyApiFailure({ status: 429 }).kind, 'rate_limit');
  assert.equal(classifyApiFailure({ status: 422, error: 'Zod validation failed' }).kind, 'invalid_ai');
  assert.equal(classifyApiFailure({ status: 503, error: 'Mongo ECONNREFUSED' }).kind, 'database');
  assert.equal(classifyApiFailure({ status: 404 }).kind, 'not_found');
  assert.equal(classifyApiFailure({ status: 500 }).kind, 'server');
});

test('CreateFoodLogSchema accepts idempotencyKey for duplicate prevention on retries', () => {
  const parsed = CreateFoodLogSchema.parse({
    productName: 'Dal Tadka',
    mealType: 'lunch',
    servings: 1,
    idempotencyKey: '11111111-2222-3333-4444-555555555555',
    nutrients: { calories: 220, protein: 11 },
  });
  assert.equal(parsed.idempotencyKey, '11111111-2222-3333-4444-555555555555');
});

test('SubmitManualProductSchema preserves null for unknown nutrients without inventing zero', () => {
  const parsed = SubmitManualProductSchema.parse({
    name: 'Local Roasted Chana',
    servingSize: '100 g',
    nutrients: {
      calories: 360,
      protein: 19,
      sugar: null,
      sodiumMg: null,
    },
  });
  assert.equal(parsed.nutrients.calories, 360);
  assert.equal(parsed.nutrients.sugar, null);
  assert.equal(parsed.nutrients.sodiumMg, null);
});
