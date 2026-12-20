'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  ChevronRight,
  Clock,
  Coffee,
  Cookie,
  Droplet,
  Droplets,
  Flame,
  Leaf,
  Moon,
  Plus,
  ScanBarcode,
  Sparkles,
  Sprout,
  Sun,
  Target,
  Utensils,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { LandingView } from '@/components/LandingView';

interface LogItem {
  _id: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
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

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 320, damping: 26 },
  },
};

export default function DashboardPage() {
  const { user, loading, apiFetch } = useAuth();
  const [todayTotals, setTodayTotals] = useState({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });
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

  const calorieGoal = user?.dailyCalorieGoal ?? 2000;
  const macroGoals = user?.macroGoals ?? { protein: 120, carbs: 225, fat: 65 };

  const progressRatio = Math.min(todayTotals.calories / Math.max(calorieGoal, 1), 1);
  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const maxBarCalories = Math.max(...weeklyBars.map((b) => b.calories), calorieGoal, 1500);
  const hasWeeklyData = weeklyBars.some((b) => b.calories > 0);

  if (!loading && !user) {
    return <LandingView />;
  }

  return (
    <AppShell>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        style={styles.pageGrid}
      >
        {/* Top Row: Hero Scan Card + Today's Nutrition */}
        <div style={styles.topRow}>
          <motion.section variants={cardVariants} style={styles.heroCard}>
            <div style={styles.heroContent}>
              <div style={styles.heroBadge}>
                <Sparkles size={12} color="#1B3A29" />
                <span>AI Food Scanner</span>
              </div>
              <h2 style={styles.heroTitle}>Scan a food product</h2>
              <p style={styles.heroDesc}>
                Get nutrition facts, AI insights and healthier alternatives in seconds.
              </p>
              <Link href="/scan">
                <motion.span
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  style={styles.heroBtn}
                >
                  <ScanBarcode size={16} />
                  <span>Scan Product</span>
                </motion.span>
              </Link>
            </div>

            {/* Overhanging botanical leaves top-right */}
            <svg
              className="vida-desktop-only"
              style={styles.heroLeaves}
              width="120"
              height="90"
              viewBox="0 0 120 90"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M120 0C92 14 70 36 60 66C78 46 98 28 120 18V0Z"
                fill="#7FB466"
                fillOpacity="0.32"
              />
              <path
                d="M95 0C78 18 66 40 66 64C76 42 88 22 108 6L95 0Z"
                fill="#58934A"
                fillOpacity="0.28"
              />
              <path
                d="M120 26C98 36 82 54 78 78C92 60 106 46 120 40V26Z"
                fill="#96C77E"
                fillOpacity="0.35"
              />
            </svg>

            {/* Decorative Packaged Food + Leaf + Apple SVG */}
            <div className="vida-desktop-only" style={styles.heroArt} aria-hidden="true">
              <svg width="165" height="136" viewBox="0 0 170 140" fill="none">
                <ellipse cx="95" cy="122" rx="64" ry="10" fill="#D4DFCE" />
                <rect x="24" y="54" width="38" height="62" rx="9" fill="#6F4128" />
                <rect x="28" y="42" width="30" height="14" rx="4" fill="#18181B" />
                <rect x="28" y="70" width="30" height="26" rx="4" fill="#FFFDF8" />
                <rect x="70" y="30" width="60" height="86" rx="13" fill="#F29938" />
                <rect x="76" y="18" width="48" height="14" rx="5" fill="#DFC39D" />
                <rect x="80" y="54" width="40" height="38" rx="8" fill="#FFFDF8" />
                <path
                  d="M100 62C107 62 112 68 112 75C112 82 105 86 99 86C94 86 90 82 90 76C90 68 95 62 100 62Z"
                  fill="#66B032"
                />
                <circle cx="132" cy="96" r="22" fill="#77C344" />
                <path
                  d="M132 74C135 67 141 65 144 66"
                  stroke="#5C3A21"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </motion.section>

          <motion.section variants={cardVariants} className="vida-card" style={styles.nutritionCard}>
            <div style={styles.cardHeaderRow}>
              <h2 style={styles.cardTitle}>Today&apos;s Nutrition</h2>
              <Link href="/tracker" style={styles.viewDetailsLink}>
                <span>View Details</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div style={styles.nutritionBody}>
              {/* Animated Green SVG Ring */}
              <div style={styles.ringWrap}>
                <svg width="128" height="128" viewBox="0 0 128 128">
                  <circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke="#EBF2E6"
                    strokeWidth="11"
                  />
                  <motion.circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke="#74B743"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={{ strokeDashoffset: ringCircumference }}
                    animate={{
                      strokeDashoffset: ringCircumference * (1 - progressRatio),
                    }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                    transform="rotate(-90 64 64)"
                  />
                </svg>
                <div style={styles.ringCenter}>
                  <span style={styles.ringValue}>
                    {todayTotals.calories.toLocaleString()}
                  </span>
                  <span style={styles.ringSub}>
                    of {calorieGoal.toLocaleString()} kcal
                  </span>
                </div>
              </div>

              {/* Macros List */}
              <div style={styles.macroList}>
                <div style={styles.macroRow}>
                  <div style={styles.macroLabel}>
                    <Flame size={15} color="#F97316" fill="#FDBA74" />
                    <span>Protein</span>
                  </div>
                  <span style={styles.macroVal}>
                    <strong>{todayTotals.protein}</strong> / {macroGoals.protein} g
                  </span>
                </div>
                <div style={styles.macroRow}>
                  <div style={styles.macroLabel}>
                    <Leaf size={15} color="#58A52A" fill="#86EFAC" />
                    <span>Carbs</span>
                  </div>
                  <span style={styles.macroVal}>
                    <strong>{todayTotals.carbs}</strong> / {macroGoals.carbs} g
                  </span>
                </div>
                <div style={styles.macroRow}>
                  <div style={styles.macroLabel}>
                    <Droplet size={15} color="#D97706" fill="#FCD34D" />
                    <span>Fat</span>
                  </div>
                  <span style={styles.macroVal}>
                    <strong>{todayTotals.fat}</strong> / {macroGoals.fat} g
                  </span>
                </div>
              </div>
            </div>
          </motion.section>
        </div>

        {/* Middle Row: Quick Actions + This Week + Today's Meals */}
        <div style={styles.bottomRow}>
          {/* Quick Actions */}
          <motion.section variants={cardVariants} className="vida-card" style={styles.card}>
            <h2 style={styles.cardTitle}>Quick Actions</h2>
            <div style={styles.quickGrid}>
              <QuickTile
                href="/tracker"
                label="Log Food"
                bg="#FCEAE8"
                icon={<ScanBarcode size={18} color="#E15241" />}
              />
              <QuickTile
                href="/reports"
                label="Reports"
                bg="#EFEFFD"
                icon={<BarChart3 size={18} color="#5B5CE6" />}
              />
              <QuickTile
                href="/profile"
                label="Goals"
                bg="#EBF6E8"
                icon={<Target size={18} color="#3B8C3A" />}
              />
              <QuickTile
                href="/tracker"
                label="History"
                bg="#FDF1E3"
                icon={<Clock size={18} color="#C97321" />}
              />
            </div>
          </motion.section>

          {/* This Week Chart */}
          <motion.section variants={cardVariants} className="vida-card" style={styles.card}>
            <div style={styles.cardHeaderRow}>
              <h2 style={styles.cardTitle}>This Week</h2>
              <span style={styles.avgBadge}>
                Avg: {weeklyAvg.toLocaleString()} kcal
              </span>
            </div>

            {!hasWeeklyData ? (
              <div style={styles.emptyWeekWrap}>
                <div style={styles.emptyWeekCenter}>
                  <Sprout size={26} color="#74B743" />
                  <div style={styles.emptyWeekTitle}>No data yet</div>
                  <div style={styles.emptyWeekSub}>
                    Start logging your meals to see your weekly progress.
                  </div>
                </div>
                <div style={styles.emptyBarsRow}>
                  {WEEK_DAYS.map((day) => (
                    <div key={day} style={styles.emptyBarCol}>
                      <div style={styles.emptyBarStub} />
                      <span style={styles.barLabel}>{day}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={styles.chartArea}>
                {weeklyBars.map((bar, idx) => {
                  const heightPct = Math.max(
                    Math.round((bar.calories / maxBarCalories) * 100),
                    bar.calories > 0 ? 14 : 8
                  );
                  return (
                    <div key={bar.label} style={styles.barCol}>
                      <div style={styles.barTrack}>
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPct}%` }}
                          transition={{
                            delay: 0.05 * idx,
                            type: 'spring',
                            stiffness: 260,
                            damping: 24,
                          }}
                          title={`${bar.label}: ${bar.calories} kcal`}
                          style={{
                            ...styles.barFill,
                            opacity: bar.calories > 0 ? 1 : 0.25,
                          }}
                        />
                      </div>
                      <span style={styles.barLabel}>{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>

          {/* Today's Meals */}
          <motion.section variants={cardVariants} className="vida-card" style={styles.card}>
            <div style={styles.cardHeaderRow}>
              <h2 style={styles.cardTitle}>Today&apos;s Meals</h2>
              <Link href="/tracker" style={styles.plusCircle} aria-label="Add meal">
                <Plus size={15} color="#FFFFFF" />
              </Link>
            </div>

            <div style={styles.mealList}>
              <MealRow
                icon={<Sun size={15} color="#F59E0B" />}
                label="Breakfast"
                kcal={mealCalories.breakfast}
              />
              <MealRow
                icon={<Utensils size={15} color="#58A52A" />}
                label="Lunch"
                kcal={mealCalories.lunch}
              />
              <MealRow
                icon={<Moon size={15} color="#6366F1" />}
                label="Dinner"
                kcal={mealCalories.dinner}
              />
              <MealRow
                icon={<Cookie size={15} color="#D97706" />}
                label="Snack"
                kcal={mealCalories.snack}
              />
            </div>
          </motion.section>
        </div>

        {/* Streak, Hydration & Protein Nudge Bar */}
        {user && (
          <motion.div variants={cardVariants} style={styles.pulseRow}>
            <div style={styles.pulsePill}>
              <Flame size={15} color="#EA580C" />
              <span>
                <strong>{streakDays}-day</strong> logging streak
              </span>
            </div>
            <div style={styles.pulsePill}>
              <Droplets size={15} color="#0284C7" />
              <span>
                Water: <strong>{waterMl}</strong> / {waterGoalMl} ml
              </span>
              <button
                type="button"
                onClick={() => void quickAddWater()}
                style={styles.pulseAddBtn}
              >
                +250ml
              </button>
            </div>
            {proteinNudge && (
              <div style={{ ...styles.pulsePill, flex: 1, minWidth: 240 }}>
                <Sparkles size={14} color="#2E6A38" />
                <span style={{ fontSize: 12.5 }}>{proteinNudge}</span>
              </div>
            )}
            {plannedDay && (
              <Link href="/planner" style={styles.pulsePill}>
                <Target size={14} color="#2E6A38" />
                <span>
                  Planned: <strong>{plannedDay.calories} kcal</strong> ({plannedDay.protein}g P) ·
                  Actual: <strong>{todayTotals.calories} kcal</strong> ({todayTotals.protein}g P)
                </span>
              </Link>
            )}
          </motion.div>
        )}

        {/* Today's Mess Card for Hostel Mess Users */}
        {user && todayMess && (
          <motion.section variants={cardVariants} className="vida-card" style={styles.card}>
            <div style={styles.cardHeaderRow}>
              <h2 style={styles.cardTitle}>
                Today&apos;s Mess · {todayMess.dayName} ({todayMess.templateName})
              </h2>
              <Link href="/planner" style={styles.viewDetailsLink}>
                <span>Optimize Mess Plan</span>
                <ArrowRight size={13} />
              </Link>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13 }}>
              <div>
                <strong>Lunch:</strong> {todayMess.lunch.join(', ') || '—'}
              </div>
              <div>
                <strong>Dinner:</strong> {todayMess.dinner.join(', ') || '—'}
              </div>
            </div>
          </motion.section>
        )}

        {/* Bottom Banner: Your Health Journey */}
        <motion.section variants={cardVariants} style={styles.journeyBanner}>
          <svg
            style={styles.journeyMountains}
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,120 L0,85 Q180,45 360,78 T720,62 T1080,42 L1200,55 L1200,120 Z"
              fill="rgba(255,255,255,0.06)"
            />
            <path
              d="M250,120 Q460,55 690,82 T1200,36 L1200,120 Z"
              fill="rgba(255,255,255,0.08)"
            />
          </svg>

          <div style={styles.journeyLeft}>
            <h3 style={styles.journeyTitle}>Your Health Journey</h3>
            <p style={styles.journeySub}>
              Small, consistent choices make a big difference.
            </p>
          </div>

          <Link href="/reports">
            <motion.span
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              style={styles.journeyBtn}
            >
              <BarChart3 size={15} />
              <span>View Insights</span>
              <ArrowRight size={14} />
            </motion.span>
          </Link>
        </motion.section>

        {!user && (
          <motion.div variants={cardVariants} style={styles.guestBanner}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Coffee size={17} color="#1B3A29" />
              <span style={{ fontSize: 13 }}>
                Sign in to save food logs, run AI product analysis, and view personalized calorie reports.
              </span>
            </div>
            <Link href="/login" style={styles.guestBtn}>
              Sign In / Register
            </Link>
          </motion.div>
        )}
      </motion.div>
    </AppShell>
  );
}

function QuickTile({
  href,
  label,
  bg,
  icon,
}: {
  href: string;
  label: string;
  bg: string;
  icon: React.ReactNode;
}) {
  return (
    <Link href={href}>
      <motion.div
        whileHover={{ y: -2, scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        style={{ ...styles.quickTile, background: bg }}
      >
        <div style={styles.quickIconBox}>{icon}</div>
        <div style={styles.quickBottom}>
          <span style={styles.quickLabel}>{label}</span>
          <ChevronRight size={13} color="#71717A" />
        </div>
      </motion.div>
    </Link>
  );
}

function MealRow({
  icon,
  label,
  kcal,
}: {
  icon: React.ReactNode;
  label: string;
  kcal: number;
}) {
  return (
    <Link href="/tracker" style={styles.mealRow}>
      <div style={styles.mealLeft}>
        {icon}
        <span style={styles.mealName}>{label}</span>
      </div>
      <div style={styles.mealRight}>
        <span style={styles.mealKcal}>{kcal} kcal</span>
        <ChevronRight size={14} color="#9CA3AF" />
      </div>
    </Link>
  );
}

const styles: Record<string, React.CSSProperties> = {
  pageGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
  },
  topRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
    gap: 18,
  },
  heroCard: {
    position: 'relative',
    overflow: 'hidden',
    background: 'linear-gradient(135deg, #EEF6E8 0%, #D9ECD1 100%)',
    border: '1px solid #CFE3C6',
    borderRadius: 22,
    padding: '22px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    boxShadow: '0 12px 32px -18px rgba(46, 106, 56, 0.25)',
  },
  heroLeaves: {
    position: 'absolute',
    top: 0,
    right: 0,
    pointerEvents: 'none',
  },
  heroContent: {
    maxWidth: 270,
  },
  heroBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: 'rgba(255, 255, 255, 0.78)',
    border: '1px solid #CFE3C6',
    borderRadius: 999,
    padding: '4px 10px',
    fontSize: 11,
    fontWeight: 600,
    color: '#1B3A29',
    marginBottom: 10,
  },
  heroTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 700,
    letterSpacing: '-0.02em',
    color: '#18181B',
  },
  heroDesc: {
    margin: '6px 0 16px',
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 1.45,
  },
  heroBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#1B3A29',
    color: '#FFFFFF',
    padding: '10px 18px',
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  heroArt: {
    flexShrink: 0,
  },
  nutritionCard: {
    padding: '20px 22px',
  },
  cardHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    margin: 0,
    fontSize: 15.5,
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  viewDetailsLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
    fontWeight: 600,
    color: '#2D5A3F',
  },
  nutritionBody: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 18,
    flexWrap: 'wrap',
  },
  ringWrap: {
    position: 'relative',
    width: 128,
    height: 128,
    flexShrink: 0,
  },
  ringCenter: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringValue: {
    fontSize: 21,
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  ringSub: {
    fontSize: 10.5,
    color: 'var(--text-secondary)',
  },
  macroList: {
    flex: 1,
    minWidth: 170,
    display: 'flex',
    flexDirection: 'column',
    gap: 11,
  },
  macroRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 13,
  },
  macroLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#3F3F46',
    fontWeight: 500,
  },
  macroVal: {
    color: '#52525B',
    fontSize: 12.5,
  },
  bottomRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(255px, 1fr))',
    gap: 18,
  },
  card: {
    padding: '18px 20px',
  },
  quickGrid: {
    marginTop: 12,
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 10,
  },
  quickTile: {
    borderRadius: 15,
    padding: '13px 12px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 12,
    cursor: 'pointer',
  },
  quickIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    background: 'rgba(255,255,255,0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBottom: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quickLabel: {
    fontSize: 12.5,
    fontWeight: 600,
    color: '#18181B',
  },
  avgBadge: {
    fontSize: 11,
    fontWeight: 600,
    background: '#F1F5EE',
    border: '1px solid #DFEAD7',
    padding: '4px 10px',
    borderRadius: 999,
    color: '#3F5E44',
  },
  emptyWeekWrap: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: 150,
  },
  emptyWeekCenter: {
    textAlign: 'center',
    padding: '10px 8px 14px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
  },
  emptyWeekTitle: {
    fontSize: 13.5,
    fontWeight: 700,
    color: '#18181B',
  },
  emptyWeekSub: {
    fontSize: 11.5,
    color: 'var(--text-secondary)',
    maxWidth: 210,
    lineHeight: 1.4,
  },
  emptyBarsRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 8,
  },
  emptyBarCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
  },
  emptyBarStub: {
    width: '100%',
    maxWidth: 24,
    height: 14,
    borderRadius: 6,
    background: '#ECECE6',
  },
  chartArea: {
    height: 150,
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 12,
  },
  barCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 24,
    display: 'flex',
    alignItems: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderRadius: '8px 8px 4px 4px',
    background: 'linear-gradient(180deg, #69AD3B 0%, #A9DA81 100%)',
  },
  barLabel: {
    fontSize: 11,
    color: 'var(--text-secondary)',
    fontWeight: 500,
  },
  plusCircle: {
    width: 26,
    height: 26,
    borderRadius: 999,
    background: '#2E6A38',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  mealRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 10px',
    borderRadius: 12,
    background: '#F9F8F4',
  },
  mealLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
  },
  mealName: {
    fontSize: 13,
    fontWeight: 600,
  },
  mealRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  mealKcal: {
    fontSize: 12,
    color: 'var(--text-secondary)',
    fontWeight: 500,
  },
  journeyBanner: {
    position: 'relative',
    overflow: 'hidden',
    background: 'linear-gradient(105deg, #1A3626 0%, #2B503B 55%, #4D7155 100%)',
    borderRadius: 20,
    padding: '20px 26px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 14,
    color: '#FFFFFF',
  },
  journeyMountains: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  },
  journeyLeft: {
    position: 'relative',
    zIndex: 1,
  },
  journeyTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 700,
  },
  journeySub: {
    margin: '3px 0 0',
    fontSize: 12.5,
    color: '#D1E0D6',
  },
  journeyBtn: {
    position: 'relative',
    zIndex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: 'rgba(255, 255, 255, 0.16)',
    border: '1px solid rgba(255, 255, 255, 0.25)',
    color: '#FFFFFF',
    padding: '9px 18px',
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    backdropFilter: 'blur(8px)',
  },
  guestBanner: {
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    borderRadius: 16,
    padding: '12px 18px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  guestBtn: {
    background: '#1B3A29',
    color: '#FFFFFF',
    padding: '8px 16px',
    borderRadius: 999,
    fontSize: 12.5,
    fontWeight: 600,
  },
  pulseRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
  },
  pulsePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 999,
    padding: '8px 14px',
    fontSize: 13,
    boxShadow: 'var(--shadow-card)',
  },
  pulseAddBtn: {
    background: '#E0F2FE',
    color: '#0369A1',
    border: 'none',
    borderRadius: 999,
    padding: '3px 9px',
    fontSize: 11.5,
    fontWeight: 700,
    cursor: 'pointer',
  },
};
