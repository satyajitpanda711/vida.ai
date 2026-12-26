'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Apple,
  Calendar,
  CheckCircle2,
  Download,
  Droplet,
  Dumbbell,
  Flame,
  Home,
  Info,
  Leaf,
  Scale,
  Sparkles,
  TrendingUp,
  Trophy,
  Utensils,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { buildNutritionReportPdf } from '@/lib/pdf';
import type { PersonalInsights } from '@/lib/schemas';

interface CalorieReportData {
  periodDays: number;
  activeLoggedDays: number;
  goals: {
    dailyCalorieGoal: number;
    macroGoals: { protein: number; carbs: number; fat: number };
  };
  averageDaily: {
    calories: number;
    protein: number;
    carbs: number;
    sugar: number;
    fat: number;
    fiber: number;
  };
  dailyBreakdown: Array<{
    date: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }>;
  aiInsights: PersonalInsights | null;
}

type ReportTab = 'overview' | 'nutrition' | 'meals' | 'trends' | 'insights';

const TABS: Array<{ id: ReportTab; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <Home size={15} /> },
  { id: 'nutrition', label: 'Nutrition', icon: <Apple size={15} /> },
  { id: 'meals', label: 'Meals', icon: <Utensils size={15} /> },
  { id: 'trends', label: 'Trends', icon: <TrendingUp size={15} /> },
  { id: 'insights', label: 'Insights', icon: <Sparkles size={15} /> },
];

export default function ReportsPage() {
  const { user, loading, apiFetch } = useAuth();
  const [days, setDays] = useState(7);
  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [report, setReport] = useState<CalorieReportData | null>(null);
  const [weightLogs, setWeightLogs] = useState<
    Array<{ _id: string; weightKg: number; loggedAt: string }>
  >([]);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFetching(true);
    void apiFetch<CalorieReportData>(
      `/api/reports/calories?days=${days}&includeInsights=true`
    ).then((res) => {
      setFetching(false);
      if (res.ok && res.data) {
        setReport(res.data);
      }
    });

    void apiFetch<{
      logs: Array<{ _id: string; weightKg: number; loggedAt: string }>;
    }>('/api/weight').then((res) => {
      if (res.ok && res.data) {
        setWeightLogs(res.data.logs.slice(0, 14).reverse());
      }
    });
  }, [user, days, apiFetch]);

  function handleExportPdf() {
    if (!report || !user) return;
    const pdfBytes = buildNutritionReportPdf({
      userName: user.name,
      periodDays: report.periodDays,
      activeLoggedDays: report.activeLoggedDays,
      goals: report.goals,
      averageDaily: report.averageDaily,
      dailyBreakdown: report.dailyBreakdown,
      weightLogs,
      aiInsights: report.aiInsights,
    });
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vida-ai-report-${days}d.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const totalCalories = report
    ? Math.round(report.dailyBreakdown.reduce((acc, d) => acc + d.calories, 0))
    : 0;
  const totalProtein = report
    ? Math.round(report.dailyBreakdown.reduce((acc, d) => acc + d.protein, 0))
    : 0;

  const avgCal = report ? Math.round(report.averageDaily.calories) : 0;
  const avgP = report ? Math.round(report.averageDaily.protein) : 0;
  const avgC = report ? Math.round(report.averageDaily.carbs) : 0;
  const avgF = report ? Math.round(report.averageDaily.fat) : 0;

  const calGoal = report?.goals.dailyCalorieGoal ?? 2000;
  const maxBar = report
    ? Math.max(...report.dailyBreakdown.map((d) => d.calories), calGoal, 1500)
    : 2500;
  const goalLinePct = Math.min(Math.round((calGoal / maxBar) * 100), 95);

  // Macro donut percentages (by kcal contribution: 4*P, 4*C, 9*F)
  const pKcal = avgP * 4;
  const cKcal = avgC * 4;
  const fKcal = avgF * 9;
  const macroKcalSum = Math.max(pKcal + cKcal + fKcal, 1);
  const pPct = Math.round((pKcal / macroKcalSum) * 100);
  const cPct = Math.round((cKcal / macroKcalSum) * 100);
  const fPct = Math.max(100 - pPct - cPct, 0);

  const donutR = 48;
  const donutCirc = 2 * Math.PI * donutR;
  const pLen = (pPct / 100) * donutCirc;
  const cLen = (cPct / 100) * donutCirc;
  const fLen = (fPct / 100) * donutCirc;

  const adherentDays = report
    ? report.dailyBreakdown.filter((d) => d.calories <= calGoal * 1.05).length
    : 0;

  const maxDayCal = report
    ? Math.max(...report.dailyBreakdown.map((d) => d.calories), 0)
    : 0;

  return (
    <AppShell
      title="Insights"
      subtitle="Learn from your eating patterns, macro balance, and weekly progress."
    >
      {loading ? (
        <div className="vida-card" style={{ padding: 32 }}>Loading reports...</div>
      ) : !user ? (
        <div className="vida-card" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Sign in to view your reports</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
            Log meals to unlock daily, weekly, and monthly trends with AI insights.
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
          {/* Top Bar: Date Range & Export */}
          <div style={styles.topActionsRow}>
            <div style={styles.periodPill}>
              <Calendar size={14} color="#52525B" />
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                style={styles.periodSelect}
              >
                <option value={1}>Today (1 Day)</option>
                <option value={7}>Last 7 Days</option>
                <option value={30}>Last 30 Days</option>
              </select>
            </div>
            <button
              type="button"
              disabled={!report}
              onClick={handleExportPdf}
              style={{
                ...styles.exportBtn,
                opacity: report ? 1 : 0.5,
                cursor: report ? 'pointer' : 'not-allowed',
              }}
            >
              <Download size={14} />
              <span>Export PDF</span>
            </button>
          </div>

          {/* 5-Tab Bar matching reference */}
          <div style={styles.tabBar}>
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  style={styles.tabBtn}
                >
                  {active && (
                    <motion.div
                      layoutId="reportsTabPill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      style={styles.tabActiveBg}
                    />
                  )}
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      color: active ? '#FFFFFF' : '#52525B',
                    }}
                  >
                    {t.icon}
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>

          {fetching || !report ? (
            <div className="vida-card" style={{ padding: 36, textAlign: 'center' }}>
              Generating nutrition report...
            </div>
          ) : (
            <>
              {/* 4 KPI Cards Row */}
              {(activeTab === 'overview' || activeTab === 'nutrition') && (
                <div style={styles.kpiGrid}>
                  <KpiCard
                    icon={<Flame size={16} color="#EA580C" />}
                    iconBg="#FFF1E6"
                    label="Avg. Daily Intake"
                    value={`${avgCal.toLocaleString()} kcal`}
                    sub={`Goal: ${calGoal.toLocaleString()} kcal`}
                    waveColor="#D5E8CB"
                  />
                  <KpiCard
                    icon={<Dumbbell size={16} color="#6366F1" />}
                    iconBg="#EFEFFD"
                    label="Avg. Protein"
                    value={`${avgP} g`}
                    sub={`Goal: ${report.goals.macroGoals.protein} g`}
                    waveColor="#E5E1FB"
                  />
                  <KpiCard
                    icon={<Leaf size={16} color="#58A52A" />}
                    iconBg="#EBF6E8"
                    label="Avg. Carbs"
                    value={`${avgC} g`}
                    sub={`Goal: ${report.goals.macroGoals.carbs} g`}
                    waveColor="#FCE9C8"
                  />
                  <KpiCard
                    icon={<Droplet size={16} color="#DC2626" />}
                    iconBg="#FEECEB"
                    label="Avg. Fat"
                    value={`${avgF} g`}
                    sub={`Goal: ${report.goals.macroGoals.fat} g`}
                    waveColor="#FADAD8"
                  />
                </div>
              )}

              {/* Middle Row: Calorie Intake vs Goal + Macronutrient Distribution */}
              {(activeTab === 'overview' || activeTab === 'nutrition' || activeTab === 'trends') && (
                <div style={styles.midRow}>
                  {/* Calorie Intake vs Goal Bar Chart */}
                  <section className="vida-card" style={styles.card}>
                    <div style={styles.cardHeaderRow}>
                      <h2 style={styles.cardTitle}>Calorie Intake vs Goal</h2>
                      <span style={styles.avgPill}>
                        Avg: {avgCal.toLocaleString()} / {calGoal.toLocaleString()} kcal
                      </span>
                    </div>

                    {report.dailyBreakdown.length === 0 ? (
                      <div style={styles.emptyChart}>
                        No meals logged in this period yet.
                      </div>
                    ) : (
                      <>
                        <div style={styles.chartWrap}>
                          {/* Dashed Goal Line */}
                          <div
                            style={{
                              ...styles.goalDashedLine,
                              bottom: `${goalLinePct}%`,
                            }}
                          />
                          <div style={styles.barsRow}>
                            {report.dailyBreakdown.map((d, i) => {
                              const pct = Math.max(
                                Math.round((d.calories / maxBar) * 100),
                                8
                              );
                              const isPeak = d.calories === maxDayCal && d.calories > 0;
                              const dayLabel = new Date(
                                `${d.date}T12:00:00Z`
                              ).toLocaleDateString('en-US', { weekday: 'short' });

                              return (
                                <div key={d.date} style={styles.barCol}>
                                  <div style={styles.barTrack}>
                                    <motion.div
                                      initial={{ height: 0 }}
                                      animate={{ height: `${pct}%` }}
                                      transition={{
                                        delay: i * 0.04,
                                        type: 'spring',
                                        stiffness: 250,
                                      }}
                                      title={`${d.date}: ${d.calories} kcal`}
                                      style={{
                                        ...styles.barFill,
                                        background: isPeak ? '#5CA641' : '#BDD9A3',
                                      }}
                                    />
                                  </div>
                                  <span style={styles.barLabel}>
                                    {days <= 7 ? dayLabel : d.date.slice(5)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div style={styles.chartLegend}>
                          <span style={styles.legendItem}>
                            <span style={{ ...styles.dot, background: '#5CA641' }} />
                            Calories Consumed
                          </span>
                          <span style={styles.legendItem}>
                            <span style={styles.dashSample} />
                            Daily Goal ({calGoal.toLocaleString()} kcal)
                          </span>
                        </div>
                      </>
                    )}
                  </section>

                  {/* Macronutrient Distribution Donut */}
                  <section className="vida-card" style={styles.card}>
                    <h2 style={{ ...styles.cardTitle, marginBottom: 18 }}>
                      Macronutrient Distribution
                    </h2>

                    <div style={styles.donutBody}>
                      <div style={styles.donutWrap}>
                        <svg width="136" height="136" viewBox="0 0 136 136">
                          <circle
                            cx="68"
                            cy="68"
                            r={donutR}
                            fill="none"
                            stroke="#F1EDE4"
                            strokeWidth="22"
                          />
                          {/* Protein (Green) */}
                          <circle
                            cx="68"
                            cy="68"
                            r={donutR}
                            fill="none"
                            stroke="#6BB344"
                            strokeWidth="22"
                            strokeDasharray={`${pLen} ${donutCirc - pLen}`}
                            strokeDashoffset={0}
                            transform="rotate(-90 68 68)"
                          />
                          {/* Carbs (Amber) */}
                          <circle
                            cx="68"
                            cy="68"
                            r={donutR}
                            fill="none"
                            stroke="#F6D265"
                            strokeWidth="22"
                            strokeDasharray={`${cLen} ${donutCirc - cLen}`}
                            strokeDashoffset={-pLen}
                            transform="rotate(-90 68 68)"
                          />
                          {/* Fat (Coral) */}
                          <circle
                            cx="68"
                            cy="68"
                            r={donutR}
                            fill="none"
                            stroke="#F1999A"
                            strokeWidth="22"
                            strokeDasharray={`${fLen} ${donutCirc - fLen}`}
                            strokeDashoffset={-(pLen + cLen)}
                            transform="rotate(-90 68 68)"
                          />
                        </svg>
                        <div style={styles.donutCenter}>
                          <span style={{ fontSize: 18, fontWeight: 800 }}>
                            {avgCal.toLocaleString()}
                          </span>
                          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            kcal
                          </span>
                        </div>
                      </div>

                      <div style={styles.donutLegend}>
                        <div style={styles.donutRow}>
                          <span style={{ ...styles.sqDot, background: '#6BB344' }} />
                          <span style={styles.donutName}>Protein</span>
                          <strong style={styles.donutVal}>{avgP} g</strong>
                          <span style={styles.donutPct}>({pPct}%)</span>
                        </div>
                        <div style={styles.donutRow}>
                          <span style={{ ...styles.sqDot, background: '#F6D265' }} />
                          <span style={styles.donutName}>Carbs</span>
                          <strong style={styles.donutVal}>{avgC} g</strong>
                          <span style={styles.donutPct}>({cPct}%)</span>
                        </div>
                        <div style={styles.donutRow}>
                          <span style={{ ...styles.sqDot, background: '#F1999A' }} />
                          <span style={styles.donutName}>Fat</span>
                          <strong style={styles.donutVal}>{avgF} g</strong>
                          <span style={styles.donutPct}>({fPct}%)</span>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* Bottom Row: Weekly Progress + AI Insights for You */}
              {(activeTab === 'overview' || activeTab === 'insights' || activeTab === 'meals') && (
                <div style={styles.bottomRow}>
                  <section className="vida-card" style={styles.card}>
                    <div style={styles.cardHeaderRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <h2 style={styles.cardTitle}>Period Progress</h2>
                        <Info size={14} color="#9CA3AF" />
                      </div>
                      <span style={styles.mutedBadge}>{report.periodDays}-day window</span>
                    </div>

                    <div style={styles.progressList}>
                      <div style={styles.progressRow}>
                        <span style={styles.progLeft}>
                          <Flame size={15} color="#EA580C" /> Total Calories
                        </span>
                        <strong>{totalCalories.toLocaleString()} kcal</strong>
                        <span style={styles.greenTag}>
                          {report.activeLoggedDays}d logged
                        </span>
                      </div>
                      <div style={styles.progressRow}>
                        <span style={styles.progLeft}>
                          <Dumbbell size={15} color="#6366F1" /> Protein Intake
                        </span>
                        <strong>{totalProtein.toLocaleString()} g</strong>
                        <span style={styles.greenTag}>{avgP} g/day</span>
                      </div>
                      <div style={styles.progressRow}>
                        <span style={styles.progLeft}>
                          <Leaf size={15} color="#58A52A" /> Goal Adherence
                        </span>
                        <strong>
                          {adherentDays} / {Math.max(report.activeLoggedDays, 1)} days
                        </strong>
                        <span style={styles.greenTag}>On track</span>
                      </div>
                    </div>
                  </section>

                  {/* AI Insights for You Card */}
                  <section style={styles.aiInsightsCard}>
                    <div style={{ flex: 1 }}>
                      <div style={styles.aiHeader}>
                        <div style={styles.trophyCircle}>
                          <Trophy size={15} color="#FFFFFF" />
                        </div>
                        <h2 style={styles.cardTitle}>AI Insights for You</h2>
                      </div>

                      {report.aiInsights ? (
                        <div style={styles.aiBulletList}>
                          <div style={styles.aiBullet}>
                            <CheckCircle2 size={15} color="#42793E" style={{ flexShrink: 0, marginTop: 2 }} />
                            <span>{report.aiInsights.overallAssessment}</span>
                          </div>
                          {report.aiInsights.actionableTips.slice(0, 2).map((tip, idx) => (
                            <div key={idx} style={styles.aiBullet}>
                              <CheckCircle2 size={15} color="#42793E" style={{ flexShrink: 0, marginTop: 2 }} />
                              <span>{tip}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: 13, color: '#3F5E44' }}>
                          Log meals in My Journal to unlock personalized AI nutrition insights.
                        </p>
                      )}
                    </div>

                    {/* Decorative Bowl SVG */}
                    <div className="vida-desktop-only" style={{ flexShrink: 0 }} aria-hidden="true">
                      <svg width="96" height="96" viewBox="0 0 96 96" fill="none">
                        <circle cx="48" cy="48" r="42" fill="#FFFFFF" />
                        <circle cx="48" cy="48" r="34" fill="#F2DEC0" />
                        <circle cx="38" cy="44" r="7" fill="#3B4D7A" />
                        <circle cx="48" cy="36" r="6" fill="#4E6299" />
                        <circle cx="56" cy="46" r="6.5" fill="#3B4D7A" />
                        <circle cx="62" cy="56" r="9" fill="#FFF3C4" />
                        <circle cx="38" cy="58" r="8" fill="#FFF3C4" />
                      </svg>
                    </div>
                  </section>
                </div>
              )}

              {/* Weight Progress Trend (visible in Trends tab or when weight logs exist) */}
              {(activeTab === 'trends' || weightLogs.length > 0) && (
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeaderRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Scale size={17} color="#2E6A38" />
                      <h2 style={styles.cardTitle}>Weight Progress</h2>
                    </div>
                    {weightLogs.length > 0 && (
                      <span style={styles.avgPill}>
                        Latest: {weightLogs[weightLogs.length - 1].weightKg} kg
                      </span>
                    )}
                  </div>
                  {weightLogs.length === 0 ? (
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: 0 }}>
                      No weight entries logged yet. Log your body weight in My Journal to see trends.
                    </p>
                  ) : (
                    <div style={{ ...styles.chartWrap, height: 140 }}>
                      <div style={styles.barsRow}>
                        {weightLogs.map((w) => {
                          const minW = Math.min(...weightLogs.map((x) => x.weightKg)) - 2;
                          const maxW = Math.max(...weightLogs.map((x) => x.weightKg)) + 1;
                          const pct = Math.max(
                            Math.round(((w.weightKg - minW) / Math.max(maxW - minW, 1)) * 100),
                            18
                          );
                          return (
                            <div key={w._id} style={styles.barCol}>
                              <div style={styles.barTrack}>
                                <div
                                  title={`${new Date(w.loggedAt).toISOString().slice(0, 10)}: ${w.weightKg} kg`}
                                  style={{
                                    ...styles.barFill,
                                    height: `${pct}%`,
                                    background: '#66752A',
                                  }}
                                />
                              </div>
                              <span style={styles.barLabel}>{w.weightKg}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </motion.div>
      )}
    </AppShell>
  );
}

function KpiCard({
  icon,
  iconBg,
  label,
  value,
  sub,
  waveColor,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sub: string;
  waveColor: string;
}) {
  return (
    <div className="vida-card" style={styles.kpiCard}>
      <div style={styles.kpiTop}>
        <div style={{ ...styles.kpiIcon, background: iconBg }}>{icon}</div>
        <span style={styles.kpiLabel}>{label}</span>
      </div>
      <div style={styles.kpiValue}>{value}</div>
      <div style={styles.kpiSub}>{sub}</div>
      <svg
        style={styles.kpiWave}
        width="100"
        height="36"
        viewBox="0 0 100 36"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 36 C25 36, 35 12, 60 18 C80 23, 88 4, 100 6 L100 36 Z"
          fill={waveColor}
          fillOpacity="0.6"
        />
      </svg>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column', gap: 16 },
  topActionsRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  periodPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '7px 14px',
  },
  periodSelect: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontSize: 13,
    fontWeight: 600,
    color: '#18181B',
    cursor: 'pointer',
  },
  exportBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    color: '#18181B',
    borderRadius: 0,
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  tabBar: {
    display: 'flex',
    gap: 6,
    flexWrap: 'wrap',
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: 5,
  },
  tabBtn: {
    position: 'relative',
    flex: 1,
    minWidth: 100,
    border: 'none',
    background: 'transparent',
    padding: '9px 14px',
    borderRadius: 0,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    justifyContent: 'center',
  },
  tabActiveBg: {
    position: 'absolute',
    inset: 0,
    borderRadius: 0,
    background: '#1E462B',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: 14,
  },
  kpiCard: {
    position: 'relative',
    overflow: 'hidden',
    padding: '16px 18px',
  },
  kpiTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  kpiIcon: {
    width: 30,
    height: 30,
    borderRadius: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: 12.5,
    fontWeight: 500,
    color: 'var(--text-secondary)',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: 800,
    letterSpacing: '-0.02em',
  },
  kpiSub: {
    fontSize: 11.5,
    color: '#2E6A38',
    marginTop: 4,
    fontWeight: 500,
  },
  kpiWave: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    pointerEvents: 'none',
  },
  midRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
    gap: 16,
  },
  card: { padding: '20px 22px' },
  cardHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 8,
    flexWrap: 'wrap',
  },
  cardTitle: { margin: 0, fontSize: 15.5, fontWeight: 700 },
  avgPill: {
    fontSize: 11.5,
    fontWeight: 600,
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    color: '#2E6A38',
    padding: '4px 10px',
    borderRadius: 0,
  },
  emptyChart: {
    height: 150,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--text-secondary)',
    fontSize: 13.5,
  },
  chartWrap: {
    position: 'relative',
    height: 170,
    paddingTop: 12,
  },
  goalDashedLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTop: '2px dashed #52525B',
    opacity: 0.45,
    pointerEvents: 'none',
    zIndex: 0,
  },
  barsRow: {
    position: 'relative',
    zIndex: 1,
    height: '100%',
    display: 'flex',
    alignItems: 'flex-end',
    gap: 10,
  },
  barCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 34,
    display: 'flex',
    alignItems: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderRadius: '8px 8px 4px 4px',
  },
  barLabel: { fontSize: 11, color: 'var(--text-secondary)', fontWeight: 500 },
  chartLegend: {
    marginTop: 12,
    display: 'flex',
    justifyContent: 'center',
    gap: 18,
    fontSize: 11.5,
    color: 'var(--text-secondary)',
  },
  legendItem: { display: 'inline-flex', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 0, display: 'inline-block' },
  dashSample: {
    width: 14,
    borderTop: '2px dashed #52525B',
    display: 'inline-block',
  },
  donutBody: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: 18,
    flexWrap: 'wrap',
  },
  donutWrap: { position: 'relative', width: 136, height: 136, flexShrink: 0 },
  donutCenter: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutLegend: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    minWidth: 160,
  },
  donutRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
  },
  sqDot: { width: 9, height: 9, borderRadius: 0 },
  donutName: { flex: 1, color: '#3F3F46', fontWeight: 500 },
  donutVal: { fontWeight: 700 },
  donutPct: { color: 'var(--text-secondary)', fontSize: 12 },
  bottomRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
    gap: 16,
  },
  mutedBadge: {
    fontSize: 11.5,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    padding: '4px 10px',
    borderRadius: 0,
    color: 'var(--text-secondary)',
  },
  progressList: { display: 'flex', flexDirection: 'column', gap: 10 },
  progressRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: '9px 12px',
    borderRadius: 0,
    background: '#FAF8F3',
    fontSize: 13,
  },
  progLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#3F3F46',
    fontWeight: 500,
    flex: 1,
  },
  greenTag: {
    background: '#EBF6E8',
    color: '#2E6A38',
    fontSize: 11.5,
    fontWeight: 600,
    padding: '3px 9px',
    borderRadius: 0,
  },
  aiInsightsCard: {
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    borderRadius: 0,
    padding: '20px 22px',
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  aiHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    marginBottom: 12,
  },
  trophyCircle: {
    width: 28,
    height: 28,
    borderRadius: 0,
    background: '#2E6A38',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBulletList: { display: 'flex', flexDirection: 'column', gap: 8 },
  aiBullet: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    fontSize: 13,
    lineHeight: 1.45,
    color: '#18181B',
  },
  blackBtn: {
    display: 'inline-flex',
    background: '#1B3A29',
    color: '#FFFFFF',
    padding: '10px 18px',
    borderRadius: 0,
    fontSize: 13.5,
    fontWeight: 600,
  },
};
