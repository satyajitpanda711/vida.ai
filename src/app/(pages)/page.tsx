'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Droplets, Flame, Plus, ScanBarcode, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { LandingView } from '@/components/LandingView';

interface LogItem {
  _id: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  customName?: string | null;
  productName?: string | null;
  portionLabel?: string | null;
  nutrientSnapshot: {
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
  };
}

interface LogsResponse {
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  logs: LogItem[];
}

interface CalorieReportResponse {
  averageDaily: { calories: number };
  dailyBreakdown: Array<{ date: string; calories: number }>;
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function DashboardPage() {
  const { user, loading, apiFetch } = useAuth();
  const [greeting, setGreeting] = useState('Welcome back');
  const [todayTotals, setTodayTotals] = useState({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });
  const [recentLogs, setRecentLogs] = useState<LogItem[]>([]);
  const [mealCalories, setMealCalories] = useState({
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snack: 0,
  });
  const [weeklyBars, setWeeklyBars] = useState<Array<{ label: string; calories: number }>>(
    WEEK_DAYS.map((d) => ({ label: d, calories: 0 }))
  );
  const [weeklyAvg, setWeeklyAvg] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [proteinNudge, setProteinNudge] = useState<string | null>(null);
  const [waterMl, setWaterMl] = useState(0);
  const [waterGoalMl, setWaterGoalMl] = useState(2500);
  const [plannedDay, setPlannedDay] = useState<{
    calories: number;
    protein: number;
  } | null>(null);
  const [todayMess, setTodayMess] = useState<{
    templateName: string;
    dayName: string;
    lunch: string[];
    dinner: string[];
  } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const hour = new Date().getHours();
      setGreeting(
        hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
      );
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!user) return;

    const todayStr = new Date().toISOString().slice(0, 10);

    void apiFetch<LogsResponse>(`/api/logs?date=${todayStr}`).then((res) => {
      if (res.ok && res.data) {
        setTodayTotals({
          calories: Math.round(res.data.totals.calories),
          protein: Math.round(res.data.totals.protein),
          carbs: Math.round(res.data.totals.carbs),
          fat: Math.round(res.data.totals.fat),
        });
        setRecentLogs(res.data.logs.slice(0, 4));

        const perMeal = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
        for (const item of res.data.logs) {
          perMeal[item.mealType] += item.nutrientSnapshot.calories ?? 0;
        }
        setMealCalories({
          breakfast: Math.round(perMeal.breakfast),
          lunch: Math.round(perMeal.lunch),
          dinner: Math.round(perMeal.dinner),
          snack: Math.round(perMeal.snack),
        });
      }
    });

    void apiFetch<CalorieReportResponse>(
      '/api/reports/calories?days=7&includeInsights=false'
    ).then((res) => {
      if (res.ok && res.data) {
        setWeeklyAvg(Math.round(res.data.averageDaily.calories));
        const map = new Map<string, number>();
        for (const d of res.data.dailyBreakdown) {
          const dayName = new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-US', {
            weekday: 'short',
          });
          map.set(dayName, Math.round(d.calories));
        }
        setWeeklyBars(
          WEEK_DAYS.map((day) => ({
            label: day,
            calories: map.get(day) ?? 0,
          }))
        );
      }
    });

    void apiFetch<{ streakDays: number; proteinNudge: string | null }>(
      '/api/stats/streak'
    ).then((res) => {
      if (res.ok && res.data) {
        setStreakDays(res.data.streakDays);
        setProteinNudge(res.data.proteinNudge);
      }
    });

    void apiFetch<{ totalMl: number; goalMl: number }>(
      `/api/water?date=${todayStr}`
    ).then((res) => {
      if (res.ok && res.data) {
        setWaterMl(res.data.totalMl);
        setWaterGoalMl(res.data.goalMl);
      }
    });

    void apiFetch<{
      activePlan: {
        days: Array<{ totalCalories: number; totalProtein: number }>;
      } | null;
    }>('/api/planner/save').then((res) => {
      if (res.ok && res.data?.activePlan?.days?.[0]) {
        setPlannedDay({
          calories: Math.round(res.data.activePlan.days[0].totalCalories),
          protein: Math.round(res.data.activePlan.days[0].totalProtein),
        });
      }
    });

    if (user.livingSetup === 'hostel_mess') {
      void apiFetch<{
        activeMenu: {
          templateName: string;
          days: Array<{
            day: string;
            lunch: string[];
            dinner: string[];
          }>;
        } | null;
      }>('/api/mess-menu').then((res) => {
        if (res.ok && res.data?.activeMenu) {
          const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' });
          const match =
            res.data.activeMenu.days.find((d) => d.day === weekday) ??
            res.data.activeMenu.days[0];
          if (match) {
            setTodayMess({
              templateName: res.data.activeMenu.templateName,
              dayName: match.day,
              lunch: match.lunch,
              dinner: match.dinner,
            });
          }
        }
      });
    }
  }, [user, apiFetch]);

  async function quickAddWater() {
    const res = await apiFetch('/api/water', {
      method: 'POST',
      body: JSON.stringify({ amountMl: 250 }),
    });
    if (res.ok) {
      setWaterMl((prev) => prev + 250);
    }
  }

  if (!loading && !user) {
    return <LandingView />;
  }

  const firstName = user?.name?.split(' ')[0] ?? 'there';
  const calorieGoal = user?.dailyCalorieGoal ?? 2000;
  const macroGoals = user?.macroGoals ?? { protein: 120, carbs: 225, fat: 65 };
  const maxBarCalories = Math.max(...weeklyBars.map((b) => b.calories), calorieGoal, 1500);
  const hasWeeklyData = weeklyBars.some((b) => b.calories > 0);
  const progressPct = Math.min(
    Math.round((todayTotals.calories / Math.max(calorieGoal, 1)) * 100),
    100
  );

  return (
    <AppShell
      title={`${greeting}, ${firstName}`}
      subtitle="Your daily food intelligence overview — understand what you eat and stay balanced."
    >
      <div style={styles.dashboardStack}>
        {/* 1. Prominent Analyze Your Food Banner (Olive-Green Editorial Feature) */}
        <section style={styles.analyzeBanner}>
          <div style={styles.analyzeLeft}>
            <div style={styles.eyebrowLight}>CORE INTELLIGENCE</div>
            <h2 style={styles.analyzeTitle}>Analyze Your Food</h2>
            <p style={styles.analyzeDesc}>
              Upload a meal photo, scan a packaged barcode, or describe what&apos;s on your plate for real ingredient explanations and macro estimates.
            </p>
            <div style={styles.analyzeActions}>
              <Link href="/scan" style={styles.blackBtn}>
                <ScanBarcode size={16} />
                <span>Analyze Food</span>
                <ArrowUpRight size={15} />
              </Link>
              <Link href="/tracker" style={styles.whiteOutlineBtn}>
                <Plus size={15} />
                <span>Open Journal</span>
              </Link>
            </div>
          </div>

          <div style={styles.analyzeImgWrap}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero_indian_meal.jpg"
              alt="Indian meal bowl with basmati rice, spiced protein, and fresh vegetables"
              style={styles.analyzeImg}
            />
          </div>
        </section>

        {/* 2. Daily Nutrition Progress & Macro Breakdown */}
        <section style={styles.nutritionGrid}>
          <div style={styles.cardWhite}>
            <div style={styles.cardHeader}>
              <div style={styles.eyebrow}>DAILY NUTRITION PROGRESS</div>
              <Link href="/tracker" style={styles.inlineLink}>
                <span>Journal</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            <div style={styles.calorieRow}>
              <span className="font-mono-tabular" style={styles.bigCalorie}>
                {todayTotals.calories.toLocaleString()}
              </span>
              <span className="font-mono-tabular" style={styles.calorieTarget}>
                / {calorieGoal.toLocaleString()} kcal ({progressPct}%)
              </span>
            </div>

            <div style={styles.progressTrack}>
              <div style={{ ...styles.progressFill, width: `${progressPct}%` }} />
            </div>

            <div style={styles.macroGrid}>
              <MacroStat label="Protein" current={todayTotals.protein} target={macroGoals.protein} />
              <MacroStat label="Carbs" current={todayTotals.carbs} target={macroGoals.carbs} />
              <MacroStat label="Fat" current={todayTotals.fat} target={macroGoals.fat} />
            </div>
          </div>

          {/* Hydration, Streak & Personalized Insight */}
          <div style={styles.cardBlack}>
            <div style={styles.eyebrowLight}>DAILY RHYTHM &amp; INSIGHTS</div>
            <div style={styles.rhythmStats}>
              <div style={styles.rhythmRow}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Flame size={15} color="#B7BD45" /> Logging streak
                </span>
                <strong className="font-mono-tabular">{streakDays} days</strong>
              </div>
              <div style={styles.rhythmRow}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Droplets size={15} color="#B7BD45" /> Water intake
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="font-mono-tabular">
                    {waterMl} / {waterGoalMl} ml
                  </span>
                  <button
                    type="button"
                    onClick={() => void quickAddWater()}
                    style={styles.waterBtn}
                  >
                    +250ml
                  </button>
                </div>
              </div>
            </div>

            {proteinNudge && (
              <div style={styles.nudgeBox}>
                <Sparkles size={14} color="#B7BD45" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{proteinNudge}</span>
              </div>
            )}

            <Link href="/reports" style={styles.whiteBtn}>
              <span>View Weekly Insights</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>

        {/* 3. Recent Meals & Weekly Progress */}
        <section style={styles.twoColGrid}>
          {/* Recent Meals & Today's Slots */}
          <div style={styles.cardWhite}>
            <div style={styles.cardHeader}>
              <div style={styles.eyebrow}>RECENT MEALS &amp; TODAY&apos;S SLOTS</div>
              <Link href="/tracker" style={styles.inlineLink}>
                <span>Manage</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            <div style={styles.slotStrip}>
              <SlotBox label="Breakfast" kcal={mealCalories.breakfast} />
              <SlotBox label="Lunch" kcal={mealCalories.lunch} />
              <SlotBox label="Dinner" kcal={mealCalories.dinner} />
              <SlotBox label="Snack" kcal={mealCalories.snack} />
            </div>

            {recentLogs.length === 0 ? (
              <div style={styles.emptyBox}>
                No meals logged today yet. Analyze a meal or add an entry from your Journal.
              </div>
            ) : (
              <div style={styles.recentList}>
                {recentLogs.map((log) => (
                  <div key={log._id} style={styles.recentRow}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 500, color: '#111111' }}>
                        {log.customName || log.productName || 'Logged meal'}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#6E6E6B', textTransform: 'capitalize' }}>
                        {log.mealType}
                        {log.portionLabel ? ` · ${log.portionLabel}` : ''}
                      </div>
                    </div>
                    <span className="font-mono-tabular" style={{ fontSize: 13, color: '#111111' }}>
                      {Math.round(log.nutrientSnapshot.calories ?? 0)} kcal
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Weekly Pattern & Ingredient Intelligence Preview */}
          <div style={styles.cardWhite}>
            <div style={styles.cardHeader}>
              <div style={styles.eyebrow}>THIS WEEK&apos;S PATTERN</div>
              <span className="font-mono-tabular" style={{ fontSize: 12, color: '#6E6E6B' }}>
                Avg {weeklyAvg.toLocaleString()} kcal
              </span>
            </div>

            {!hasWeeklyData ? (
              <div style={styles.emptyBox}>
                Log meals across the week to see your 7-day calorie pattern here.
              </div>
            ) : (
              <div style={styles.chartArea}>
                {weeklyBars.map((bar) => {
                  const heightPct = Math.max(
                    Math.round((bar.calories / maxBarCalories) * 100),
                    bar.calories > 0 ? 12 : 6
                  );
                  return (
                    <div key={bar.label} style={styles.barCol}>
                      <div style={styles.barTrack}>
                        <div
                          title={`${bar.label}: ${bar.calories} kcal`}
                          style={{
                            ...styles.barFill,
                            height: `${heightPct}%`,
                            background: bar.calories > 0 ? '#66752A' : '#E8E8E5',
                          }}
                        />
                      </div>
                      <span style={styles.barLabel}>{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Ingredient Intelligence Preview */}
            <div style={styles.intelPreview}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/bowl_chicken_rice.jpg"
                alt="Ingredient intelligence preview"
                style={styles.intelThumb}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111111' }}>
                  Ingredient Intelligence
                </div>
                <div style={{ fontSize: 12, color: '#6E6E6B', marginTop: 2 }}>
                  Inspect how ingredients affect satiety, blood sugar, and daily goals.
                </div>
              </div>
              <Link href="/scan" style={styles.inlineLink}>
                <span>Inspect</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            {plannedDay && (
              <div style={styles.metaNote}>
                <strong>Planned vs. Actual:</strong> Planned{' '}
                <span className="font-mono-tabular">{plannedDay.calories} kcal</span> (
                {plannedDay.protein}g P) · Actual{' '}
                <span className="font-mono-tabular">{todayTotals.calories} kcal</span> (
                {todayTotals.protein}g P)
              </div>
            )}

            {todayMess && (
              <div style={styles.metaNote}>
                <strong>Today&apos;s Mess ({todayMess.dayName}):</strong> Lunch:{' '}
                {todayMess.lunch.join(', ') || '—'} · Dinner:{' '}
                {todayMess.dinner.join(', ') || '—'}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function MacroStat({
  label,
  current,
  target,
}: {
  label: string;
  current: number;
  target: number;
}) {
  return (
    <div style={styles.macroCell}>
      <div style={{ fontSize: 11.5, color: '#6E6E6B', fontWeight: 500 }}>{label}</div>
      <div className="font-mono-tabular" style={{ fontSize: 15, fontWeight: 600, marginTop: 4 }}>
        {current}
        <span style={{ fontSize: 12, fontWeight: 400, color: '#6E6E6B' }}> / {target} g</span>
      </div>
    </div>
  );
}

function SlotBox({ label, kcal }: { label: string; kcal: number }) {
  return (
    <div style={styles.slotBox}>
      <div style={{ fontSize: 11, color: '#6E6E6B' }}>{label}</div>
      <div className="font-mono-tabular" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
        {kcal} kcal
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  dashboardStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  analyzeBanner: {
    background: '#66752A',
    color: '#FFFFFF',
    border: '1px solid #283D16',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    alignItems: 'stretch',
  },
  analyzeLeft: {
    padding: 28,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 12,
  },
  analyzeTitle: {
    margin: 0,
    fontSize: 32,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    lineHeight: 1.12,
  },
  analyzeDesc: {
    margin: 0,
    fontSize: 14,
    fontWeight: 500,
    opacity: 0.7,
    lineHeight: 1.5,
    color: '#FFFFFF',
    maxWidth: 480,
  },
  analyzeActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 6,
  },
  analyzeImgWrap: {
    background: '#283D16',
    padding: 20,
    display: 'flex',
    alignItems: 'center',
  },
  analyzeImg: {
    width: '100%',
    height: 220,
    objectFit: 'cover',
    display: 'block',
    border: '1px solid #283D16',
  },
  blackBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#111111',
    color: '#FFFFFF',
    padding: '12px 20px',
    fontSize: 13.5,
    fontWeight: 500,
  },
  whiteOutlineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    color: '#111111',
    padding: '12px 18px',
    fontSize: 13.5,
    fontWeight: 500,
  },
  nutritionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
    gap: 24,
  },
  twoColGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
    gap: 24,
  },
  cardWhite: {
    background: '#FFFFFF',
    border: '1px solid #D4D4D0',
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  cardBlack: {
    background: '#111111',
    color: '#FFFFFF',
    border: '1px solid #111111',
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 16,
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#6E6E6B',
  },
  eyebrowLight: {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  inlineLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12.5,
    fontWeight: 500,
    color: '#111111',
  },
  calorieRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    flexWrap: 'wrap',
  },
  bigCalorie: {
    fontSize: 36,
    fontWeight: 400,
    letterSpacing: '-0.02em',
    color: '#111111',
  },
  calorieTarget: {
    fontSize: 13.5,
    color: '#6E6E6B',
  },
  progressTrack: {
    width: '100%',
    height: 6,
    background: '#E8E8E5',
  },
  progressFill: {
    height: '100%',
    background: '#66752A',
    transition: 'width 220ms cubic-bezier(0.2, 0, 0, 1)',
  },
  macroGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 10,
  },
  macroCell: {
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    padding: 12,
  },
  rhythmStats: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  rhythmRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 13.5,
    paddingBottom: 10,
    borderBottom: '1px solid #2A2A2A',
  },
  waterBtn: {
    background: '#283D16',
    color: '#FFFFFF',
    border: '1px solid #66752A',
    padding: '4px 10px',
    fontSize: 11.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  nudgeBox: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    background: '#1E1E1E',
    border: '1px solid #2A2A2A',
    padding: 12,
    fontSize: 12.5,
    lineHeight: 1.45,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  whiteBtn: {
    width: '100%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    background: '#FFFFFF',
    color: '#111111',
    padding: '12px 18px',
    fontSize: 13.5,
    fontWeight: 500,
  },
  slotStrip: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: 8,
  },
  slotBox: {
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    padding: 10,
  },
  emptyBox: {
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    padding: 16,
    fontSize: 13,
    color: '#6E6E6B',
  },
  recentList: {
    display: 'flex',
    flexDirection: 'column',
    borderTop: '1px solid #E8E8E5',
  },
  recentRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    padding: '10px 0',
    borderBottom: '1px solid #E8E8E5',
  },
  chartArea: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: 8,
    height: 112,
    alignItems: 'end',
  },
  barCol: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    background: '#F5F5F3',
    display: 'flex',
    alignItems: 'flex-end',
  },
  barFill: {
    width: '100%',
    transition: 'height 220ms cubic-bezier(0.2, 0, 0, 1)',
  },
  barLabel: {
    fontSize: 11,
    color: '#6E6E6B',
  },
  intelPreview: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    padding: 12,
  },
  intelThumb: {
    width: 48,
    height: 48,
    borderRadius: 9999,
    objectFit: 'cover',
    flexShrink: 0,
  },
  metaNote: {
    fontSize: 12,
    color: '#6E6E6B',
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    padding: '10px 12px',
  },
};
