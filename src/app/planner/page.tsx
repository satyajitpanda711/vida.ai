'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  CalendarDays,
  Check,
  Flame,
  Plus,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import type { MealPlan } from '@/lib/schemas';

const PRESET_DIETS = [
  'Indian high-protein vegetarian (paneer, dal, dahi, soya)',
  'Gym fat-loss Indian non-veg (eggs, chicken, dal, roti)',
  'Ghar ka khana light & balanced, no fried food',
  'Budget student high-protein meals',
];

export default function PlannerPage() {
  const { user, loading, apiFetch } = useAuth();
  const [days, setDays] = useState<1 | 3 | 7>(1);
  const [dietRequest, setDietRequest] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [selectedDay, setSelectedDay] = useState(1);
  const [checkedGroceries, setCheckedGroceries] = useState<Record<string, boolean>>({});
  const [logToast, setLogToast] = useState<string | null>(null);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setPlan(null);

    const res = await apiFetch<{ plan: MealPlan }>('/api/planner/generate', {
      method: 'POST',
      body: JSON.stringify({
        days,
        dietRequest: dietRequest.trim() || 'Balanced Indian & high-protein diet',
      }),
    });

    setGenerating(false);
    if (!res.ok || !res.data?.plan) {
      setError(res.error || 'Could not generate meal plan');
      return;
    }

    setPlan(res.data.plan);
    setSelectedDay(1);
    setCheckedGroceries({});
  }

  async function handleLogPlannedMeal(
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack',
    meal: { name: string; portion: string; calories: number; protein: number; carbs: number; fat: number }
  ) {
    setLogToast(null);
    const res = await apiFetch('/api/logs', {
      method: 'POST',
      body: JSON.stringify({
        productName: `${meal.name} (${meal.portion})`,
        brand: 'AI Meal Plan',
        mealType,
        servings: 1,
        nutrients: {
          calories: meal.calories,
          protein: meal.protein,
          carbs: meal.carbs,
          fat: meal.fat,
        },
      }),
    });
    if (res.ok) {
      setLogToast(`Logged "${meal.name}" to today's ${mealType}!`);
    }
  }

  function toggleGrocery(key: string) {
    setCheckedGroceries((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const activeDayData = plan?.days.find((d) => d.dayNumber === selectedDay) ?? plan?.days[0];

  return (
    <AppShell
      title="AI Meal Planner"
      subtitle="Ask in any language — get a tailored meal plan & grocery list in English."
    >
      {loading ? (
        <div className="vida-card" style={{ padding: 32 }}>Loading planner...</div>
      ) : !user ? (
        <div className="vida-card" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Sign in to generate your meal plan</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
            Your plan is tailored to your saved calorie, protein, and dietary preferences.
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
          {/* Ask-First Configuration Card */}
          <form onSubmit={handleGenerate} className="vida-card" style={styles.formCard}>
            <div style={styles.targetsBanner}>
              <span>
                <Flame size={14} color="#EA580C" /> Target:{' '}
                <strong>{user.dailyCalorieGoal} kcal</strong> ·{' '}
                <strong>{user.macroGoals.protein}g Protein</strong>
              </span>
              {user.dietaryPreferences.length > 0 && (
                <span style={{ color: '#2E6A38', fontWeight: 600 }}>
                  Preferences: {user.dietaryPreferences.join(', ')}
                </span>
              )}
            </div>

            <div>
              <div style={styles.label}>1. How many days do you want?</div>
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
                    <span>{d === 1 ? '1 Day' : `${d} Days`}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={styles.label}>
                2. What type of diet do you want?{' '}
                <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
                  (Write in any language — Hindi, Hinglish, Marathi, Tamil, English, etc. Output is in English)
                </span>
              </div>
              <textarea
                rows={3}
                value={dietRequest}
                onChange={(e) => setDietRequest(e.target.value)}
                placeholder='e.g. "Ghar ka khana, high protein veg, no paneer at night" or "मुझे वजन कम करने के लिए शाकाहारी डाइट चाहिए"'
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
                  ? `Generating ${days}-day plan & grocery list...`
                  : `Generate ${days}-Day Meal Plan`}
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
              {/* Meal Plan Column */}
              <section className="vida-card" style={styles.card}>
                <div style={styles.planHeader}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{plan.planTitle}</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {plan.dailyTargetSummary}
                    </p>
                  </div>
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
                    {activeDayData.dayLabel} Total:{' '}
                    <strong>{Math.round(activeDayData.totalCalories)} kcal</strong> ·{' '}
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
                        <button
                          type="button"
                          onClick={() => void handleLogPlannedMeal(slot, meal)}
                          style={styles.logMealBtn}
                        >
                          <Plus size={13} />
                          <span>Log</span>
                        </button>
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
                    Grocery Shopping List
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
  formCard: { padding: 22, display: 'flex', flexDirection: 'column', gap: 16 },
  targetsBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    borderRadius: 12,
    padding: '10px 14px',
    fontSize: 13,
  },
  label: { fontSize: 13.5, fontWeight: 700, marginBottom: 8 },
  daysRow: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  dayChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    border: '1px solid var(--border-warm)',
    borderRadius: 999,
    padding: '9px 16px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  textarea: {
    width: '100%',
    padding: '11px 14px',
    borderRadius: 14,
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
    borderRadius: 999,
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
    borderRadius: 14,
    padding: '12px 20px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    alignSelf: 'flex-start',
  },
  errorBox: {
    background: 'var(--accent-red-soft)',
    color: 'var(--accent-red)',
    padding: '10px 14px',
    borderRadius: 12,
    fontSize: 13,
  },
  toastBox: {
    background: 'var(--accent-green-soft)',
    color: '#166534',
    padding: '11px 16px',
    borderRadius: 14,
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
  planHeader: { marginBottom: 14 },
  dayTabs: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 },
  dayTabBtn: {
    border: '1px solid var(--border-warm)',
    borderRadius: 999,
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
    borderRadius: 999,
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
    borderRadius: 14,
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
    borderRadius: 999,
    padding: '6px 12px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  groceryCats: { display: 'flex', flexDirection: 'column', gap: 14 },
  groceryGroup: {
    background: '#FAF8F3',
    borderRadius: 14,
    padding: 12,
  },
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
    borderRadius: 5,
    border: '1.5px solid',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
};
