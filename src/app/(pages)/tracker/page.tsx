'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Bookmark,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cookie,
  Copy,
  Download,
  Droplet,
  Droplets,
  Flame,
  Info,
  Layers,
  Leaf,
  Moon,
  NotebookPen,
  Plus,
  Scale,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { OCRFailureState } from '@/components/fallbacks/OCRFailureState';
import type { MealEstimate, NutritionLabelParse } from '@/lib/schemas';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

interface FoodLogEntry {
  _id: string;
  barcode: string | null;
  productName: string;
  brand: string;
  mealType: MealType;
  servings: number;
  dataSource?: 'measured_label' | 'database_derived' | 'ai_estimated' | 'manual';
  confidence?: 'high' | 'medium' | 'low' | null;
  nutrientSnapshot: {
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    sugar: number | null;
    fat: number | null;
    fiber: number | null;
  };
}

interface LogsResponse {
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    sugar: number;
    fat: number;
    fiber: number;
  };
  logs: FoodLogEntry[];
}

interface SavedStaple {
  _id: string;
  name: string;
  brand: string;
  portionLabel: string;
  defaultMealType: MealType;
  usageCount: number;
  nutrients: {
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    sugar: number | null;
    fat: number | null;
    saturatedFat: number | null;
    fiber: number | null;
    sodiumMg: number | null;
  };
}

interface MealComboItem {
  _id: string;
  name: string;
  defaultMealType: MealType;
  items: Array<{ name: string; portionLabel: string }>;
  totalNutrients: { calories: number | null; protein: number | null };
}

interface SearchResultItem {
  barcode: string;
  name: string;
  brand: string;
  caloriesPer100g: number | null;
}

const MEAL_SECTIONS: Array<{
  type: MealType;
  label: string;
  timeHint: string;
  bg: string;
  icon: React.ReactNode;
}> = [
  {
    type: 'breakfast',
    label: 'Breakfast',
    timeHint: '9:00 AM',
    bg: '#FFF3D6',
    icon: <Sun size={16} color="#D97706" />,
  },
  {
    type: 'lunch',
    label: 'Lunch',
    timeHint: '1:00 PM',
    bg: '#EBF6E8',
    icon: <Utensils size={16} color="#2E6A38" />,
  },
  {
    type: 'snack',
    label: 'Snack',
    timeHint: '5:00 PM',
    bg: '#FFF1E6',
    icon: <Cookie size={16} color="#EA580C" />,
  },
  {
    type: 'dinner',
    label: 'Dinner',
    timeHint: '8:30 PM',
    bg: '#EFEFFD',
    icon: <Moon size={16} color="#6366F1" />,
  },
];

export default function TrackerPage() {
  const { user, loading, apiFetch } = useAuth();
  const [selectedDate, setSelectedDate] = useState('');
  const [logs, setLogs] = useState<FoodLogEntry[]>([]);
  const [totals, setTotals] = useState({
    calories: 0,
    protein: 0,
    carbs: 0,
    sugar: 0,
    fat: 0,
    fiber: 0,
  });
  const [fetching, setFetching] = useState(false);

  // Hydration, Weight & Notes
  const [waterMl, setWaterMl] = useState(0);
  const [waterGoalMl, setWaterGoalMl] = useState(2500);
  const [latestWeight, setLatestWeight] = useState<number | null>(null);
  const [weightInput, setWeightInput] = useState('');
  const [savingWeight, setSavingWeight] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [editingNote, setEditingNote] = useState(false);

  // Staples & Combos
  const [staples, setStaples] = useState<SavedStaple[]>([]);
  const [combos, setCombos] = useState<MealComboItem[]>([]);
  const [showComboBuilder, setShowComboBuilder] = useState(false);
  const [comboName, setComboName] = useState('');
  const [comboMeal, setComboMeal] = useState<MealType>('breakfast');
  const [selectedStapleIds, setSelectedStapleIds] = useState<string[]>([]);

  // Add Food panel
  const [showAdd, setShowAdd] = useState(false);
  const [mode, setMode] = useState<'ai' | 'ocr' | 'search' | 'custom' | 'barcode'>('ai');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [servings, setServings] = useState(1);

  // Search food state
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);

  // AI Estimator & Label OCR state
  const [aiDescription, setAiDescription] = useState('');
  const [estimating, setEstimating] = useState(false);
  const [aiAssumptions, setAiAssumptions] = useState<string | null>(null);
  const [aiConfidence, setAiConfidence] = useState<string | null>(null);
  const [baseEstimate, setBaseEstimate] = useState<MealEstimate['nutrients'] | null>(null);
  const [portionMult, setPortionMult] = useState<number>(1);
  const [oilTbsp, setOilTbsp] = useState<number>(0);
  const [ocrText, setOcrText] = useState('');
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [ocrIssue, setOcrIssue] = useState<string | null>(null);
  const [ocrExtractedFields, setOcrExtractedFields] = useState<
    Array<{ label: string; value: string }>
  >([]);
  const [ocrMissingFields, setOcrMissingFields] = useState<string[]>([]);
  const ocrInputRef = useRef<HTMLInputElement | null>(null);
  const [logIdempotencyKey, setLogIdempotencyKey] = useState<string>('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setLogIdempotencyKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `log-${Date.now()}`
      );
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Barcode & Custom / Editable Estimate state
  const [barcode, setBarcode] = useState('');
  const [customName, setCustomName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [portionLabel, setPortionLabel] = useState('1 serving');
  const [saveAsStaple, setSaveAsStaple] = useState(false);
  const [customCalories, setCustomCalories] = useState(250);
  const [customProtein, setCustomProtein] = useState(12);
  const [customCarbs, setCustomCarbs] = useState(28);
  const [customSugar, setCustomSugar] = useState(4);
  const [customFat, setCustomFat] = useState(8);
  const [customFiber, setCustomFiber] = useState(3);
  const [customSodiumMg, setCustomSodiumMg] = useState(200);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDate(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    const saved = localStorage.getItem(`vida_note_${selectedDate}`) ?? '';
    setNoteText(saved);
  }, [selectedDate]);

  const loadLogs = useCallback(async () => {
    if (!user || !selectedDate) return;
    setFetching(true);
    const res = await apiFetch<LogsResponse>(`/api/logs?date=${selectedDate}`);
    setFetching(false);
    if (res.ok && res.data) {
      setLogs(res.data.logs);
      setTotals({
        calories: Math.round(res.data.totals.calories),
        protein: Math.round(res.data.totals.protein),
        carbs: Math.round(res.data.totals.carbs),
        sugar: Math.round(res.data.totals.sugar),
        fat: Math.round(res.data.totals.fat),
        fiber: Math.round(res.data.totals.fiber),
      });
    }
  }, [user, selectedDate, apiFetch]);

  const loadWater = useCallback(async () => {
    if (!user || !selectedDate) return;
    const res = await apiFetch<{ totalMl: number; goalMl: number }>(
      `/api/water?date=${selectedDate}`
    );
    if (res.ok && res.data) {
      setWaterMl(res.data.totalMl);
      setWaterGoalMl(res.data.goalMl);
    }
  }, [user, selectedDate, apiFetch]);

  const loadStaplesAndCombos = useCallback(async () => {
    if (!user) return;
    const [sRes, cRes, wRes] = await Promise.all([
      apiFetch<{ staples: SavedStaple[] }>('/api/staples'),
      apiFetch<{ combos: MealComboItem[] }>('/api/combos'),
      apiFetch<{ logs: Array<{ weightKg: number }> }>('/api/weight'),
    ]);
    if (sRes.ok && sRes.data) setStaples(sRes.data.staples);
    if (cRes.ok && cRes.data) setCombos(cRes.data.combos);
    if (wRes.ok && wRes.data && wRes.data.logs.length > 0) {
      setLatestWeight(wRes.data.logs[0].weightKg);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    void loadLogs();
    void loadWater();
  }, [loadLogs, loadWater]);

  useEffect(() => {
    void loadStaplesAndCombos();
  }, [loadStaplesAndCombos]);

  // Real-time debounced food search
  useEffect(() => {
    if (!showAdd || mode !== 'search') return;
    const q = searchText.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await apiFetch<{ results: SearchResultItem[] }>(
        `/api/products/search?q=${encodeURIComponent(q)}`
      );
      setSearching(false);
      if (res.ok && res.data) {
        setSearchResults(res.data.results);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchText, showAdd, mode, apiFetch]);

  function shiftDate(deltaDays: number) {
    if (!selectedDate) return;
    const d = new Date(`${selectedDate}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + deltaDays);
    setSelectedDate(d.toISOString().slice(0, 10));
  }

  function openAddForMeal(meal: MealType) {
    setMealType(meal);
    setShowAdd(true);
    setFormError(null);
  }

  function saveNote() {
    if (selectedDate) {
      localStorage.setItem(`vida_note_${selectedDate}`, noteText);
    }
    setEditingNote(false);
  }

  async function handleAddWater(amountMl: number) {
    const res = await apiFetch('/api/water', {
      method: 'POST',
      body: JSON.stringify({
        amountMl,
        loggedAt: `${selectedDate}T12:00:00.000Z`,
      }),
    });
    if (res.ok) void loadWater();
  }

  async function handleLogWeight(e: React.FormEvent) {
    e.preventDefault();
    const w = Number(weightInput);
    if (!Number.isFinite(w) || w < 20) return;
    setSavingWeight(true);
    const res = await apiFetch('/api/weight', {
      method: 'POST',
      body: JSON.stringify({
        weightKg: w,
        loggedAt: `${selectedDate}T12:00:00.000Z`,
      }),
    });
    setSavingWeight(false);
    if (res.ok) {
      setLatestWeight(w);
      setWeightInput('');
      setStatusBanner(`Logged weight: ${w} kg`);
    }
  }

  async function handleCopyYesterday(meal?: MealType) {
    setStatusBanner(null);
    const res = await apiFetch<{ copiedCount: number }>('/api/logs/copy-yesterday', {
      method: 'POST',
      body: JSON.stringify({
        targetDate: selectedDate,
        ...(meal ? { mealType: meal } : {}),
      }),
    });
    if (res.ok && res.data) {
      setStatusBanner(`Copied ${res.data.copiedCount} item(s) from yesterday.`);
      void loadLogs();
    } else {
      setStatusBanner(res.error || 'No logs found for yesterday.');
    }
  }

  function handleExportCsv() {
    if (logs.length === 0) return;
    const header =
      'Meal,Product,Brand,Servings,Calories(kcal),Protein(g),Carbs(g),Sugar(g),Fat(g),Fiber(g)\n';
    const rows = logs
      .map((l) => {
        const s = l.nutrientSnapshot;
        const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
        return [
          l.mealType,
          esc(l.productName),
          esc(l.brand),
          l.servings,
          s.calories ?? '',
          s.protein ?? '',
          s.carbs ?? '',
          s.sugar ?? '',
          s.fat ?? '',
          s.fiber ?? '',
        ].join(',');
      })
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vida-journal-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleLabelImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrProcessing(true);
    setFormError(null);
    setOcrIssue(null);
    try {
      const Tesseract = await import('tesseract.js');
      const { data } = await Tesseract.recognize(file, 'eng');
      setOcrText(data.text);
      if (data.text.trim().length >= 8) {
        await parseLabelText(data.text);
      } else {
        setOcrExtractedFields([]);
        setOcrMissingFields([
          'Calories',
          'Protein',
          'Carbs',
          'Sugar',
          'Fat',
          'Fiber',
          'Sodium',
        ]);
        setOcrIssue(
          'Could not detect readable nutrition text in this photo. Retake in brighter light or enter values manually.'
        );
      }
    } catch (err) {
      setOcrIssue(
        err instanceof Error ? err.message : 'Could not read text from image.'
      );
    } finally {
      setOcrProcessing(false);
    }
  }

  async function parseLabelText(raw: string) {
    setEstimating(true);
    setFormError(null);
    setOcrIssue(null);
    const res = await apiFetch<{ parsed: NutritionLabelParse }>('/api/logs/parse-label', {
      method: 'POST',
      body: JSON.stringify({ rawText: raw, productNameHint: customName || undefined }),
    });
    setEstimating(false);
    if (!res.ok || !res.data?.parsed) {
      setOcrIssue(res.error || 'Could not parse nutrition label. Edit the text or enter values manually.');
      return;
    }
    const p = res.data.parsed;
    setCustomName(p.productName);
    setPortionLabel(p.servingSize);

    const extracted: Array<{ label: string; value: string }> = [];
    const missing: string[] = [];

    const trackField = (label: string, val: number | null, unit: string) => {
      if (val !== null && val !== undefined) {
        extracted.push({ label, value: `${val} ${unit}` });
      } else {
        missing.push(label);
      }
    };

    trackField('Calories', p.nutrients.calories, 'kcal');
    trackField('Protein', p.nutrients.protein, 'g');
    trackField('Carbs', p.nutrients.carbs, 'g');
    trackField('Sugar', p.nutrients.sugar, 'g');
    trackField('Fat', p.nutrients.fat, 'g');
    trackField('Fiber', p.nutrients.fiber, 'g');
    trackField('Sodium', p.nutrients.sodiumMg, 'mg');

    setOcrExtractedFields(extracted);
    setOcrMissingFields(missing);

    if (p.nutrients.calories !== null) setCustomCalories(Math.round(p.nutrients.calories));
    if (p.nutrients.protein !== null) setCustomProtein(p.nutrients.protein);
    if (p.nutrients.carbs !== null) setCustomCarbs(p.nutrients.carbs);
    if (p.nutrients.sugar !== null) setCustomSugar(p.nutrients.sugar);
    if (p.nutrients.fat !== null) setCustomFat(p.nutrients.fat);
    if (p.nutrients.fiber !== null) setCustomFiber(p.nutrients.fiber);
    if (p.nutrients.sodiumMg !== null) setCustomSodiumMg(p.nutrients.sodiumMg);

    if (missing.length > 0) {
      setOcrIssue(
        `Some fields could not be read from the label (${missing.join(', ')}). Review and fill them manually if known.`
      );
    }
    setAiAssumptions(
      `OCR extracted from label (${p.servingSize}). ${missing.length > 0 ? 'Missing fields were not invented.' : 'All core fields detected.'}`
    );
    setAiConfidence('label OCR');
  }

  async function handleEstimateMeal(e: React.FormEvent) {
    e.preventDefault();
    if (aiDescription.trim().length < 2) return;
    setEstimating(true);
    setFormError(null);
    setAiAssumptions(null);

    const res = await apiFetch<{ estimate: MealEstimate }>('/api/logs/estimate', {
      method: 'POST',
      body: JSON.stringify({
        description: aiDescription.trim(),
        mealType,
      }),
    });

    setEstimating(false);
    if (!res.ok || !res.data?.estimate) {
      setFormError(res.error || 'Could not estimate meal nutrition');
      return;
    }

    const est = res.data.estimate;
    setBaseEstimate(est.nutrients);
    setPortionMult(1);
    setOilTbsp(0);
    setCustomName(est.mealTitle);
    setPortionLabel(est.portionLabel);
    setCustomCalories(Math.round(est.nutrients.calories));
    setCustomProtein(Math.round(est.nutrients.protein * 10) / 10);
    setCustomCarbs(Math.round(est.nutrients.carbs * 10) / 10);
    setCustomSugar(Math.round(est.nutrients.sugar * 10) / 10);
    setCustomFat(Math.round(est.nutrients.fat * 10) / 10);
    setCustomFiber(Math.round(est.nutrients.fiber * 10) / 10);
    setCustomSodiumMg(Math.round(est.nutrients.sodiumMg));
    setAiAssumptions(est.assumptions);
    setAiConfidence(est.confidence);
  }

  function applyEstimateAdjustments(nextPortion: number, nextOilTbsp: number) {
    setPortionMult(nextPortion);
    setOilTbsp(nextOilTbsp);
    if (!baseEstimate) return;
    // 1 tbsp cooking oil/ghee ≈ 120 kcal & 13.5g fat
    const oilKcal = nextOilTbsp * 120;
    const oilFat = nextOilTbsp * 13.5;
    setCustomCalories(Math.round(baseEstimate.calories * nextPortion + oilKcal));
    setCustomProtein(Math.round(baseEstimate.protein * nextPortion * 10) / 10);
    setCustomCarbs(Math.round(baseEstimate.carbs * nextPortion * 10) / 10);
    setCustomSugar(Math.round(baseEstimate.sugar * nextPortion * 10) / 10);
    setCustomFat(Math.round((baseEstimate.fat * nextPortion + oilFat) * 10) / 10);
    setCustomFiber(Math.round(baseEstimate.fiber * nextPortion * 10) / 10);
    setCustomSodiumMg(Math.round(baseEstimate.sodiumMg * nextPortion));
  }

  async function handleCreateCombo(e: React.FormEvent) {
    e.preventDefault();
    if (!comboName.trim() || selectedStapleIds.length === 0) return;
    const chosen = staples.filter((s) => selectedStapleIds.includes(s._id));
    const res = await apiFetch('/api/combos', {
      method: 'POST',
      body: JSON.stringify({
        name: comboName.trim(),
        defaultMealType: comboMeal,
        items: chosen.map((s) => ({
          name: s.name,
          portionLabel: s.portionLabel,
          nutrients: s.nutrients,
        })),
      }),
    });
    if (res.ok) {
      setComboName('');
      setSelectedStapleIds([]);
      setShowComboBuilder(false);
      void loadStaplesAndCombos();
    }
  }

  async function handleOneTapCombo(comboId: string) {
    setSubmitting(true);
    const res = await apiFetch(`/api/combos/${comboId}/log`, {
      method: 'POST',
      body: JSON.stringify({ loggedAt: `${selectedDate}T12:00:00.000Z` }),
    });
    setSubmitting(false);
    if (res.ok) {
      void loadLogs();
      void loadStaplesAndCombos();
    }
  }

  async function handleDeleteCombo(comboId: string) {
    const res = await apiFetch(`/api/combos?id=${comboId}`, { method: 'DELETE' });
    if (res.ok) void loadStaplesAndCombos();
  }

  async function handleOneTapStaple(stapleId: string) {
    setSubmitting(true);
    const res = await apiFetch(`/api/staples/${stapleId}/log`, {
      method: 'POST',
      body: JSON.stringify({
        servings: 1,
        loggedAt: `${selectedDate}T12:00:00.000Z`,
      }),
    });
    setSubmitting(false);
    if (res.ok) {
      void loadLogs();
      void loadStaplesAndCombos();
    }
  }

  async function handleDeleteStaple(stapleId: string) {
    const res = await apiFetch(`/api/staples/${stapleId}`, { method: 'DELETE' });
    if (res.ok) void loadStaplesAndCombos();
  }

  async function handleQuickLogBarcode(targetBarcode: string) {
    setSubmitting(true);
    setFormError(null);
    const res = await apiFetch('/api/logs', {
      method: 'POST',
      body: JSON.stringify({
        barcode: targetBarcode,
        mealType,
        servings,
        loggedAt: `${selectedDate}T12:00:00.000Z`,
      }),
    });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not log food');
      return;
    }
    setShowAdd(false);
    void loadLogs();
  }

  async function handleAddLog(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    const nutrientsPayload = {
      calories: customCalories,
      protein: customProtein,
      carbs: customCarbs,
      sugar: customSugar,
      fat: customFat,
      fiber: customFiber,
      sodiumMg: customSodiumMg,
      saturatedFat: null,
    };

    const payload =
      mode === 'barcode'
        ? {
            barcode: barcode.trim(),
            mealType,
            servings,
            idempotencyKey: logIdempotencyKey,
            loggedAt: `${selectedDate}T12:00:00.000Z`,
          }
        : {
            productName: `${customName.trim()}${portionLabel ? ` (${portionLabel})` : ''}`,
            ...(customBrand.trim() ? { brand: customBrand.trim() } : {}),
            mealType,
            servings,
            idempotencyKey: logIdempotencyKey,
            loggedAt: `${selectedDate}T12:00:00.000Z`,
            dataSource:
              mode === 'ai'
                ? 'ai_estimated'
                : mode === 'ocr'
                  ? 'measured_label'
                  : 'manual',
            confidence:
              mode === 'ai' && (aiConfidence === 'high' || aiConfidence === 'medium' || aiConfidence === 'low')
                ? aiConfidence
                : null,
            nutrients: nutrientsPayload,
          };

    const res = await apiFetch('/api/logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      setSubmitting(false);
      setFormError(res.error || 'Could not log food');
      return;
    }

    setLogIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `log-${Date.now()}`
    );

    if (saveAsStaple && mode !== 'barcode' && customName.trim()) {
      await apiFetch('/api/staples', {
        method: 'POST',
        body: JSON.stringify({
          name: customName.trim(),
          brand: customBrand.trim(),
          portionLabel: portionLabel.trim() || '1 serving',
          defaultMealType: mealType,
          source: mode === 'ai' ? 'ai_estimated' : 'manual',
          nutrients: nutrientsPayload,
        }),
      });
      void loadStaplesAndCombos();
    }

    setSubmitting(false);
    setBarcode('');
    setCustomName('');
    setCustomBrand('');
    setAiDescription('');
    setAiAssumptions(null);
    setOcrText('');
    setSaveAsStaple(false);
    setShowAdd(false);
    void loadLogs();
  }

  async function handleDelete(id: string) {
    const res = await apiFetch(`/api/logs/${id}`, { method: 'DELETE' });
    if (res.ok) void loadLogs();
  }

  // Build 7-day strip ending on selectedDate
  const weekStrip: Array<{ iso: string; dayShort: string; dateLabel: string }> = [];
  if (selectedDate) {
    const base = new Date(`${selectedDate}T12:00:00Z`);
    for (let offset = -6; offset <= 0; offset++) {
      const d = new Date(base);
      d.setUTCDate(base.getUTCDate() + offset);
      weekStrip.push({
        iso: d.toISOString().slice(0, 10),
        dayShort: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
        dateLabel: d.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }),
      });
    }
  }

  const calorieGoal = user?.dailyCalorieGoal ?? 2000;
  const macroGoals = user?.macroGoals ?? { protein: 120, carbs: 225, fat: 65 };
  const ratio = Math.min(totals.calories / Math.max(calorieGoal, 1), 1);
  const r = 48;
  const c = 2 * Math.PI * r;

  const pKcal = totals.protein * 4;
  const cKcal = totals.carbs * 4;
  const fKcal = totals.fat * 9;
  const macroSum = Math.max(pKcal + cKcal + fKcal, 1);
  const pPct = Math.round((pKcal / macroSum) * 100);
  const cPct = Math.round((cKcal / macroSum) * 100);
  const fPct = Math.max(100 - pPct - cPct, 0);

  const totalGlasses = 8;
  const filledGlasses = Math.min(
    Math.round((waterMl / Math.max(waterGoalMl, 1)) * totalGlasses),
    totalGlasses
  );

  const aiJournalMessage =
    totals.calories === 0
      ? 'Start logging your meals today to get live calorie & protein balance feedback.'
      : totals.protein >= macroGoals.protein * 0.8
        ? `Great balance today! Your protein intake (${totals.protein}g) is on track. ${totals.fiber < 20 ? 'Try adding more fiber (vegetables or fruits) to make it even better.' : 'Fiber intake looks solid too!'}`
        : `You have ${Math.max(macroGoals.protein - totals.protein, 0)}g protein left to reach your ${macroGoals.protein}g target. Consider paneer, eggs, dal, or lean protein.`;

  return (
    <AppShell
      title="My Journal"
      subtitle="Log your meals, track nutrition, and build healthier habits."
    >
      {loading ? (
        <div className="vida-card" style={{ padding: 32 }}>Loading journal...</div>
      ) : !user ? (
        <div className="vida-card" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Sign in to track your meals</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
            Save your daily staples, estimate meals with AI, and track calories & weight.
          </p>
          <Link href="/login" style={styles.blackBtn}>
            Sign In
          </Link>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={styles.stack}
        >
          {/* Top Action Bar */}
          <div style={styles.topControls}>
            <div style={styles.dateBar}>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={styles.dateInput}
              />
              <button type="button" onClick={() => shiftDate(-1)} style={styles.iconBtn}>
                <ChevronLeft size={16} />
              </button>
              <button type="button" onClick={() => shiftDate(1)} style={styles.iconBtn}>
                <ChevronRight size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => void handleCopyYesterday()}
                style={styles.outlineBtn}
              >
                <Copy size={13} />
                <span>Copy Yesterday</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={logs.length === 0}
                style={styles.outlineBtn}
              >
                <Download size={13} />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAdd((v) => !v)}
                style={styles.greenBtn}
              >
                <Plus size={15} />
                <span>{showAdd ? 'Close' : 'Log Food'}</span>
              </button>
            </div>
          </div>

          {statusBanner && (
            <div style={styles.statusBanner}>
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* 5-Second Quick Log Strip */}
          <div style={styles.quickStrip}>
            <span style={styles.quickLabel}>QUICK LOG</span>
            <button
              type="button"
              onClick={() => void handleCopyYesterday()}
              style={styles.quickPill}
            >
              <Copy size={12} />
              <span>Repeat Yesterday</span>
            </button>
            {staples.slice(0, 5).map((s) => (
              <button
                key={s._id}
                type="button"
                disabled={submitting}
                onClick={() => void handleOneTapStaple(s._id)}
                style={styles.quickPill}
              >
                <Plus size={12} />
                <span>
                  {s.name} ({Math.round(s.nutrients.calories ?? 0)} kcal)
                </span>
              </button>
            ))}
          </div>

          {/* Add Food Drawer */}
          {showAdd && (
            <motion.section
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="vida-card"
              style={styles.addCard}
            >
              <div style={styles.modeRow}>
                {(['ai', 'ocr', 'search', 'custom', 'barcode'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    style={{
                      ...styles.modeBtn,
                      background: mode === m ? '#1B3A29' : '#FAF8F3',
                      color: mode === m ? '#FFF' : '#18181B',
                    }}
                  >
                    {m === 'ai'
                      ? '✨ AI Estimate'
                      : m === 'ocr'
                        ? '📷 Scan Label'
                        : m === 'search'
                          ? 'Search Foods'
                          : m === 'custom'
                            ? 'Manual Entry'
                            : 'By Barcode'}
                  </button>
                ))}
              </div>

              {formError && <div style={styles.errorBox}>{formError}</div>}

              <div style={styles.formRow}>
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  style={styles.input}
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={servings}
                  onChange={(e) => setServings(Number(e.target.value))}
                  placeholder="Servings"
                  style={{ ...styles.input, maxWidth: 110 }}
                />
              </div>

              {mode === 'search' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={styles.formRow}>
                    <Search size={16} color="#9CA3AF" style={{ alignSelf: 'center' }} />
                    <input
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Type to search live (e.g. moong dal, ragi, paneer, Nutella)..."
                      style={styles.input}
                    />
                  </div>
                  {searching && (
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Searching...
                    </span>
                  )}
                  {searchResults.length > 0 && (
                    <div style={styles.searchList}>
                      {searchResults.map((item) => (
                        <div key={item.barcode} style={styles.searchItem}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13.5 }}>{item.name}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                              {item.brand}
                              {item.caloriesPer100g !== null
                                ? ` · ${item.caloriesPer100g} kcal/100g`
                                : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleQuickLogBarcode(item.barcode)}
                            style={styles.quickLogBtn}
                          >
                            + Log
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {mode === 'ai' && (
                    <form onSubmit={handleEstimateMeal} style={styles.aiBox}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#1B3A29' }}>
                        Describe what you ate (e.g. &ldquo;1 bowl chicken bhurji + 2 rotis&rdquo; or &ldquo;200ml chai with sugar&rdquo;)
                      </div>
                      <div style={styles.formRow}>
                        <input
                          required
                          value={aiDescription}
                          onChange={(e) => setAiDescription(e.target.value)}
                          placeholder="e.g. 150g paneer sabji and 2 butter rotis"
                          style={{ ...styles.input, background: '#FFFFFF' }}
                        />
                        <button type="submit" disabled={estimating} style={styles.blackBtn}>
                          <Sparkles size={14} />
                          <span style={{ marginLeft: 6 }}>
                            {estimating ? 'Estimating...' : 'Estimate Macros'}
                          </span>
                        </button>
                      </div>
                      {aiAssumptions && (
                        <div style={styles.assumptionNote}>
                          <strong>AI Estimate ({aiConfidence}):</strong> {aiAssumptions}
                        </div>
                      )}
                      {baseEstimate && (
                        <div style={styles.adjustGrid}>
                          <div style={styles.adjustGroup}>
                            <span style={styles.adjustLabel}>Portion:</span>
                            {[0.5, 1, 1.5, 2].map((mult) => (
                              <button
                                key={mult}
                                type="button"
                                onClick={() => applyEstimateAdjustments(mult, oilTbsp)}
                                style={{
                                  ...styles.adjustPill,
                                  background: portionMult === mult ? '#1E462B' : '#FFFFFF',
                                  color: portionMult === mult ? '#FFFFFF' : '#18181B',
                                }}
                              >
                                {mult}x
                              </button>
                            ))}
                          </div>
                          <div style={styles.adjustGroup}>
                            <span style={styles.adjustLabel}>Extra Oil/Ghee:</span>
                            {[
                              { label: 'None', val: 0 },
                              { label: '+1 tsp', val: 0.33 },
                              { label: '+1 tbsp', val: 1 },
                              { label: '+2 tbsp', val: 2 },
                            ].map((oil) => (
                              <button
                                key={oil.label}
                                type="button"
                                onClick={() => applyEstimateAdjustments(portionMult, oil.val)}
                                style={{
                                  ...styles.adjustPill,
                                  background: oilTbsp === oil.val ? '#1E462B' : '#FFFFFF',
                                  color: oilTbsp === oil.val ? '#FFFFFF' : '#18181B',
                                }}
                              >
                                {oil.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </form>
                  )}

                  {mode === 'ocr' && (
                    <div style={styles.aiBox}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#1B3A29' }}>
                        Upload a photo of a Nutrition Facts label (or paste label text below)
                      </div>
                      <label style={styles.uploadLabel}>
                        <Camera size={15} />
                        <span>
                          {ocrProcessing ? 'Reading label text...' : 'Choose Label Photo'}
                        </span>
                        <input
                          ref={ocrInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleLabelImageUpload(e)}
                          style={{ display: 'none' }}
                        />
                      </label>
                      {(ocrIssue || ocrMissingFields.length > 0) && (
                        <OCRFailureState
                          errorMessage={ocrIssue}
                          extractedFields={ocrExtractedFields}
                          missingFields={ocrMissingFields}
                          onRetakeUpload={() => ocrInputRef.current?.click()}
                        />
                      )}
                      <textarea
                        rows={3}
                        value={ocrText}
                        onChange={(e) => setOcrText(e.target.value)}
                        placeholder="Extracted label text will appear here (or paste manually)..."
                        style={{ ...styles.input, background: '#FFFFFF', resize: 'vertical' }}
                      />
                      <button
                        type="button"
                        disabled={estimating || ocrText.trim().length < 8}
                        onClick={() => void parseLabelText(ocrText)}
                        style={styles.blackBtn}
                      >
                        {estimating ? 'Parsing Label...' : 'Extract Nutrients with AI'}
                      </button>
                      {aiAssumptions && (
                        <div style={styles.assumptionNote}>{aiAssumptions}</div>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleAddLog} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {mode === 'barcode' ? (
                      <input
                        required
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value)}
                        placeholder="Barcode (e.g. 3017620422003 or IFCT-A001)"
                        style={styles.input}
                      />
                    ) : (
                      <>
                        <div style={styles.formRow}>
                          <input
                            required
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                            placeholder="Food name (e.g. Hajmola Limcola, Masala Chai)"
                            style={styles.input}
                          />
                          <input
                            value={portionLabel}
                            onChange={(e) => setPortionLabel(e.target.value)}
                            placeholder="Portion (e.g. 200 ml, 3 tablets)"
                            style={styles.input}
                          />
                          <input
                            value={customBrand}
                            onChange={(e) => setCustomBrand(e.target.value)}
                            placeholder="Brand / Homemade (optional)"
                            style={styles.input}
                          />
                        </div>
                        <div style={styles.manualNutrientGrid}>
                          <label style={styles.miniLabel}>
                            Calories (kcal)
                            <input
                              type="number"
                              min={0}
                              value={customCalories}
                              onChange={(e) => setCustomCalories(Number(e.target.value))}
                              style={styles.input}
                            />
                          </label>
                          <label style={styles.miniLabel}>
                            Protein (g)
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={customProtein}
                              onChange={(e) => setCustomProtein(Number(e.target.value))}
                              style={styles.input}
                            />
                          </label>
                          <label style={styles.miniLabel}>
                            Carbs (g)
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={customCarbs}
                              onChange={(e) => setCustomCarbs(Number(e.target.value))}
                              style={styles.input}
                            />
                          </label>
                          <label style={styles.miniLabel}>
                            Sugar (g)
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={customSugar}
                              onChange={(e) => setCustomSugar(Number(e.target.value))}
                              style={styles.input}
                            />
                          </label>
                          <label style={styles.miniLabel}>
                            Fat (g)
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={customFat}
                              onChange={(e) => setCustomFat(Number(e.target.value))}
                              style={styles.input}
                            />
                          </label>
                          <label style={styles.miniLabel}>
                            Fiber (g)
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={customFiber}
                              onChange={(e) => setCustomFiber(Number(e.target.value))}
                              style={styles.input}
                            />
                          </label>
                          <label style={styles.miniLabel}>
                            Sodium (mg)
                            <input
                              type="number"
                              min={0}
                              value={customSodiumMg}
                              onChange={(e) => setCustomSodiumMg(Number(e.target.value))}
                              style={styles.input}
                            />
                          </label>
                        </div>

                        <label style={styles.stapleCheckLabel}>
                          <input
                            type="checkbox"
                            checked={saveAsStaple}
                            onChange={(e) => setSaveAsStaple(e.target.checked)}
                          />
                          <span>
                            Save to <strong>My Staples</strong> (usual daily food for 1-tap logging)
                          </span>
                        </label>
                      </>
                    )}

                    <button type="submit" disabled={submitting} style={styles.blackBtn}>
                      {submitting ? 'Logging...' : 'Save Entry'}
                    </button>
                  </form>
                </div>
              )}
            </motion.section>
          )}

          {/* 2-Column Main Journal Layout matching reference */}
          <div style={styles.mainGrid}>
            {/* Left Column */}
            <div style={styles.leftCol}>
              {/* 7-Day Week Strip */}
              <div className="vida-card" style={styles.weekStrip}>
                {weekStrip.map((day) => {
                  const active = day.iso === selectedDate;
                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => setSelectedDate(day.iso)}
                      style={{
                        ...styles.weekDayBtn,
                        background: active ? '#1E462B' : 'transparent',
                        color: active ? '#FFFFFF' : '#18181B',
                      }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 700 }}>{day.dayShort}</span>
                      <span
                        style={{
                          fontSize: 11,
                          color: active ? '#D1E0D6' : 'var(--text-secondary)',
                        }}
                      >
                        {day.dateLabel}
                      </span>
                      {active && <span style={styles.weekDot} />}
                    </button>
                  );
                })}
              </div>

              {/* Today's Meals Timeline Card */}
              <section className="vida-card" style={styles.mealsCard}>
                <div style={styles.mealsHeader}>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Today&apos;s Meals</h2>
                  <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                    <span style={{ color: '#2E6A38' }}>{totals.calories.toLocaleString()}</span>{' '}
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                      / {calorieGoal.toLocaleString()} kcal
                    </span>
                  </span>
                </div>

                <div style={styles.timelineList}>
                  {MEAL_SECTIONS.map((section) => {
                    const mealLogs = logs.filter((l) => l.mealType === section.type);
                    const mealKcal = Math.round(
                      mealLogs.reduce((acc, l) => acc + (l.nutrientSnapshot.calories ?? 0), 0)
                    );

                    return (
                      <div key={section.type} style={styles.timelineRow}>
                        <div style={styles.timelineLeft}>
                          <div style={{ ...styles.mealIconCircle, background: section.bg }}>
                            {section.icon}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5 }}>{section.label}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                              {section.timeHint}
                            </div>
                          </div>
                        </div>

                        <div style={styles.timelineMiddle}>
                          {fetching ? (
                            <span style={styles.emptyMealText}>Loading...</span>
                          ) : mealLogs.length === 0 ? (
                            <span style={styles.emptyMealText}>No items logged yet</span>
                          ) : (
                            <div style={styles.mealItemsCol}>
                              {mealLogs.map((entry) => (
                                <div key={entry._id} style={styles.mealItemLine}>
                                  <span style={{ fontWeight: 600, fontSize: 13 }}>
                                    {entry.productName}
                                  </span>
                                  {entry.dataSource && (
                                    <span style={styles.sourcePill}>
                                      {entry.dataSource === 'database_derived'
                                        ? 'DB'
                                        : entry.dataSource === 'measured_label'
                                          ? 'Label'
                                          : entry.dataSource === 'ai_estimated'
                                            ? `AI${entry.confidence ? ` · ${entry.confidence}` : ''}`
                                            : 'Manual'}
                                    </span>
                                  )}
                                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                                    {Math.round(entry.nutrientSnapshot.calories ?? 0)} kcal
                                    {entry.nutrientSnapshot.protein !== null
                                      ? ` · ${Math.round(entry.nutrientSnapshot.protein)}g P`
                                      : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(entry._id)}
                                    style={styles.delBtn}
                                    aria-label="Delete log"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div style={styles.timelineRight}>
                          <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                            {mealKcal} kcal
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyYesterday(section.type)}
                            style={styles.miniCopyBtn}
                            title={`Copy yesterday's ${section.label}`}
                          >
                            <Copy size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openAddForMeal(section.type)}
                            style={styles.plusBtn}
                            aria-label={`Add to ${section.label}`}
                          >
                            <Plus size={14} color="#FFFFFF" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* My Staples & Meal Combos */}
              {(staples.length > 0 || combos.length > 0) && (
                <section className="vida-card" style={styles.staplesCard}>
                  <div style={styles.staplesHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Bookmark size={15} color="#2E6A38" />
                      <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700 }}>
                        My Staples & Combos
                      </h3>
                    </div>
                    {staples.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowComboBuilder((v) => !v)}
                        style={styles.outlineBtn}
                      >
                        <Layers size={13} />
                        <span>{showComboBuilder ? 'Close' : 'New Combo'}</span>
                      </button>
                    )}
                  </div>

                  {showComboBuilder && (
                    <form onSubmit={handleCreateCombo} style={styles.comboBuilder}>
                      <div style={styles.formRow}>
                        <input
                          required
                          value={comboName}
                          onChange={(e) => setComboName(e.target.value)}
                          placeholder="Combo name (e.g. Morning Routine)"
                          style={styles.input}
                        />
                        <select
                          value={comboMeal}
                          onChange={(e) => setComboMeal(e.target.value as MealType)}
                          style={{ ...styles.input, maxWidth: 140 }}
                        >
                          <option value="breakfast">Breakfast</option>
                          <option value="lunch">Lunch</option>
                          <option value="dinner">Dinner</option>
                          <option value="snack">Snack</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {staples.map((s) => {
                          const checked = selectedStapleIds.includes(s._id);
                          return (
                            <button
                              key={s._id}
                              type="button"
                              onClick={() =>
                                setSelectedStapleIds((prev) =>
                                  checked ? prev.filter((id) => id !== s._id) : [...prev, s._id]
                                )
                              }
                              style={{
                                ...styles.modeBtn,
                                background: checked ? '#2E6A38' : '#FFFFFF',
                                color: checked ? '#FFFFFF' : '#18181B',
                              }}
                            >
                              {checked ? '✓ ' : ''}
                              {s.name}
                            </button>
                          );
                        })}
                      </div>
                      <button type="submit" style={styles.blackBtn}>
                        Save Combo
                      </button>
                    </form>
                  )}

                  <div style={styles.staplesWrap}>
                    {combos.map((combo) => (
                      <div key={combo._id} style={styles.comboPill}>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleOneTapCombo(combo._id)}
                          style={styles.stapleLogArea}
                        >
                          <Layers size={14} color="#1B3A29" />
                          <span>
                            <strong>{combo.name}</strong> ({Math.round(combo.totalNutrients.calories ?? 0)} kcal)
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCombo(combo._id)}
                          style={styles.stapleDel}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                    {staples.map((s) => (
                      <div key={s._id} style={styles.staplePill}>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleOneTapStaple(s._id)}
                          style={styles.stapleLogArea}
                        >
                          <Plus size={13} color="#2E6A38" />
                          <span>
                            <strong>{s.name}</strong> ({s.portionLabel} · {Math.round(s.nutrients.calories ?? 0)} kcal)
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStaple(s._id)}
                          style={styles.stapleDel}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* AI Journal Insight Banner matching reference */}
              <section style={styles.aiJournalBanner}>
                <div style={styles.aiInsightIcon}>
                  <Sparkles size={17} color="#2E6A38" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3 }}>
                    AI Journal Insight
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#27272A', lineHeight: 1.45 }}>
                    {aiJournalMessage}
                  </p>
                </div>
              </section>
            </div>

            {/* Right Column */}
            <div style={styles.rightCol}>
              {/* Daily Summary Card */}
              <section className="vida-card" style={styles.sideCard}>
                <div style={styles.sideHeader}>
                  <h3 style={styles.sideTitle}>Daily Summary</h3>
                  <Info size={14} color="#9CA3AF" />
                </div>
                <div style={styles.summaryRow}>
                  <div style={styles.ringWrap}>
                    <svg width="116" height="116" viewBox="0 0 116 116">
                      <circle cx="58" cy="58" r={r} fill="none" stroke="#EBF2E6" strokeWidth="10" />
                      <motion.circle
                        cx="58"
                        cy="58"
                        r={r}
                        fill="none"
                        stroke="#74B743"
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={c}
                        animate={{ strokeDashoffset: c * (1 - ratio) }}
                        transition={{ duration: 0.7 }}
                        transform="rotate(-90 58 58)"
                      />
                    </svg>
                    <div style={styles.ringCenter}>
                      <span style={{ fontSize: 18, fontWeight: 800 }}>
                        {totals.calories.toLocaleString()}
                      </span>
                      <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                        of {calorieGoal.toLocaleString()} kcal
                      </span>
                    </div>
                  </div>

                  <div style={styles.sideMacros}>
                    <div style={styles.sideMacroRow}>
                      <span style={styles.sideMacroLabel}>
                        <Flame size={13} color="#EA580C" /> Calories
                      </span>
                      <span>
                        <strong>{totals.calories}</strong> / {calorieGoal}
                      </span>
                    </div>
                    <div style={styles.sideMacroRow}>
                      <span style={styles.sideMacroLabel}>
                        <Flame size={13} color="#6366F1" /> Protein
                      </span>
                      <span>
                        <strong>{totals.protein}</strong> / {macroGoals.protein} g
                      </span>
                    </div>
                    <div style={styles.sideMacroRow}>
                      <span style={styles.sideMacroLabel}>
                        <Leaf size={13} color="#58A52A" /> Carbs
                      </span>
                      <span>
                        <strong>{totals.carbs}</strong> / {macroGoals.carbs} g
                      </span>
                    </div>
                    <div style={styles.sideMacroRow}>
                      <span style={styles.sideMacroLabel}>
                        <Droplet size={13} color="#D97706" /> Fat
                      </span>
                      <span>
                        <strong>{totals.fat}</strong> / {macroGoals.fat} g
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Macronutrients Segmented Bar */}
              <section className="vida-card" style={styles.sideCard}>
                <h3 style={{ ...styles.sideTitle, marginBottom: 12 }}>Macronutrients</h3>
                <div style={styles.segBar}>
                  <div style={{ width: `${Math.max(pPct, 4)}%`, background: '#6BB344' }} />
                  <div style={{ width: `${Math.max(cPct, 4)}%`, background: '#F6D265' }} />
                  <div style={{ width: `${Math.max(fPct, 4)}%`, background: '#F1999A' }} />
                </div>
                <div style={styles.segLegend}>
                  <span style={styles.segItem}>
                    <span style={{ ...styles.sqDot, background: '#6BB344' }} />
                    Protein {pPct}%
                  </span>
                  <span style={styles.segItem}>
                    <span style={{ ...styles.sqDot, background: '#F6D265' }} />
                    Carbs {cPct}%
                  </span>
                  <span style={styles.segItem}>
                    <span style={{ ...styles.sqDot, background: '#F1999A' }} />
                    Fat {fPct}%
                  </span>
                </div>
              </section>

              {/* Water Intake Card with 8 Glass Icons */}
              <section className="vida-card" style={styles.sideCard}>
                <div style={styles.sideHeader}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Droplets size={17} color="#0284C7" />
                    <div>
                      <h3 style={styles.sideTitle}>Water Intake</h3>
                      <div style={{ fontSize: 12, color: '#0369A1', fontWeight: 600 }}>
                        {(waterMl / 1000).toFixed(1)} L / {(waterGoalMl / 1000).toFixed(1)} L
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleAddWater(250)}
                    style={styles.waterPlusBtn}
                    title="Add 250 ml"
                  >
                    <Plus size={15} color="#2E6A38" />
                  </button>
                </div>

                <div style={styles.glassesRow}>
                  {Array.from({ length: totalGlasses }).map((_, idx) => {
                    const filled = idx < filledGlasses;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleAddWater(250)}
                        title="Tap to add 250 ml"
                        style={{
                          ...styles.glassIcon,
                          background: filled ? '#38BDF8' : '#F4F4F5',
                          borderColor: filled ? '#0284C7' : '#E4E4E7',
                        }}
                      />
                    );
                  })}
                </div>
              </section>

              {/* Body Weight & Daily Notes Card */}
              <section className="vida-card" style={styles.sideCard}>
                <div style={styles.sideHeader}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <NotebookPen size={15} color="#52525B" />
                    <h3 style={styles.sideTitle}>Notes & Weight</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => (editingNote ? saveNote() : setEditingNote(true))}
                    style={styles.editNoteBtn}
                  >
                    {editingNote ? 'Save' : 'Edit'}
                  </button>
                </div>

                {editingNote ? (
                  <textarea
                    rows={3}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="How did you feel today? Energy, workouts, cravings..."
                    style={{ ...styles.input, width: '100%', marginBottom: 10 }}
                  />
                ) : (
                  <div style={styles.noteBox}>
                    {noteText || 'Tap Edit to jot down how your energy and meals felt today.'}
                  </div>
                )}

                <form onSubmit={handleLogWeight} style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Scale size={15} color="#2E6A38" />
                    <input
                      type="number"
                      step="0.1"
                      min={20}
                      max={350}
                      required
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      placeholder={
                        latestWeight !== null ? `Latest: ${latestWeight} kg` : 'Weight (kg)'
                      }
                      style={styles.input}
                    />
                  </div>
                  <button type="submit" disabled={savingWeight} style={styles.blackBtn}>
                    {savingWeight ? '...' : 'Log'}
                  </button>
                </form>
              </section>
            </div>
          </div>
        </motion.div>
      )}
    </AppShell>
  );
}

const styles: Record<string, React.CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column', gap: 16 },
  topControls: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  dateBar: { display: 'flex', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  dateInput: {
    padding: '7px 14px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FFFFFF',
    fontSize: 13,
    fontWeight: 600,
  },
  outlineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    color: '#18181B',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '8px 14px',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  greenBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#1E462B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '9px 18px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  statusBanner: {
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    color: '#1B3A29',
    padding: '10px 14px',
    borderRadius: 0,
    fontSize: 13,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quickStrip: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    padding: '10px 12px',
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
  },
  quickLabel: {
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 10.5,
    letterSpacing: '0.08em',
    color: '#6E6E6B',
    marginRight: 4,
  },
  quickPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '6px 10px',
    background: '#FFFFFF',
    border: '1px solid #D4D4D0',
    fontSize: 12,
    fontWeight: 600,
    color: '#111111',
    cursor: 'pointer',
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: 18,
    alignItems: 'start',
  },
  leftCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    gridColumn: 'span 1',
  },
  rightCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  weekStrip: {
    padding: 8,
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: 6,
  },
  weekDayBtn: {
    border: 'none',
    borderRadius: 0,
    padding: '9px 4px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    cursor: 'pointer',
  },
  weekDot: {
    width: 5,
    height: 5,
    borderRadius: 0,
    background: '#8CE05A',
    marginTop: 2,
  },
  mealsCard: { padding: '18px 20px' },
  mealsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  timelineList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  timelineRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    padding: '10px 12px',
    borderRadius: 0,
    background: '#FAF8F3',
    flexWrap: 'wrap',
  },
  timelineLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 120,
  },
  mealIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  timelineMiddle: {
    flex: 1,
    minWidth: 150,
  },
  mealItemsCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  mealItemLine: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  timelineRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  miniCopyBtn: {
    width: 26,
    height: 26,
    borderRadius: 0,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    color: '#52525B',
  },
  plusBtn: {
    width: 26,
    height: 26,
    borderRadius: 0,
    background: '#2E6A38',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  emptyMealText: { fontSize: 12.5, color: 'var(--text-secondary)' },
  delBtn: {
    border: 'none',
    background: 'transparent',
    color: 'var(--accent-red)',
    cursor: 'pointer',
    padding: 2,
  },
  staplesCard: { padding: '14px 18px' },
  staplesHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 8,
  },
  comboBuilder: {
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: 12,
    marginBottom: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  staplesWrap: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  comboPill: {
    display: 'inline-flex',
    alignItems: 'center',
    background: '#EEF6E8',
    border: '1px solid #BFD9B4',
    borderRadius: 0,
    padding: '5px 10px',
    gap: 6,
    fontSize: 12.5,
  },
  staplePill: {
    display: 'inline-flex',
    alignItems: 'center',
    background: '#F4F8F1',
    border: '1px solid #D7EACF',
    borderRadius: 0,
    padding: '5px 10px',
    gap: 6,
    fontSize: 12.5,
  },
  stapleLogArea: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    padding: 0,
    color: '#18181B',
  },
  stapleDel: {
    border: 'none',
    background: 'transparent',
    color: '#9CA3AF',
    cursor: 'pointer',
    padding: 2,
    display: 'flex',
    alignItems: 'center',
  },
  aiJournalBanner: {
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    borderRadius: 0,
    padding: '14px 18px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  aiInsightIcon: {
    width: 34,
    height: 34,
    borderRadius: 0,
    background: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sideCard: { padding: '16px 18px' },
  sideHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sideTitle: { margin: 0, fontSize: 15, fontWeight: 700 },
  summaryRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  ringWrap: { position: 'relative', width: 116, height: 116, flexShrink: 0 },
  ringCenter: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideMacros: {
    flex: 1,
    minWidth: 150,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  sideMacroRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 12.5,
  },
  sideMacroLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    color: '#3F3F46',
  },
  segBar: {
    height: 12,
    borderRadius: 0,
    overflow: 'hidden',
    display: 'flex',
    gap: 2,
    marginBottom: 10,
  },
  segLegend: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    color: '#3F3F46',
  },
  segItem: { display: 'inline-flex', alignItems: 'center', gap: 5 },
  sqDot: { width: 8, height: 8, borderRadius: 0, display: 'inline-block' },
  waterPlusBtn: {
    width: 30,
    height: 30,
    borderRadius: 0,
    background: '#EBF6E8',
    border: '1px solid #CFE3C6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  glassesRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(8, 1fr)',
    gap: 8,
  },
  glassIcon: {
    height: 26,
    borderRadius: '3px 3px 6px 6px',
    border: '1px solid',
    cursor: 'pointer',
  },
  editNoteBtn: {
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '4px 12px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  noteBox: {
    background: '#FAF8F3',
    borderRadius: 0,
    padding: '10px 12px',
    fontSize: 12.5,
    color: '#3F3F46',
    lineHeight: 1.45,
  },
  addCard: { padding: 18, display: 'flex', flexDirection: 'column', gap: 12 },
  modeRow: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  modeBtn: {
    padding: '7px 14px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  aiBox: {
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  uploadLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#FFFFFF',
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: '8px 14px',
    fontSize: 12.5,
    fontWeight: 600,
    color: '#1B3A29',
    cursor: 'pointer',
    alignSelf: 'flex-start',
  },
  assumptionNote: { fontSize: 12, color: '#1B3A29', lineHeight: 1.45 },
  formRow: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  input: {
    flex: 1,
    minWidth: 100,
    padding: '9px 12px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 13.5,
  },
  blackBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#1B3A29',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '10px 18px',
    fontSize: 13.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  searchList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    maxHeight: 240,
    overflowY: 'auto',
  },
  searchItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '10px 12px',
    borderRadius: 0,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
  },
  quickLogBtn: {
    background: '#42793E',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '6px 14px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  stapleCheckLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    color: '#27272A',
    cursor: 'pointer',
  },
  errorBox: {
    background: 'var(--accent-red-soft)',
    color: 'var(--accent-red)',
    padding: '8px 12px',
    borderRadius: 0,
    fontSize: 12.5,
  },
  manualNutrientGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
    gap: 10,
  },
  miniLabel: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    fontSize: 11.5,
    fontWeight: 600,
    color: '#52525B',
  },
  adjustGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    paddingTop: 4,
  },
  adjustGroup: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  adjustLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: '#1E462B',
    marginRight: 4,
  },
  adjustPill: {
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: '4px 10px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  sourcePill: {
    fontSize: 10.5,
    fontWeight: 600,
    padding: '2px 7px',
    borderRadius: 0,
    background: '#EEF6E8',
    color: '#2E6A38',
    border: '1px solid #CFE3C6',
  },
};
