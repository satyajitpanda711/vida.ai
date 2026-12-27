'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  BookmarkCheck,
  CalendarDays,
  Check,
  FileSpreadsheet,
  Flame,
  Plus,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Upload,
  UtensilsCrossed,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { formatCacheTimestamp } from '@/lib/verify-links';
import type { MealPlan, MessMenuExtract } from '@/lib/schemas';

const PRESET_DIETS = [
  'Indian high-protein vegetarian (paneer, dal, dahi, soya)',
  'Gym fat-loss Indian non-veg (eggs, chicken, dal, roti)',
  'Ghar ka khana light & balanced, no fried food',
  'Budget hostel student high-protein add-ons',
];

type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

interface SavedMessTemplate {
  _id: string;
  templateName: string;
  isActive: boolean;
  days: MessMenuExtract['days'];
}

export default function PlannerPage() {
  const { user, loading, apiFetch } = useAuth();

  // Planning preferences
  const [days, setDays] = useState<1 | 3 | 7>(1);
  const [targetCalories, setTargetCalories] = useState(2000);
  const [targetProtein, setTargetProtein] = useState(120);
  const [targetCarbs, setTargetCarbs] = useState(225);
  const [targetFat, setTargetFat] = useState(65);
  const [selectedMeals, setSelectedMeals] = useState<MealSlot[]>([
    'breakfast',
    'lunch',
    'snack',
    'dinner',
  ]);
  const [dietRequest, setDietRequest] = useState('');

  // Plan state
  const [generating, setGenerating] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [usedMessName, setUsedMessName] = useState<string | null>(null);
  const [planCacheMeta, setPlanCacheMeta] = useState<{
    cached: boolean;
    cachedAt?: string;
  } | null>(null);
  const [selectedDay, setSelectedDay] = useState(1);
  const [checkedGroceries, setCheckedGroceries] = useState<Record<string, boolean>>({});
  const [logToast, setLogToast] = useState<string | null>(null);
  const [swappingSlot, setSwappingSlot] = useState<MealSlot | null>(null);
  const [portionBySlot, setPortionBySlot] = useState<Record<MealSlot, number>>({
    breakfast: 1,
    lunch: 1,
    snack: 1,
    dinner: 1,
  });

  // Hostel Mess Menu state
  const [showMessManager, setShowMessManager] = useState(false);
  const [messMenus, setMessMenus] = useState<SavedMessTemplate[]>([]);
  const [templateName, setTemplateName] = useState('Week A');
  const [rawMessText, setRawMessText] = useState('');
  const [parsingMess, setParsingMess] = useState(false);
  const [draftMessDays, setDraftMessDays] = useState<MessMenuExtract['days'] | null>(null);
  const [messStatus, setMessStatus] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setTargetCalories(user.dailyCalorieGoal);
      setTargetProtein(user.macroGoals.protein);
      setTargetCarbs(user.macroGoals.carbs);
      setTargetFat(user.macroGoals.fat);
      if (user.livingSetup === 'hostel_mess') {
        setShowMessManager(true);
      }
    }
  }, [user]);

  const loadMessAndActivePlan = useCallback(async () => {
    if (!user) return;
    const [mRes, pRes] = await Promise.all([
      apiFetch<{ menus: SavedMessTemplate[] }>('/api/mess-menu'),
      apiFetch<{ activePlan: (MealPlan & { _id: string }) | null }>('/api/planner/save'),
    ]);
    if (mRes.ok && mRes.data) setMessMenus(mRes.data.menus);
    if (pRes.ok && pRes.data?.activePlan) {
      setPlan({
        planTitle: pRes.data.activePlan.planTitle,
        dailyTargetSummary: pRes.data.activePlan.dailyTargetSummary,
        days: pRes.data.activePlan.days,
        groceryList: pRes.data.activePlan.groceryList,
      });
    }
  }, [user, apiFetch]);

  useEffect(() => {
    void loadMessAndActivePlan();
  }, [loadMessAndActivePlan]);

  function useProfileTargets() {
    if (!user) return;
    setTargetCalories(user.dailyCalorieGoal);
    setTargetProtein(user.macroGoals.protein);
    setTargetCarbs(user.macroGoals.carbs);
    setTargetFat(user.macroGoals.fat);
  }

  function toggleMealSlot(slot: MealSlot) {
    setSelectedMeals((prev) =>
      prev.includes(slot)
        ? prev.length > 1
          ? prev.filter((s) => s !== slot)
          : prev
        : [...prev, slot]
    );
  }

  async function handleMessFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingMess(true);
    setMessStatus(null);
    setError(null);

    try {
      const nameLower = file.name.toLowerCase();
      if (file.type.startsWith('image/') || /\.(png|jpg|jpeg|webp)$/i.test(nameLower)) {
        const Tesseract = await import('tesseract.js');
        const { data } = await Tesseract.recognize(file, 'eng');
        setRawMessText(data.text);
        const res = await apiFetch<{ extracted: MessMenuExtract }>('/api/mess-menu/parse', {
          method: 'POST',
          body: JSON.stringify({ rawText: data.text }),
        });
        if (res.ok && res.data?.extracted) {
          setDraftMessDays(res.data.extracted.days);
        } else {
          setError(res.error || 'Could not extract menu from photo');
        }
      } else {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/mess-menu/parse', {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });
        const json = (await res.json()) as {
          ok?: boolean;
          data?: { extracted?: MessMenuExtract };
          error?: { message?: string };
        };
        if (res.ok && json.ok && json.data?.extracted) {
          setDraftMessDays(json.data.extracted.days);
        } else {
          setError(json.error?.message || 'Failed to parse mess menu file');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read file');
    } finally {
      setParsingMess(false);
    }
  }

  async function handleParseMessText() {
    if (rawMessText.trim().length < 15) return;
    setParsingMess(true);
    setError(null);
    const res = await apiFetch<{ extracted: MessMenuExtract }>('/api/mess-menu/parse', {
      method: 'POST',
      body: JSON.stringify({ rawText: rawMessText }),
    });
    setParsingMess(false);
    if (res.ok && res.data?.extracted) {
      setDraftMessDays(res.data.extracted.days);
    } else {
      setError(res.error || 'Could not parse mess menu text');
    }
  }

  async function handleSaveMessTemplate() {
    if (!draftMessDays || !templateName.trim()) return;
    const res = await apiFetch('/api/mess-menu', {
      method: 'POST',
      body: JSON.stringify({
        templateName: templateName.trim(),
        days: draftMessDays,
        setActive: true,
      }),
    });
    if (res.ok) {
      setDraftMessDays(null);
      setRawMessText('');
      setMessStatus(`Saved & activated "${templateName.trim()}"!`);
      void loadMessAndActivePlan();
    }
  }

  async function activateMessTemplate(id: string) {
    const res = await apiFetch(`/api/mess-menu?id=${id}`, { method: 'PATCH' });
    if (res.ok) void loadMessAndActivePlan();
  }

  async function deleteMessTemplate(id: string) {
    const res = await apiFetch(`/api/mess-menu?id=${id}`, { method: 'DELETE' });
    if (res.ok) void loadMessAndActivePlan();
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);

    const res = await apiFetch<{
      plan: MealPlan;
      usedMessTemplate: string | null;
      cached?: boolean;
      cachedAt?: string;
    }>(
      '/api/planner/generate',
      {
        method: 'POST',
        body: JSON.stringify({
          days,
          dietRequest: dietRequest.trim() || 'Balanced Indian & high-protein diet',
          targets: {
            calories: targetCalories,
            protein: targetProtein,
            carbs: targetCarbs,
            fat: targetFat,
          },
          selectedMeals,
        }),
      }
    );

    setGenerating(false);
    if (!res.ok || !res.data?.plan) {
      setError(res.error || 'Could not generate meal plan');
      return;
    }

    setPlan(res.data.plan);
    setUsedMessName(res.data.usedMessTemplate);
    setPlanCacheMeta({
      cached: Boolean(res.data.cached),
      cachedAt: res.data.cachedAt,
    });
    setSelectedDay(1);
    setCheckedGroceries({});
  }

  async function handleSaveActivePlan() {
    if (!plan) return;
    setSavingPlan(true);
    const res = await apiFetch('/api/planner/save', {
      method: 'POST',
      body: JSON.stringify({
        plan,
        targets: {
          calories: targetCalories,
          protein: targetProtein,
          carbs: targetCarbs,
          fat: targetFat,
        },
        selectedMeals,
      }),
    });
    setSavingPlan(false);
    if (res.ok) {
      setLogToast('Saved as Active Plan! (Planned meals are NOT logged until you confirm eating them.)');
    }
  }

  async function handleSwapSingleMeal(
    slot: MealSlot,
    currentMeal: { name: string; calories: number; protein: number }
  ) {
    if (!plan || !activeDayData) return;
    setSwappingSlot(slot);
    const res = await apiFetch<{
      meal: {
        name: string;
        portion: string;
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
      };
    }>('/api/planner/regenerate-meal', {
      method: 'POST',
      body: JSON.stringify({
        mealType: slot,
        currentMealName: currentMeal.name,
        targetCalories: currentMeal.calories || 450,
        targetProtein: currentMeal.protein || 25,
        reason: 'User requested a different option / mess item unavailable',
      }),
    });
    setSwappingSlot(null);

    if (!res.ok || !res.data?.meal) return;
    const newMeal = res.data.meal;

    setPlan((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        days: prev.days.map((d) => {
          if (d.dayNumber !== activeDayData.dayNumber) return d;
          const updatedMeals = { ...d.meals, [slot]: newMeal };
          return {
            ...d,
            meals: updatedMeals,
            totalCalories:
              updatedMeals.breakfast.calories +
              updatedMeals.lunch.calories +
              updatedMeals.snack.calories +
              updatedMeals.dinner.calories,
            totalProtein:
              updatedMeals.breakfast.protein +
              updatedMeals.lunch.protein +
              updatedMeals.snack.protein +
              updatedMeals.dinner.protein,
          };
        }),
      };
    });
  }

  async function handleLogPlannedMeal(
    mealType: MealSlot,
    meal: {
      name: string;
      portion: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    }
  ) {
    setLogToast(null);
    const fraction = portionBySlot[mealType] ?? 1;
    const res = await apiFetch('/api/logs', {
      method: 'POST',
      body: JSON.stringify({
        productName: `${meal.name} (${meal.portion}${fraction < 1 ? ` · ${Math.round(fraction * 100)}%` : ''})`,
        brand: 'Confirmed from Plan',
        mealType,
        servings: 1,
        dataSource: 'ai_estimated',
        confidence: 'medium',
        nutrients: {
          calories: Math.round(meal.calories * fraction),
          protein: Math.round(meal.protein * fraction * 10) / 10,
          carbs: Math.round(meal.carbs * fraction * 10) / 10,
          fat: Math.round(meal.fat * fraction * 10) / 10,
        },
      }),
    });
    if (res.ok) {
      setLogToast(
        `Confirmed & logged ${Math.round(fraction * 100)}% of "${meal.name}" to today's ${mealType}!`
      );
    }
  }

  function toggleGrocery(key: string) {
    setCheckedGroceries((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const activeDayData = plan?.days.find((d) => d.dayNumber === selectedDay) ?? plan?.days[0];

  return (
    <AppShell
      title="Goal-Based Meal Planner"
      subtitle="Plan around your targets & living setup (Planned ≠ Consumed until you confirm)."
    >
      {loading ? (
        <div className="vida-card" style={{ padding: 32 }}>Loading planner...</div>
      ) : !user ? (
        <div className="vida-card" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Sign in to plan your meals</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
            Create goal-based meal plans, upload your hostel mess menu, and compare Planned vs Actual.
          </p>
          <Link href="/login" style={styles.primaryBtn}>
            Sign In
          </Link>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={styles.stack}
        >
          {/* Hostel Mess Mode Banner / Toggle */}
          <section className="vida-card" style={styles.messCard}>
            <div style={styles.messHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FileSpreadsheet size={18} color="#2E6A38" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                    Hostel / PG Mess Menu Templates
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Living Setup: <strong>{(user.livingSetup ?? 'home_kitchen').replace('_', ' ')}</strong> ·{' '}
                    {messMenus.find((m) => m.isActive)
                      ? `Active Menu: ${messMenus.find((m) => m.isActive)!.templateName}`
                      : 'No active mess menu'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMessManager((v) => !v)}
                style={styles.outlineBtn}
              >
                {showMessManager ? 'Hide Mess Menu' : 'Upload / Manage Mess Menu'}
              </button>
            </div>

            {messStatus && <div style={styles.toastBox}>{messStatus}</div>}

            {showMessManager && (
              <div style={styles.messBody}>
                {messMenus.length > 0 && (
                  <div style={styles.templatesRow}>
                    {messMenus.map((m) => (
                      <div
                        key={m._id}
                        style={{
                          ...styles.templateChip,
                          background: m.isActive ? '#1E462B' : '#FAF8F3',
                          color: m.isActive ? '#FFFFFF' : '#18181B',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => void activateMessTemplate(m._id)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'inherit',
                            fontWeight: 600,
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          {m.isActive ? '✓ ' : ''}
                          {m.templateName} ({m.days.length}d)
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteMessTemplate(m._id)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: m.isActive ? '#FCA5A5' : '#EF4444',
                            cursor: 'pointer',
                            display: 'flex',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div style={styles.uploadRow}>
                  <input
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Template name (e.g. Week A)"
                    style={{ ...styles.input, maxWidth: 200 }}
                  />
                  <label style={styles.uploadLabel}>
                    <Upload size={14} />
                    <span>
                      {parsingMess
                        ? 'Extracting Menu...'
                        : 'Upload PDF / Excel / CSV / Photo'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.xlsx,.xls,.csv,.txt,image/*"
                      onChange={(e) => void handleMessFileUpload(e)}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                <textarea
                  rows={2}
                  value={rawMessText}
                  onChange={(e) => setRawMessText(e.target.value)}
                  placeholder="Or paste your weekly mess menu text here..."
                  style={styles.textarea}
                />
                {rawMessText.trim().length >= 15 && (
                  <button
                    type="button"
                    disabled={parsingMess}
                    onClick={() => void handleParseMessText()}
                    style={styles.outlineBtn}
                  >
                    Extract Weekly Menu from Text
                  </button>
                )}

                {/* Editable Extraction Preview */}
                {draftMessDays && (
                  <div style={styles.draftBox}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>
                      Review & Edit Extracted Menu ({templateName})
                    </div>
                    <div style={styles.draftGrid}>
                      {draftMessDays.map((d, dIdx) => (
                        <div key={d.day} style={styles.draftDayCard}>
                          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                            {d.day}
                          </div>
                          {(['breakfast', 'lunch', 'snacks', 'dinner'] as const).map((slot) => (
                            <label key={slot} style={styles.draftLabel}>
                              {slot.toUpperCase()}
                              <input
                                value={d[slot].join(', ')}
                                onChange={(e) => {
                                  const items = e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean);
                                  setDraftMessDays((prev) =>
                                    prev
                                      ? prev.map((row, idx) =>
                                          idx === dIdx ? { ...row, [slot]: items } : row
                                        )
                                      : null
                                  );
                                }}
                                style={styles.draftInput}
                              />
                            </label>
                          ))}
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSaveMessTemplate()}
                      style={{ ...styles.primaryBtn, marginTop: 12 }}
                    >
                      <BookmarkCheck size={15} />
                      <span>Save & Activate Mess Template</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Planning Preferences Form */}
          <form onSubmit={handleGenerate} className="vida-card" style={styles.formCard}>
            <div style={styles.prefHeader}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
                Create Your Meal Plan
              </h2>
              <button
                type="button"
                onClick={useProfileTargets}
                style={styles.outlineBtn}
              >
                <Flame size={13} color="#EA580C" />
                <span>Use my daily targets</span>
              </button>
            </div>

            <div>
              <div style={styles.label}>1. What are you planning for?</div>
              <div style={styles.daysRow}>
                {([1, 3, 7] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    style={{
                      ...styles.dayChip,
                      background: days === d ? '#1E462B' : '#FAF8F3',
                      color: days === d ? '#FFFFFF' : '#18181B',
                    }}
                  >
                    <CalendarDays size={14} />
                    <span>{d === 1 ? 'Today (1 Day)' : `Next ${d} Days`}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={styles.label}>2. Daily nutritional targets</div>
              <div style={styles.targetsGrid}>
                <label style={styles.miniLabel}>
                  Calories (kcal)
                  <input
                    type="number"
                    min={800}
                    max={10000}
                    value={targetCalories}
                    onChange={(e) => setTargetCalories(Number(e.target.value))}
                    style={styles.input}
                  />
                </label>
                <label style={styles.miniLabel}>
                  Protein (g)
                  <input
                    type="number"
                    min={0}
                    value={targetProtein}
                    onChange={(e) => setTargetProtein(Number(e.target.value))}
                    style={styles.input}
                  />
                </label>
                <label style={styles.miniLabel}>
                  Carbohydrates (g)
                  <input
                    type="number"
                    min={0}
                    value={targetCarbs}
                    onChange={(e) => setTargetCarbs(Number(e.target.value))}
                    style={styles.input}
                  />
                </label>
                <label style={styles.miniLabel}>
                  Fat (g)
                  <input
                    type="number"
                    min={0}
                    value={targetFat}
                    onChange={(e) => setTargetFat(Number(e.target.value))}
                    style={styles.input}
                  />
                </label>
              </div>
            </div>

            <div>
              <div style={styles.label}>3. Which meals should VIDA plan?</div>
              <div style={styles.daysRow}>
                {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map((slot) => {
                  const active = selectedMeals.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => toggleMealSlot(slot)}
                      style={{
                        ...styles.dayChip,
                        background: active ? '#EBF6E8' : '#FAF8F3',
                        borderColor: active ? '#58A52A' : 'var(--border-warm)',
                        color: '#18181B',
                      }}
                    >
                      {active && <Check size={13} color="#2E6A38" />}
                      <span style={{ textTransform: 'capitalize' }}>{slot}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={styles.label}>
                4. Diet notes or cuisine preference{' '}
                <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
                  (Write in any language — output is in English)
                </span>
              </div>
              <textarea
                rows={2}
                value={dietRequest}
                onChange={(e) => setDietRequest(e.target.value)}
                placeholder='e.g. "Ghar ka khana, high protein veg" or "Use my mess menu + cheap protein add-ons under ₹50"'
                style={styles.textarea}
              />
              <div style={styles.presetRow}>
                {PRESET_DIETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDietRequest(p)}
                    style={styles.presetChip}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {error && <div style={styles.errorBox}>{error}</div>}

            <button type="submit" disabled={generating} style={styles.primaryBtn}>
              <Sparkles size={16} />
              <span>
                {generating
                  ? `Generating ${days}-day plan...`
                  : `Generate ${days}-Day Plan`}
              </span>
            </button>
          </form>

          {logToast && (
            <div style={styles.toastBox}>
              <span>{logToast}</span>
              <Link href="/tracker" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                View Journal →
              </Link>
            </div>
          )}

          {/* Generated Plan & Grocery List */}
          {plan && activeDayData && (
            <div style={styles.resultGrid}>
              <section className="vida-card" style={styles.card}>
                <div style={styles.planHeader}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{plan.planTitle}</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {plan.dailyTargetSummary}
                      {usedMessName ? ` · Adapted to Mess: ${usedMessName}` : ''}
                      {planCacheMeta?.cachedAt
                        ? ` · ${planCacheMeta.cached ? 'Cached' : 'Generated'} ${formatCacheTimestamp(planCacheMeta.cachedAt)}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingPlan}
                    onClick={() => void handleSaveActivePlan()}
                    style={styles.outlineBtn}
                  >
                    <BookmarkCheck size={14} />
                    <span>{savingPlan ? 'Saving...' : 'Save as Active Plan'}</span>
                  </button>
                </div>

                {plan.days.length > 1 && (
                  <div style={styles.dayTabs}>
                    {plan.days.map((d) => (
                      <button
                        key={d.dayNumber}
                        type="button"
                        onClick={() => setSelectedDay(d.dayNumber)}
                        style={{
                          ...styles.dayTabBtn,
                          background: selectedDay === d.dayNumber ? '#1E462B' : '#FAF8F3',
                          color: selectedDay === d.dayNumber ? '#FFFFFF' : '#18181B',
                        }}
                      >
                        {d.dayLabel}
                      </button>
                    ))}
                  </div>
                )}

                <div style={styles.dayTotalsPill}>
                  <UtensilsCrossed size={14} color="#2E6A38" />
                  <span>
                    Planned: <strong>{Math.round(activeDayData.totalCalories)} kcal</strong> ·{' '}
                    <strong>{Math.round(activeDayData.totalProtein)}g Protein</strong>
                  </span>
                </div>

                <div style={styles.mealsList}>
                  {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map((slot) => {
                    const meal = activeDayData.meals[slot];
                    return (
                      <div key={slot} style={styles.mealRow}>
                        <div style={{ flex: 1 }}>
                          <div style={styles.mealSlot}>{slot.toUpperCase()}</div>
                          <div style={{ fontWeight: 700, fontSize: 14.5 }}>{meal.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {meal.portion} · {Math.round(meal.calories)} kcal ·{' '}
                            {Math.round(meal.protein)}g P · {Math.round(meal.carbs)}g C ·{' '}
                            {Math.round(meal.fat)}g F
                          </div>
                        </div>
                        {meal.calories > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <select
                              value={portionBySlot[slot]}
                              onChange={(e) =>
                                setPortionBySlot((prev) => ({
                                  ...prev,
                                  [slot]: Number(e.target.value),
                                }))
                              }
                              style={styles.portionSelect}
                              title="Portion eaten"
                            >
                              <option value={0.5}>50%</option>
                              <option value={0.75}>75%</option>
                              <option value={1}>100%</option>
                            </select>
                            <button
                              type="button"
                              disabled={swappingSlot === slot}
                              onClick={() => void handleSwapSingleMeal(slot, meal)}
                              style={styles.swapBtn}
                              title="Regenerate / substitute this meal"
                            >
                              <RefreshCw size={12} />
                              <span>{swappingSlot === slot ? '...' : 'Swap'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLogPlannedMeal(slot, meal)}
                              style={styles.logMealBtn}
                            >
                              <Plus size={13} />
                              <span>I Ate This</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Auto-Generated Grocery List */}
              <section className="vida-card" style={styles.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <ShoppingBasket size={18} color="#2E6A38" />
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
                    Grocery & Add-On List
                  </h2>
                </div>

                <div style={styles.groceryCats}>
                  {plan.groceryList.map((group) => (
                    <div key={group.category} style={styles.groceryGroup}>
                      <div style={styles.catTitle}>{group.category}</div>
                      <div style={styles.itemsCol}>
                        {group.items.map((item, idx) => {
                          const key = `${group.category}-${idx}`;
                          const done = Boolean(checkedGroceries[key]);
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => toggleGrocery(key)}
                              style={{
                                ...styles.groceryItem,
                                textDecoration: done ? 'line-through' : 'none',
                                opacity: done ? 0.55 : 1,
                              }}
                            >
                              <span
                                style={{
                                  ...styles.checkBox,
                                  background: done ? '#2E6A38' : '#FFFFFF',
                                  borderColor: done ? '#2E6A38' : '#D4D4D8',
                                }}
                              >
                                {done && <Check size={11} color="#FFFFFF" />}
                              </span>
                              <span>{item}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </motion.div>
      )}
    </AppShell>
  );
}

const styles: Record<string, React.CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column', gap: 18 },
  messCard: { padding: 18, display: 'flex', flexDirection: 'column', gap: 12 },
  messHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  messBody: { display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 6 },
  templatesRow: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  templateChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '5px 12px',
  },
  uploadRow: { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' },
  uploadLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: '8px 14px',
    fontSize: 12.5,
    fontWeight: 600,
    color: '#1E462B',
    cursor: 'pointer',
  },
  draftBox: {
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: 14,
  },
  draftGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 10,
  },
  draftDayCard: {
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  draftLabel: {
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    fontSize: 10,
    fontWeight: 700,
    color: '#52525B',
  },
  draftInput: {
    padding: '6px 8px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 12,
  },
  formCard: { padding: 22, display: 'flex', flexDirection: 'column', gap: 16 },
  prefHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  outlineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    color: '#18181B',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '7px 14px',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  targetsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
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
  input: {
    padding: '8px 12px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 13.5,
  },
  label: { fontSize: 13.5, fontWeight: 700, marginBottom: 8 },
  daysRow: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  dayChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '8px 15px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  textarea: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 13.5,
    resize: 'vertical',
    outline: 'none',
  },
  presetRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  presetChip: {
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '5px 11px',
    fontSize: 11.5,
    color: '#3F3F46',
    cursor: 'pointer',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    background: '#1E462B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '11px 20px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    alignSelf: 'flex-start',
  },
  errorBox: {
    background: 'var(--accent-red-soft)',
    color: 'var(--accent-red)',
    padding: '10px 14px',
    borderRadius: 0,
    fontSize: 13,
  },
  toastBox: {
    background: 'var(--accent-green-soft)',
    color: '#166534',
    padding: '11px 16px',
    borderRadius: 0,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 13,
  },
  resultGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: 18,
    alignItems: 'start',
  },
  card: { padding: 20 },
  planHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  dayTabs: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 },
  dayTabBtn: {
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '6px 14px',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  dayTotalsPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '6px 12px',
    fontSize: 12.5,
    marginBottom: 14,
  },
  mealsList: { display: 'flex', flexDirection: 'column', gap: 10 },
  mealRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '12px 14px',
    borderRadius: 0,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
  },
  mealSlot: {
    fontSize: 10.5,
    fontWeight: 700,
    color: '#2E6A38',
    letterSpacing: '0.04em',
    marginBottom: 2,
  },
  logMealBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    background: '#42793E',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '6px 12px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  swapBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    background: '#FFFFFF',
    color: '#18181B',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '5px 10px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  portionSelect: {
    padding: '5px 8px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: 600,
  },
  groceryCats: { display: 'flex', flexDirection: 'column', gap: 14 },
  groceryGroup: { background: '#FAF8F3', borderRadius: 0, padding: 12 },
  catTitle: { fontSize: 13, fontWeight: 700, marginBottom: 8, color: '#1E462B' },
  itemsCol: { display: 'flex', flexDirection: 'column', gap: 6 },
  groceryItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    border: 'none',
    background: 'transparent',
    padding: '3px 0',
    fontSize: 13,
    textAlign: 'left',
    cursor: 'pointer',
    color: '#18181B',
  },
  checkBox: {
    width: 16,
    height: 16,
    borderRadius: 0,
    border: '1.5px solid',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
};
