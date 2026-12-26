'use client';

import React, { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { AnalysisConfidenceIndicator } from '@/components/fallbacks/AnalysisConfidenceIndicator';

export interface ManualNutritionPayload {
  name: string;
  brand?: string;
  servingLabel: string;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  sugar: number | null;
  fat: number | null;
  fiber: number | null;
  sodiumMg: number | null;
  ingredientsText?: string;
}

interface ManualNutritionEntryProps {
  initialName?: string;
  initialBrand?: string;
  initialServing?: string;
  initialValues?: Partial<ManualNutritionPayload>;
  submitLabel?: string;
  onSubmit: (payload: ManualNutritionPayload) => Promise<void> | void;
  onCancel?: () => void;
  showIngredientsField?: boolean;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function ManualNutritionEntry({
  initialName = '',
  initialBrand = '',
  initialServing = '1 serving',
  initialValues,
  submitLabel = 'Save Nutrition Entry',
  onSubmit,
  onCancel,
  showIngredientsField = false,
}: ManualNutritionEntryProps) {
  const [name, setName] = useState(initialValues?.name ?? initialName);
  const [brand, setBrand] = useState(initialValues?.brand ?? initialBrand);
  const [servingLabel, setServingLabel] = useState(
    initialValues?.servingLabel ?? initialServing
  );
  const [calories, setCalories] = useState(
    initialValues?.calories !== undefined && initialValues?.calories !== null
      ? String(initialValues.calories)
      : ''
  );
  const [protein, setProtein] = useState(
    initialValues?.protein !== undefined && initialValues?.protein !== null
      ? String(initialValues.protein)
      : ''
  );
  const [carbs, setCarbs] = useState(
    initialValues?.carbs !== undefined && initialValues?.carbs !== null
      ? String(initialValues.carbs)
      : ''
  );
  const [sugar, setSugar] = useState(
    initialValues?.sugar !== undefined && initialValues?.sugar !== null
      ? String(initialValues.sugar)
      : ''
  );
  const [fat, setFat] = useState(
    initialValues?.fat !== undefined && initialValues?.fat !== null
      ? String(initialValues.fat)
      : ''
  );
  const [fiber, setFiber] = useState(
    initialValues?.fiber !== undefined && initialValues?.fiber !== null
      ? String(initialValues.fiber)
      : ''
  );
  const [sodiumMg, setSodiumMg] = useState(
    initialValues?.sodiumMg !== undefined && initialValues?.sodiumMg !== null
      ? String(initialValues.sodiumMg)
      : ''
  );
  const [ingredientsText, setIngredientsText] = useState(
    initialValues?.ingredientsText ?? ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter a food or product name (at least 2 characters).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        brand: brand.trim() || undefined,
        servingLabel: servingLabel.trim() || '1 serving',
        calories: parseOptionalNumber(calories),
        protein: parseOptionalNumber(protein),
        carbs: parseOptionalNumber(carbs),
        sugar: parseOptionalNumber(sugar),
        fat: parseOptionalNumber(fat),
        fiber: parseOptionalNumber(fiber),
        sodiumMg: parseOptionalNumber(sodiumMg),
        ingredientsText: ingredientsText.trim() || undefined,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} style={styles.form}>
      <AnalysisConfidenceIndicator provenance="user_entered" />

      <div style={styles.grid}>
        <label style={styles.field}>
          <span style={styles.label}>Food / Product Name *</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Roasted Chana or Paneer Roll"
            style={styles.input}
          />
        </label>
        <label style={styles.field}>
          <span style={styles.label}>Serving Size</span>
          <input
            type="text"
            value={servingLabel}
            onChange={(e) => setServingLabel(e.target.value)}
            placeholder="e.g. 100 g or 1 bowl"
            style={styles.input}
          />
        </label>
      </div>

      {showIngredientsField && (
        <label style={styles.field}>
          <span style={styles.label}>Brand (optional)</span>
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Brand or homemade"
            style={styles.input}
          />
        </label>
      )}

      <div style={styles.macroGrid}>
        <label style={styles.field}>
          <span style={styles.label}>Calories (kcal)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            placeholder="Unknown"
            style={styles.input}
          />
        </label>
        <label style={styles.field}>
          <span style={styles.label}>Protein (g)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            placeholder="Unknown"
            style={styles.input}
          />
        </label>
        <label style={styles.field}>
          <span style={styles.label}>Carbs (g)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
            placeholder="Unknown"
            style={styles.input}
          />
        </label>
        <label style={styles.field}>
          <span style={styles.label}>Fat (g)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            placeholder="Unknown"
            style={styles.input}
          />
        </label>
        <label style={styles.field}>
          <span style={styles.label}>Sugar (g)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={sugar}
            onChange={(e) => setSugar(e.target.value)}
            placeholder="Unknown"
            style={styles.input}
          />
        </label>
        <label style={styles.field}>
          <span style={styles.label}>Fiber (g)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={fiber}
            onChange={(e) => setFiber(e.target.value)}
            placeholder="Unknown"
            style={styles.input}
          />
        </label>
        <label style={styles.field}>
          <span style={styles.label}>Sodium (mg)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={sodiumMg}
            onChange={(e) => setSodiumMg(e.target.value)}
            placeholder="Unknown"
            style={styles.input}
          />
        </label>
      </div>

      {showIngredientsField && (
        <label style={styles.field}>
          <span style={styles.label}>Ingredients List (optional)</span>
          <textarea
            rows={2}
            value={ingredientsText}
            onChange={(e) => setIngredientsText(e.target.value)}
            placeholder="Comma-separated ingredients from label..."
            style={{ ...styles.input, resize: 'vertical' }}
          />
        </label>
      )}

      <div style={styles.hint}>
        Leave any unknown nutrient blank — Vida.ai will record it as unavailable rather than inventing zero.
      </div>

      {error && <div style={styles.error}>{error}</div>}

      <div style={styles.actions}>
        <button type="submit" disabled={submitting} style={styles.primaryBtn}>
          {submitting ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Check size={14} />
              <span>{submitLabel}</span>
            </>
          )}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} style={styles.cancelBtn}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

const styles: Record<string, React.CSSProperties> = {
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    padding: 16,
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    borderRadius: 0,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 10,
  },
  macroGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
    gap: 10,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: 500,
    color: '#111111',
  },
  input: {
    width: '100%',
    borderRadius: 0,
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    padding: '9px 11px',
    fontSize: 13.5,
    color: '#111111',
  },
  hint: {
    fontSize: 11.5,
    color: '#6E6E6B',
  },
  error: {
    fontSize: 12.5,
    color: '#BA1A1A',
    border: '1px solid #BA1A1A',
    background: '#FDF2F2',
    padding: '8px 10px',
  },
  actions: {
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#111111',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '11px 18px',
    fontSize: 13.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  cancelBtn: {
    background: '#FFFFFF',
    color: '#111111',
    border: '1px solid #D4D4D0',
    borderRadius: 0,
    padding: '11px 16px',
    fontSize: 13.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
};
