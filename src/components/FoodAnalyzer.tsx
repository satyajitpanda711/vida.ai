'use client';

import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  Check,
  Edit3,
  ExternalLink,
  Flame,
  Leaf,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { buildGoogleSearchUrl, formatCacheTimestamp } from '@/lib/verify-links';
import { classifyApiFailure, type ClassifiedFailure } from '@/lib/api-error';
import { AnalysisConfidenceIndicator } from '@/components/fallbacks/AnalysisConfidenceIndicator';
import { FoodAnalysisFailure } from '@/components/fallbacks/FoodAnalysisFailure';
import {
  ManualNutritionEntry,
  type ManualNutritionPayload,
} from '@/components/fallbacks/ManualNutritionEntry';
import type { FoodAnalysis } from '@/lib/schemas';

export interface EditableFoodAnalysis extends FoodAnalysis {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  idempotencyKey?: string;
  provenance?: 'ai_estimated' | 'user_entered';
}

export const LATEST_ANALYSIS_KEY = 'vida_latest_analysis';

interface FoodAnalyzerProps {
  goal?: 'lose' | 'gain' | 'eat_healthier' | 'maintain';
  onLogMeal?: (analysis: EditableFoodAnalysis) => Promise<void> | void;
  onSkipLogging?: () => void;
  logButtonLabel?: string;
  showSkipButton?: boolean;
  onAnalysisReady?: (analysis: FoodAnalysis | null) => void;
  onAnalysisComplete?: (analysis: FoodAnalysis) => void;
  initialAnalysis?: FoodAnalysis | null;
}

const SAMPLE_PROMPTS = [
  '2 butter rotis, 1 bowl dal tadka & cucumber salad',
  'Masala oats cooked with 200ml toned milk',
  'Paneer bhurji (150g) with 2 phulkas',
  '1 banana, 2 boiled eggs & black coffee',
];

export function FoodAnalyzer({
  goal,
  onLogMeal,
  onSkipLogging,
  logButtonLabel = 'Add to my food journal',
  showSkipButton = false,
  onAnalysisReady,
  onAnalysisComplete,
  initialAnalysis = null,
}: FoodAnalyzerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const descInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [description, setDescription] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState<string>('');
  const [ocrRunning, setOcrRunning] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [failure, setFailure] = useState<ClassifiedFailure | null>(null);
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [hasUserEdits, setHasUserEdits] = useState(false);
  const [analysis, setAnalysis] = useState<EditableFoodAnalysis | null>(() =>
    initialAnalysis
      ? {
          ...initialAnalysis,
          mealType: inferDefaultMealType(),
          idempotencyKey:
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `meal-${Date.now()}`,
          provenance: 'ai_estimated',
        }
      : null
  );
  const [baseAnalysis, setBaseAnalysis] = useState<FoodAnalysis | null>(initialAnalysis);

  const [scale, setScale] = useState<number>(1);
  const [oilLevel, setOilLevel] = useState<'light' | 'normal' | 'rich'>('normal');
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [cacheMeta, setCacheMeta] = useState<{
    cached: boolean;
    cachedAt?: string;
  } | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);
    setFailure(null);

    if (!description.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const looksGeneric =
        /^(img|image|photo|pic|download|screenshot|whatsapp|pxl|dsc)\b/i.test(cleanName) ||
        cleanName.length < 3;
      if (!looksGeneric) {
        setDescription(cleanName);
      }
    }

    // Run client-side OCR only to capture nutrition labels or menu text (skip noisy blog watermarks)
    setOcrRunning(true);
    try {
      const Tesseract = await import('tesseract.js');
      const result = await Tesseract.recognize(file, 'eng');
      const extracted = result.data?.text?.trim() ?? '';
      const looksLikeNutritionLabel =
        /\b(calories|kcal|protein|carb|fat|sugar|sodium|serving|ingredients|nutrition)\b/i.test(
          extracted
        );
      if (extracted.length >= 12 && looksLikeNutritionLabel) {
        setOcrText(extracted.slice(0, 3500));
      } else {
        setOcrText('');
      }
    } catch {
      // OCR is optional for food photos; ignore if it yields nothing
    } finally {
      setOcrRunning(false);
    }
  }

  async function runAnalysis(customDescription?: string, forceRefresh = false) {
    const targetDesc = (customDescription ?? description).trim();
    if (targetDesc.length < 2 && ocrText.trim().length < 8) {
      setFailure(
        classifyApiFailure({
          error: 'Describe what is on your plate or upload a clear food/label photo.',
        })
      );
      return;
    }

    setAnalyzing(true);
    setFailure(null);
    setEditing(false);
    setHasUserEdits(false);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);

    try {
      const res = await fetch('/api/analyze/meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          description: targetDesc || 'Food from uploaded photo',
          goal,
          ocrText: ocrText.trim() || undefined,
          force: forceRefresh || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.data?.analysis) {
        setFailure(
          classifyApiFailure({
            status: res.status,
            error:
              json.error?.message ||
              'Could not analyze this meal. Try adding a bit more detail.',
          })
        );
        return;
      }

      const data: FoodAnalysis = json.data.analysis;
      setCacheMeta({
        cached: Boolean(json.data.cached),
        cachedAt: typeof json.data.cachedAt === 'string' ? json.data.cachedAt : undefined,
      });
      try {
        sessionStorage.setItem(LATEST_ANALYSIS_KEY, JSON.stringify(data));
      } catch {
        // ignore storage errors
      }
      if (onAnalysisComplete) {
        onAnalysisComplete(data);
        return;
      }
      setBaseAnalysis(data);
      setScale(1);
      setOilLevel('normal');
      const editable: EditableFoodAnalysis = {
        ...data,
        mealType: inferDefaultMealType(),
        idempotencyKey:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `meal-${Date.now()}`,
        provenance: 'ai_estimated',
      };
      setAnalysis(editable);
      onAnalysisReady?.(data);
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setFailure(
        classifyApiFailure({
          isTimeout,
          isNetwork: !isTimeout,
          error: err instanceof Error ? err.message : undefined,
        })
      );
    } finally {
      clearTimeout(timeoutId);
      setAnalyzing(false);
    }
  }

  async function handleManualFallbackSubmit(payload: ManualNutritionPayload) {
    if (!onLogMeal) return;
    const manualAnalysis: EditableFoodAnalysis = {
      mealTitle: payload.name,
      portionLabel: payload.servingLabel,
      confidence: 'high',
      assumptions: 'Manually entered by user.',
      identifiedItems: [
        {
          name: payload.name,
          servingSize: payload.servingLabel,
          calories: payload.calories ?? 0,
          protein: payload.protein ?? 0,
          carbs: payload.carbs ?? 0,
          fat: payload.fat ?? 0,
        },
      ],
      nutrients: {
        calories: payload.calories ?? 0,
        protein: payload.protein ?? 0,
        carbs: payload.carbs ?? 0,
        sugar: payload.sugar ?? 0,
        fat: payload.fat ?? 0,
        fiber: payload.fiber ?? 0,
        sodiumMg: payload.sodiumMg ?? 0,
      },
      ingredients: [
        {
          name: payload.name,
          role: 'Manual entry',
          whatItDoes: 'Values entered directly by you.',
          impact: 'neutral',
        },
      ],
      improvements: ['Review daily protein and fiber balance in your Journal.'],
      mealType: inferDefaultMealType(),
      idempotencyKey:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `manual-${Date.now()}`,
      provenance: 'user_entered',
    };
    await onLogMeal(manualAnalysis);
  }

  function applyAdjustments(
    nextScale: number,
    nextOil: 'light' | 'normal' | 'rich' = oilLevel
  ) {
    if (!baseAnalysis || !analysis) return;
    setScale(nextScale);
    setOilLevel(nextOil);
    const oilFatDelta = nextOil === 'light' ? -5 : nextOil === 'rich' ? 8 : 0;
    const round1 = (n: number) => Math.round(n * 10) / 10;
    const adjustedFat = Math.max(0, round1(baseAnalysis.nutrients.fat * nextScale + oilFatDelta * nextScale));
    const baseFatScaled = baseAnalysis.nutrients.fat * nextScale;
    const calDelta = Math.round((adjustedFat - baseFatScaled) * 9);
    const oilSuffix = nextOil === 'normal' ? '' : ` · ${nextOil} oil`;
    setAnalysis({
      ...analysis,
      portionLabel:
        nextScale === 1
          ? `${baseAnalysis.portionLabel}${oilSuffix}`
          : `${baseAnalysis.portionLabel} (${nextScale}x${oilSuffix})`,
      nutrients: {
        calories: Math.max(0, Math.round(baseAnalysis.nutrients.calories * nextScale + calDelta)),
        protein: round1(baseAnalysis.nutrients.protein * nextScale),
        carbs: round1(baseAnalysis.nutrients.carbs * nextScale),
        sugar: round1(baseAnalysis.nutrients.sugar * nextScale),
        fat: adjustedFat,
        fiber: round1(baseAnalysis.nutrients.fiber * nextScale),
        sodiumMg: Math.round(baseAnalysis.nutrients.sodiumMg * nextScale),
      },
    });
  }

  function resetAnalyzer() {
    setAnalysis(null);
    setBaseAnalysis(null);
    setEditing(false);
    setHasUserEdits(false);
    setFailure(null);
    setShowManualFallback(false);
    onAnalysisReady?.(null);
  }

  async function handleConfirmLog() {
    if (!analysis || !onLogMeal || logging) return;
    setLogging(true);
    try {
      await onLogMeal({
        ...analysis,
        provenance: hasUserEdits ? 'user_entered' : analysis.provenance ?? 'ai_estimated',
      });
    } finally {
      setLogging(false);
    }
  }

  if (analysis) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        style={styles.resultWrap}
      >
        {/* Header & Transparency Badges */}
        <div style={styles.resultHeader}>
          <div>
            <div style={styles.badgeRow}>
              <AnalysisConfidenceIndicator
                provenance={hasUserEdits ? 'user_entered' : analysis.provenance ?? 'ai_estimated'}
                confidence={hasUserEdits ? undefined : analysis.confidence}
              />
            </div>
            {editing ? (
              <input
                type="text"
                value={analysis.mealTitle}
                onChange={(e) => {
                  setHasUserEdits(true);
                  setAnalysis({ ...analysis, mealTitle: e.target.value });
                }}
                style={styles.inlineTitleInput}
              />
            ) : (
              <h3 style={styles.resultTitle}>{analysis.mealTitle}</h3>
            )}
            <div style={styles.portionText}>
              Portion: {analysis.portionLabel}
              {cacheMeta?.cachedAt ? (
                <span>
                  {' · '}
                  {cacheMeta.cached ? 'Cached' : 'Analyzed'} {formatCacheTimestamp(cacheMeta.cachedAt)}
                </span>
              ) : null}
            </div>
          </div>

          <div style={styles.headerActions}>
            <a
              href={buildGoogleSearchUrl(`${analysis.mealTitle} nutrition calories`)}
              target="_blank"
              rel="noopener noreferrer"
              style={{ ...styles.iconBtn, textDecoration: 'none' }}
              title="Verify nutrition info on Google"
            >
              <ExternalLink size={14} />
              <span>Google</span>
            </a>
            {cacheMeta?.cached && (
              <button
                type="button"
                onClick={() => void runAnalysis(undefined, true)}
                disabled={analyzing}
                style={styles.iconBtn}
                title="Bypass cache and run fresh AI analysis"
              >
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              style={styles.iconBtn}
            >
              <Edit3 size={14} />
              <span>{editing ? 'Done' : 'Correct'}</span>
            </button>
            <button type="button" onClick={resetAnalyzer} style={styles.iconBtn}>
              <RotateCcw size={14} />
              <span>Re-analyze</span>
            </button>
          </div>
        </div>

        {/* Portion & Oil Adjuster */}
        <div style={styles.scaleRow}>
          <span style={styles.scaleLabel}>Serving:</span>
          {[0.5, 1, 1.5, 2].map((mult) => (
            <button
              key={mult}
              type="button"
              onClick={() => applyAdjustments(mult, oilLevel)}
              style={{
                ...styles.scaleChip,
                ...(scale === mult ? styles.scaleChipActive : {}),
              }}
            >
              {mult}x
            </button>
          ))}
          <span style={{ ...styles.scaleLabel, marginLeft: 8 }}>Oil:</span>
          {(['light', 'normal', 'rich'] as const).map((oil) => (
            <button
              key={oil}
              type="button"
              onClick={() => applyAdjustments(scale, oil)}
              style={{
                ...styles.scaleChip,
                textTransform: 'capitalize',
                ...(oilLevel === oil ? styles.scaleChipActive : {}),
              }}
            >
              {oil}
            </button>
          ))}
        </div>

        {/* Calories & Macros Grid */}
        <div style={styles.macroGrid}>
          <MacroStat
            label="Calories"
            value={analysis.nutrients.calories}
            unit="kcal"
            subtext={
              analysis.provenance !== 'user_entered'
                ? `~${Math.round(analysis.nutrients.calories * 0.9)}–${Math.round(analysis.nutrients.calories * 1.1)} kcal range`
                : undefined
            }
            editing={editing}
            highlight
            onChange={(v) =>
              setAnalysis({
                ...analysis,
                nutrients: { ...analysis.nutrients, calories: v },
              })
            }
          />
          <MacroStat
            label="Protein"
            value={analysis.nutrients.protein}
            unit="g"
            editing={editing}
            onChange={(v) =>
              setAnalysis({
                ...analysis,
                nutrients: { ...analysis.nutrients, protein: v },
              })
            }
          />
          <MacroStat
            label="Carbs"
            value={analysis.nutrients.carbs}
            unit="g"
            editing={editing}
            onChange={(v) =>
              setAnalysis({
                ...analysis,
                nutrients: { ...analysis.nutrients, carbs: v },
              })
            }
          />
          <MacroStat
            label="Fat"
            value={analysis.nutrients.fat}
            unit="g"
            editing={editing}
            onChange={(v) =>
              setAnalysis({
                ...analysis,
                nutrients: { ...analysis.nutrients, fat: v },
              })
            }
          />
        </div>

        <div style={styles.microRow}>
          <span>Fiber: <strong>{analysis.nutrients.fiber}g</strong></span>
          <span>Sugar: <strong>{analysis.nutrients.sugar}g</strong></span>
          <span>Sodium: <strong>{analysis.nutrients.sodiumMg}mg</strong></span>
        </div>

        {/* Identified Items */}
        <div style={styles.sectionBox}>
          <div style={styles.sectionHeading}>Identified food items</div>
          <div style={styles.itemsList}>
            {analysis.identifiedItems.map((item, idx) => (
              <div key={`${item.name}-${idx}`} style={styles.itemRow}>
                <div>
                  <div style={styles.itemName}>{item.name}</div>
                  <div style={styles.itemServing}>{item.servingSize}</div>
                </div>
                <div style={styles.itemMacros}>
                  <strong>{Math.round(item.calories * scale)} kcal</strong> · P{' '}
                  {Math.round(item.protein * scale)}g · C {Math.round(item.carbs * scale)}g · F{' '}
                  {Math.round(item.fat * scale)}g
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ingredient Intelligence */}
        <div style={styles.sectionBox}>
          <div style={styles.sectionHeading}>
            <Leaf size={14} color="#2E6A38" />
            <span>What&apos;s in your food &amp; what it does</span>
          </div>
          <div style={styles.ingredientGrid}>
            {analysis.ingredients.map((ing, idx) => (
              <div key={`${ing.name}-${idx}`} style={styles.ingredientCard}>
                <div style={styles.ingredientTop}>
                  <span style={styles.ingredientName}>{ing.name}</span>
                  <span style={impactPillStyle(ing.impact)}>{ing.impact}</span>
                </div>
                <div style={styles.ingredientRole}>{ing.role}</div>
                <p style={styles.ingredientDesc}>{ing.whatItDoes}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Supportive Improvements */}
        <div style={styles.improveBox}>
          <div style={styles.sectionHeading}>
            <Flame size={14} color="#1B3A29" />
            <span>Ways to make this even better</span>
          </div>
          <ul style={styles.improveList}>
            {analysis.improvements.map((tip, idx) => (
              <li key={idx} style={styles.improveItem}>
                {tip}
              </li>
            ))}
          </ul>
        </div>

        {/* Assumptions */}
        <div style={styles.assumptionsNote}>
          <strong>How this was estimated:</strong> {analysis.assumptions}
        </div>

        {/* Meal Type + Log CTA */}
        <div style={styles.footerActions}>
          {onLogMeal && (
            <div style={styles.logRow}>
              <select
                value={analysis.mealType}
                onChange={(e) =>
                  setAnalysis({
                    ...analysis,
                    mealType: e.target.value as EditableFoodAnalysis['mealType'],
                  })
                }
                style={styles.mealSelect}
                aria-label="Meal type"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
              <button
                type="button"
                disabled={logging}
                onClick={() => void handleConfirmLog()}
                style={styles.primaryBtn}
              >
                {logging ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check size={15} />
                    <span>{logButtonLabel}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {showSkipButton && onSkipLogging && (
            <button type="button" onClick={onSkipLogging} style={styles.skipBtn}>
              Skip logging for now
            </button>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <div style={styles.inputWrap}>
      {/* Photo Upload Dropzone */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFileChange(e)}
        style={{ display: 'none' }}
      />

      <div
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
        }}
        style={styles.uploadBox}
      >
        {imagePreview ? (
          <div style={styles.previewRow}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imagePreview} alt="Uploaded food" style={styles.previewImg} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: '#18181B' }}>
                Photo added
              </div>
              <div style={{ fontSize: 12, color: '#52525B', marginTop: 2 }}>
                {ocrRunning
                  ? 'Checking photo for nutrition label text...'
                  : ocrText
                    ? 'Nutrition label text detected — add a quick description below if needed.'
                    : 'No nutrition label detected. Describe the dish below (e.g. "200g paneer tikka") — cooked meal photos are not visually scanned.'}
              </div>
            </div>
            <Upload size={16} color="#2E6A38" />
          </div>
        ) : (
          <div style={styles.uploadEmpty}>
            <div style={styles.cameraCircle}>
              <Camera size={20} color="#1B3A29" />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#18181B' }}>
                Take a photo or upload a food image
              </div>
              <div style={{ fontSize: 12.5, color: '#52525B', marginTop: 2 }}>
                Works with meals or packaged nutrition labels
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Text Description */}
      <div>
        <label htmlFor="vida-food-desc" style={styles.inputLabel}>
          What&apos;s on your plate?
        </label>
        <textarea
          ref={descInputRef}
          id="vida-food-desc"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. 2 rotis, 1 bowl rajma, cucumber salad, and 1 tsp ghee"
          style={styles.textarea}
        />
      </div>

      {/* Quick Samples */}
      <div style={styles.sampleWrap}>
        <span style={{ fontSize: 12, color: '#71717A', fontWeight: 500 }}>Try an example:</span>
        <div style={styles.sampleChips}>
          {SAMPLE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setDescription(prompt)}
              style={styles.sampleChip}
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {failure && (
        <FoodAnalysisFailure
          failure={failure}
          retrying={analyzing}
          onRetry={() => void runAnalysis()}
          onUploadAnotherPhoto={() => fileInputRef.current?.click()}
          onFocusDescription={() => descInputRef.current?.focus()}
          onSwitchToManual={() => setShowManualFallback((v) => !v)}
        />
      )}

      {showManualFallback && (
        <ManualNutritionEntry
          initialName={description.trim()}
          submitLabel="Log Manual Entry"
          onSubmit={handleManualFallbackSubmit}
          onCancel={() => setShowManualFallback(false)}
        />
      )}

      <button
        type="button"
        disabled={analyzing}
        onClick={() => void runAnalysis()}
        style={styles.primaryBtnFull}
      >
        {analyzing ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            <span>Analyzing ingredients &amp; nutrition...</span>
          </>
        ) : (
          <>
            <Sparkles size={16} />
            <span>Analyze my food</span>
          </>
        )}
      </button>
    </div>
  );
}

function MacroStat({
  label,
  value,
  unit,
  subtext,
  editing,
  highlight,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  subtext?: string;
  editing: boolean;
  highlight?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <div
      style={{
        ...styles.macroCard,
        ...(highlight ? { background: '#EEF6E8', borderColor: '#CFE3C6' } : {}),
      }}
    >
      <div style={styles.macroLabel}>{label}</div>
      {editing ? (
        <input
          type="number"
          min={0}
          step="any"
          value={value}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          style={styles.macroInput}
        />
      ) : (
        <>
          <div style={styles.macroValue}>
            {value}
            <span style={styles.macroUnit}> {unit}</span>
          </div>
          {subtext ? (
            <div style={{ fontSize: 11, color: '#6E6E6B', marginTop: 2 }}>
              {subtext}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function inferDefaultMealType(): EditableFoodAnalysis['mealType'] {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'snack';
  return 'dinner';
}

function impactPillStyle(impact: 'positive' | 'neutral' | 'caution'): React.CSSProperties {
  const palette =
    impact === 'positive'
      ? { bg: '#283D16', color: '#FFFFFF' }
      : impact === 'caution'
        ? { bg: '#8C5A00', color: '#FFFFFF' }
        : { bg: '#E8E8E5', color: '#111111' };
  return {
    fontSize: 10.5,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    padding: '2px 8px',
    borderRadius: 0,
    background: palette.bg,
    color: palette.color,
  };
}

const styles: Record<string, React.CSSProperties> = {
  inputWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  uploadBox: {
    border: '1px dashed #111111',
    background: '#F5F5F3',
    borderRadius: 0,
    padding: '16px 20px',
    cursor: 'pointer',
  },
  uploadEmpty: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
  },
  cameraCircle: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    background: '#FFFFFF',
    border: '1px solid #D4D4D0',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
  },
  previewRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  previewImg: {
    width: 56,
    height: 56,
    borderRadius: 9999,
    objectFit: 'cover',
    border: '1px solid #D4D4D0',
  },
  inputLabel: {
    display: 'block',
    fontSize: 13,
    fontWeight: 500,
    color: '#111111',
    marginBottom: 6,
  },
  textarea: {
    width: '100%',
    borderRadius: 0,
    border: '1px solid #D4D4D0',
    padding: '12px 14px',
    fontSize: 14,
    fontFamily: 'inherit',
    resize: 'vertical',
    background: '#FFFFFF',
    color: '#111111',
  },
  sampleWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  sampleChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  sampleChip: {
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    color: '#111111',
    borderRadius: 0,
    padding: '6px 12px',
    fontSize: 12,
    cursor: 'pointer',
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: '#FDF2F2',
    color: '#BA1A1A',
    border: '1px solid #BA1A1A',
    borderRadius: 0,
    padding: '10px 12px',
    fontSize: 13,
  },
  primaryBtnFull: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    padding: '14px 24px',
    borderRadius: 0,
    border: 'none',
    background: '#111111',
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  resultWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  resultHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    flexWrap: 'wrap',
    paddingBottom: 14,
    borderBottom: '1px solid #D4D4D0',
  },
  badgeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  estimateBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 10.5,
    fontWeight: 600,
    letterSpacing: '0.04em',
    padding: '3px 8px',
    borderRadius: 0,
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    color: '#111111',
  },
  resultTitle: {
    margin: 0,
    fontSize: 24,
    fontWeight: 400,
    letterSpacing: '-0.02em',
    color: '#111111',
  },
  inlineTitleInput: {
    fontSize: 18,
    fontWeight: 500,
    padding: '6px 10px',
    borderRadius: 0,
    border: '1px solid #111111',
    width: '100%',
  },
  portionText: {
    fontSize: 12.5,
    color: '#6E6E6B',
    marginTop: 4,
  },
  headerActions: {
    display: 'flex',
    gap: 8,
  },
  iconBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '7px 12px',
    borderRadius: 0,
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    color: '#111111',
  },
  scaleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  scaleLabel: {
    fontSize: 12.5,
    color: '#6E6E6B',
    fontWeight: 500,
  },
  scaleChip: {
    width: 40,
    height: 36,
    borderRadius: 9999,
    border: '1px solid #D4D4D0',
    background: '#E8E8E5',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    color: '#111111',
  },
  scaleChipActive: {
    background: '#111111',
    color: '#FFFFFF',
    borderColor: '#111111',
  },
  macroGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: 12,
  },
  macroCard: {
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    borderRadius: 0,
    padding: '12px 14px',
  },
  macroLabel: {
    fontSize: 11.5,
    color: '#6E6E6B',
    fontWeight: 500,
  },
  macroValue: {
    fontSize: 18,
    fontWeight: 600,
    color: '#111111',
    marginTop: 4,
    fontFamily: 'var(--font-spline-mono), monospace',
    fontVariantNumeric: 'tabular-nums',
  },
  macroUnit: {
    fontSize: 11.5,
    fontWeight: 400,
    color: '#6E6E6B',
  },
  macroInput: {
    width: '100%',
    marginTop: 4,
    padding: '4px 6px',
    borderRadius: 0,
    border: '1px solid #111111',
    fontSize: 14,
    fontWeight: 600,
  },
  microRow: {
    display: 'flex',
    gap: 16,
    flexWrap: 'wrap',
    fontSize: 12.5,
    color: '#6E6E6B',
    padding: '4px 0',
  },
  sectionBox: {
    border: '1px solid #D4D4D0',
    borderRadius: 0,
    padding: 16,
    background: '#FFFFFF',
  },
  sectionHeading: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13.5,
    fontWeight: 600,
    color: '#111111',
    marginBottom: 10,
  },
  itemsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  itemRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    paddingBottom: 8,
    borderBottom: '1px solid #E8E8E5',
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: 500,
    color: '#111111',
  },
  itemServing: {
    fontSize: 12,
    color: '#6E6E6B',
  },
  itemMacros: {
    fontSize: 12,
    color: '#111111',
    fontFamily: 'var(--font-spline-mono), monospace',
    fontVariantNumeric: 'tabular-nums',
  },
  ingredientGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 12,
  },
  ingredientCard: {
    border: '1px solid #D4D4D0',
    borderRadius: 0,
    padding: 14,
    background: '#F5F5F3',
  },
  ingredientTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  ingredientName: {
    fontSize: 13.5,
    fontWeight: 600,
    color: '#111111',
  },
  ingredientRole: {
    fontSize: 11.5,
    fontWeight: 600,
    color: '#283D16',
    marginTop: 4,
  },
  ingredientDesc: {
    margin: '6px 0 0',
    fontSize: 12.5,
    color: '#6E6E6B',
    lineHeight: 1.45,
  },
  improveBox: {
    border: '1px solid #283D16',
    borderRadius: 0,
    padding: 16,
    background: '#F5F5F3',
  },
  improveList: {
    margin: 0,
    paddingLeft: 18,
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  improveItem: {
    fontSize: 13,
    color: '#111111',
    lineHeight: 1.45,
  },
  assumptionsNote: {
    fontSize: 12,
    color: '#6E6E6B',
    lineHeight: 1.45,
  },
  footerActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginTop: 4,
  },
  logRow: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
  },
  mealSelect: {
    borderRadius: 0,
    border: '1px solid #D4D4D0',
    padding: '12px 14px',
    fontSize: 13.5,
    background: '#FFFFFF',
    color: '#111111',
  },
  primaryBtn: {
    flex: 1,
    minWidth: 190,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    padding: '14px 20px',
    borderRadius: 0,
    border: 'none',
    background: '#111111',
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  skipBtn: {
    alignSelf: 'center',
    background: 'transparent',
    border: 'none',
    color: '#6E6E6B',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    padding: '6px 10px',
  },
};
