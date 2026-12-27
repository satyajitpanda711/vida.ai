'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Calculator,
  Calendar,
  Check,
  ChevronRight,
  Crown,
  Dumbbell,
  Edit3,
  Flame,
  Info,
  LayoutGrid,
  Leaf,
  Lock,
  LogOut,
  Ruler,
  Save,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Target,
  TrendingUp,
  User,
  Utensils,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth, type UserProfile } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';

const DIET_OPTIONS = [
  'High Protein',
  'Low Sugar',
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Keto',
];

type ProfileTab = 'overview' | 'personal' | 'goals' | 'preferences' | 'subscription';

const TABS: Array<{ id: ProfileTab; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <LayoutGrid size={14} /> },
  { id: 'personal', label: 'Personal Info', icon: <User size={14} /> },
  { id: 'goals', label: 'Goals', icon: <Target size={14} /> },
  { id: 'preferences', label: 'Preferences', icon: <SlidersHorizontal size={14} /> },
  { id: 'subscription', label: 'Subscription', icon: <Crown size={14} /> },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading, apiFetch, setUser, logout } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [name, setName] = useState('');
  const [dailyCalorieGoal, setDailyCalorieGoal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>([]);
  const [dailyWaterGoalMl, setDailyWaterGoalMl] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [activityLevel, setActivityLevel] = useState<
    'sedentary' | 'light' | 'moderate' | 'active'
  >('moderate');
  const [fitnessGoal, setFitnessGoal] = useState<'lose' | 'maintain' | 'gain'>('lose');
  const [livingSetup, setLivingSetup] = useState<
    'hostel_mess' | 'hostel_self' | 'home_kitchen'
  >('home_kitchen');
  const [weightHistory, setWeightHistory] = useState<
    Array<{ _id: string; weightKg: number; loggedAt: string }>
  >([]);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setDailyCalorieGoal(String(user.dailyCalorieGoal ?? ''));
      setProtein(String(user.macroGoals.protein ?? ''));
      setCarbs(String(user.macroGoals.carbs ?? ''));
      setFat(String(user.macroGoals.fat ?? ''));
      setDietaryPreferences(user.dietaryPreferences || []);
      setDailyWaterGoalMl(user.dailyWaterGoalMl ? String(user.dailyWaterGoalMl) : '');
      if (user.livingSetup) setLivingSetup(user.livingSetup);
      if (user.biometrics) {
        if (user.biometrics.age) setAge(String(user.biometrics.age));
        if (user.biometrics.gender) setGender(user.biometrics.gender);
        if (user.biometrics.heightCm) setHeightCm(String(user.biometrics.heightCm));
        if (user.biometrics.weightKg) setWeightKg(String(user.biometrics.weightKg));
        if (user.biometrics.activityLevel) setActivityLevel(user.biometrics.activityLevel);
        if (user.biometrics.fitnessGoal) setFitnessGoal(user.biometrics.fitnessGoal);
      }

      void apiFetch<{
        logs: Array<{ _id: string; weightKg: number; loggedAt: string }>;
      }>('/api/weight').then((res) => {
        if (res.ok && res.data) {
          setWeightHistory(res.data.logs.slice(0, 8).reverse());
        }
      });
    }
  }, [user, apiFetch]);

  function toggleDiet(tag: string) {
    setDietaryPreferences((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function calculateAndApplyTDEE() {
    const a = Number(age);
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!Number.isFinite(a) || a < 12 || !Number.isFinite(h) || h < 100 || !Number.isFinite(w) || w < 25) {
      showToast('Enter your age, height (cm), and weight (kg) first.', 'error');
      return;
    }
    const bmr = 10 * w + 6.25 * h - 5 * a + (gender === 'male' ? 5 : -161);
    const mult =
      activityLevel === 'sedentary'
        ? 1.2
        : activityLevel === 'light'
          ? 1.375
          : activityLevel === 'moderate'
            ? 1.55
            : 1.725;
    const tdee = bmr * mult;
    const delta = fitnessGoal === 'lose' ? -450 : fitnessGoal === 'gain' ? 300 : 0;
    const targetCalories = Math.max(Math.round(tdee + delta), 1200);
    const targetProtein = Math.round(w * 1.8);
    const targetFat = Math.round((targetCalories * 0.25) / 9);
    const targetCarbs = Math.max(
      Math.round((targetCalories - targetProtein * 4 - targetFat * 9) / 4),
      50
    );

    setDailyCalorieGoal(String(targetCalories));
    setProtein(String(targetProtein));
    setFat(String(targetFat));
    setCarbs(String(targetCarbs));
    const msg = `Calculated ${targetCalories} kcal/day (${targetProtein}g P · ${targetCarbs}g C · ${targetFat}g F). Click Save Changes to persist.`;
    setMessage(msg);
    showToast(msg, 'info');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    const numCalories = Number(dailyCalorieGoal);
    const numProtein = Number(protein);
    const numCarbs = Number(carbs);
    const numFat = Number(fat);
    const numWater = Number(dailyWaterGoalMl);
    const numAge = Number(age);
    const numHeight = Number(heightCm);
    const numWeight = Number(weightKg);

    const res = await apiFetch<{ user: UserProfile }>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({
        name,
        ...(Number.isFinite(numCalories) && numCalories > 0 ? { dailyCalorieGoal: numCalories } : {}),
        ...(Number.isFinite(numProtein) && Number.isFinite(numCarbs) && Number.isFinite(numFat)
          ? { macroGoals: { protein: numProtein, carbs: numCarbs, fat: numFat } }
          : {}),
        dietaryPreferences,
        ...(Number.isFinite(numWater) && numWater > 0 ? { dailyWaterGoalMl: numWater } : {}),
        livingSetup,
        biometrics: {
          ...(Number.isFinite(numAge) && numAge > 0 ? { age: numAge } : {}),
          gender,
          ...(Number.isFinite(numHeight) && numHeight > 0 ? { heightCm: numHeight } : {}),
          ...(Number.isFinite(numWeight) && numWeight > 0 ? { weightKg: numWeight } : {}),
          activityLevel,
          fitnessGoal,
        },
      }),
    });

    setSaving(false);

    if (!res.ok || !res.data?.user) {
      const errMsg = res.error || 'Failed to update profile';
      setError(errMsg);
      showToast(errMsg, 'error');
      return;
    }

    setUser(res.data.user);
    setMessage('Profile, goals, and preferences saved.');
    showToast('Profile, goals, and preferences saved.', 'success');
  }

  async function handleLogout() {
    await logout();
    router.push('/login');
  }

  const numAge = Number(age) || 0;
  const numHeightCm = Number(heightCm) || 0;
  const numWeightKg = Number(weightKg) || 0;
  const effectiveWeightKg =
    weightHistory.length > 0
      ? weightHistory[weightHistory.length - 1].weightKg
      : numWeightKg;
  const heightMeters =
    numHeightCm > 0 ? Math.round((numHeightCm / 100) * 100) / 100 : 0;
  const bmiRaw =
    heightMeters > 0 && effectiveWeightKg > 0
      ? effectiveWeightKg / Math.pow(numHeightCm / 100, 2)
      : 0;
  const bmi = Math.round(bmiRaw * 10) / 10;
  const bmrPreview =
    numWeightKg > 0 && numHeightCm > 0 && numAge > 0
      ? Math.round(
          10 * numWeightKg +
            6.25 * numHeightCm -
            5 * numAge +
            (gender === 'male' ? 5 : -161)
        )
      : 0;
  const activityMultiplier =
    activityLevel === 'sedentary'
      ? 1.2
      : activityLevel === 'light'
        ? 1.375
        : activityLevel === 'moderate'
          ? 1.55
          : 1.725;
  const tdeePreview = Math.round(bmrPreview * activityMultiplier);
  const goalDelta = fitnessGoal === 'lose' ? -450 : fitnessGoal === 'gain' ? 300 : 0;
  const bmiCategory =
    bmi < 18.5
      ? 'Underweight'
      : bmi < 25
        ? 'Normal'
        : bmi < 30
          ? 'Overweight'
          : 'Obese';
  const bmiColor =
    bmi < 18.5
      ? '#60A5FA'
      : bmi < 25
        ? '#58A52A'
        : bmi < 30
          ? '#96C946'
          : '#E5484D';
  const bmiRingR = 42;
  const bmiCirc = 2 * Math.PI * bmiRingR;
  const bmiRatio = Math.min(Math.max((bmi - 12) / 28, 0.15), 1);

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : '2026';

  const goalLabel =
    fitnessGoal === 'lose'
      ? 'Lean & Fit'
      : fitnessGoal === 'gain'
        ? 'Muscle Gain'
        : 'Balanced Maintain';
  const goalDesc =
    fitnessGoal === 'lose'
      ? 'Lose fat, preserve muscle and improve fitness.'
      : fitnessGoal === 'gain'
        ? 'Build lean muscle with a structured calorie surplus.'
        : 'Maintain energy, weight, and balanced daily macros.';

  return (
    <AppShell
      title="Profile"
      subtitle="Manage your account, health details, goals, and preferences."
    >
      {loading ? (
        <div className="vida-card" style={{ padding: 32 }}>Loading profile...</div>
      ) : !user ? (
        <div className="vida-card" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Sign in to manage your profile</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
            Your calorie targets, biometrics, and food logs are tied to your Vida.ai account.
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
          {/* Hero Profile Banner matching reference */}
          <section style={styles.heroBanner}>
            <svg
              style={styles.heroMountains}
              viewBox="0 0 1100 140"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M350,140 Q520,55 720,95 T1100,45 L1100,140 Z"
                fill="#4D784F"
                fillOpacity="0.25"
              />
              <path
                d="M520,140 Q700,40 880,82 T1100,20 L1100,140 Z"
                fill="#2F5936"
                fillOpacity="0.35"
              />
            </svg>

            <div style={styles.heroLeft}>
              <div style={styles.heroAvatar}>
                {user.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <h2 style={styles.heroName}>{user.name}</h2>
                <div style={styles.heroRole}>
                  AI Nutritionist User <Leaf size={13} color="#58A52A" fill="#58A52A" />
                </div>
                <div style={styles.heroSince}>
                  <Calendar size={12} />
                  <span>Member since {memberSince}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('personal')}
              style={styles.editProfileBtn}
            >
              <Edit3 size={14} />
              <span>Edit Profile</span>
            </button>
          </section>

          {/* 5-Tab Navigation Bar */}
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
                      layoutId="profileTabPill"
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

          {message && <div style={styles.successBox}>{message}</div>}
          {error && <div style={styles.errorBox}>{error}</div>}

          {activeTab === 'overview' && (
            <div style={styles.overviewStack}>
              {/* Row 1: Health Profile | Your Goals | BMI */}
              <div style={styles.threeCol}>
                {/* Health Profile */}
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Sprout size={16} color="#2E6A38" />
                      <h3 style={styles.cardTitle}>Health Profile</h3>
                    </div>
                    <Info size={14} color="#9CA3AF" />
                  </div>

                  <div style={styles.statGrid}>
                    <div style={{ ...styles.statTile, background: '#EBF6E8' }}>
                      <Ruler size={15} color="#2E6A38" />
                      <div>
                        <div style={styles.statVal}>{heightCm} cm</div>
                        <div style={styles.statLbl}>Height</div>
                      </div>
                    </div>
                    <div style={{ ...styles.statTile, background: '#FDF1E3' }}>
                      <Scale size={15} color="#C97321" />
                      <div>
                        <div style={styles.statVal}>{effectiveWeightKg} kg</div>
                        <div style={styles.statLbl}>Weight</div>
                      </div>
                    </div>
                    <div style={{ ...styles.statTile, background: '#F3EEFD' }}>
                      <User size={15} color="#7C3AED" />
                      <div>
                        <div style={styles.statVal}>{age} yrs</div>
                        <div style={styles.statLbl}>Age</div>
                      </div>
                    </div>
                    <div style={{ ...styles.statTile, background: '#EEF4FD' }}>
                      <Sparkles size={15} color="#2563EB" />
                      <div>
                        <div style={styles.statVal}>
                          {gender === 'male' ? 'Male' : 'Female'}
                        </div>
                        <div style={styles.statLbl}>Gender</div>
                      </div>
                    </div>
                  </div>

                  <div style={styles.formulaBox}>
                    <div style={styles.formulaTitle}>HOW BMI IS CALCULATED</div>
                    <div className="font-mono-tabular" style={styles.formulaText}>
                      {effectiveWeightKg} kg ÷ ({heightMeters.toFixed(2)} m)² = <strong>{bmi}</strong>
                    </div>
                    <div style={styles.formulaNote}>
                      Uses {weightHistory.length > 0 ? 'your latest logged weight' : 'your profile weight'} and height ({heightCm} cm).
                    </div>
                  </div>
                </section>

                {/* Your Goals */}
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Target size={16} color="#2E6A38" />
                      <h3 style={styles.cardTitle}>Your Goals</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('goals')}
                      style={styles.smallEditBtn}
                    >
                      <Edit3 size={12} />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <div style={styles.goalIconCircle}>
                      <Dumbbell size={16} color="#2E6A38" />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14.5 }}>{goalLabel}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {goalDesc}
                      </div>
                    </div>
                  </div>

                  <div style={styles.goalBarWrap}>
                    <div style={{ ...styles.goalBarFill, width: '64%' }} />
                  </div>

                  <div style={styles.goalFooterRow}>
                    <span style={styles.goalChip}>
                      <Flame size={12} color="#EA580C" /> {dailyCalorieGoal} kcal
                    </span>
                    <span style={styles.goalChip}>
                      Protein: {protein} g
                    </span>
                  </div>
                </section>

                {/* BMI Card */}
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeader}>
                    <h3 style={styles.cardTitle}>BMI</h3>
                    <Info size={14} color="#9CA3AF" />
                  </div>

                  <div style={styles.bmiBody}>
                    <div style={styles.bmiRingWrap}>
                      <svg width="104" height="104" viewBox="0 0 104 104">
                        <circle
                          cx="52"
                          cy="52"
                          r={bmiRingR}
                          fill="none"
                          stroke="#EFECE4"
                          strokeWidth="10"
                        />
                        <circle
                          cx="52"
                          cy="52"
                          r={bmiRingR}
                          fill="none"
                          stroke={bmiColor}
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={bmiCirc}
                          strokeDashoffset={bmiCirc * (1 - bmiRatio)}
                          transform="rotate(-90 52 52)"
                        />
                      </svg>
                      <div style={styles.bmiCenter}>
                        <span style={{ fontSize: 18, fontWeight: 800 }}>{bmi}</span>
                        <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                          {bmiCategory}
                        </span>
                      </div>
                    </div>

                    <div style={styles.bmiLegend}>
                      {[
                        { label: 'Underweight', range: '< 18.5', color: '#9CA3AF' },
                        { label: 'Normal', range: '18.5 – 24.9', color: '#58A52A' },
                        { label: 'Overweight', range: '25 – 29.9', color: '#96C946' },
                        { label: 'Obese', range: '≥ 30', color: '#E5484D' },
                      ].map((tier) => {
                        const isMe = tier.label === bmiCategory;
                        return (
                          <div
                            key={tier.label}
                            style={{
                              ...styles.bmiRow,
                              background: isMe ? '#F3F8EE' : 'transparent',
                              fontWeight: isMe ? 700 : 500,
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 0,
                                  background: tier.color,
                                }}
                              />
                              {tier.label}
                            </span>
                            <span style={{ color: 'var(--text-secondary)', fontSize: 11.5 }}>
                              {tier.range}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={styles.formulaBox}>
                    <div style={styles.formulaTitle}>HOW BMI IS CALCULATED</div>
                    <div className="font-mono-tabular" style={styles.formulaText}>
                      {effectiveWeightKg} kg ÷ ({heightMeters.toFixed(2)} m)² = <strong>{bmi}</strong>
                    </div>
                    <div style={styles.formulaNote}>
                      Uses {weightHistory.length > 0 ? 'your latest logged weight' : 'your profile weight'} and height ({heightCm} cm).
                    </div>
                  </div>
                </section>
              </div>

              {/* Row 2: Body Progress | Dietary Preferences | Account & More */}
              <div style={styles.threeCol}>
                {/* Body Progress */}
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <TrendingUp size={16} color="#2E6A38" />
                      <h3 style={styles.cardTitle}>Body Progress</h3>
                    </div>
                    <Link href="/reports" style={styles.viewHistLink}>
                      View History <ArrowRight size={12} />
                    </Link>
                  </div>

                  {weightHistory.length === 0 ? (
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '24px 0' }}>
                      Log your weight in{' '}
                      <Link href="/tracker" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                        My Journal
                      </Link>{' '}
                      to track progress here.
                    </div>
                  ) : (
                    <div style={styles.weightBarsRow}>
                      {weightHistory.map((w) => {
                        const minW = Math.min(...weightHistory.map((x) => x.weightKg)) - 2;
                        const maxW = Math.max(...weightHistory.map((x) => x.weightKg)) + 1;
                        const pct = Math.max(
                          Math.round(((w.weightKg - minW) / Math.max(maxW - minW, 1)) * 100),
                          20
                        );
                        return (
                          <div key={w._id} style={styles.wCol}>
                            <div style={styles.wTrack}>
                              <div style={{ ...styles.wFill, height: `${pct}%` }} />
                            </div>
                            <span style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                              {w.weightKg}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Dietary Preferences Summary */}
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Utensils size={16} color="#2E6A38" />
                      <h3 style={styles.cardTitle}>Dietary Preferences</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('preferences')}
                      style={styles.smallEditBtn}
                    >
                      <Edit3 size={12} />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div style={styles.prefRows}>
                    <div style={styles.prefRow}>
                      <span style={{ color: 'var(--text-secondary)' }}>Active Tags</span>
                      <strong>
                        {dietaryPreferences.length > 0
                          ? dietaryPreferences.slice(0, 3).join(', ')
                          : 'None set'}
                      </strong>
                    </div>
                    <div style={styles.prefRow}>
                      <span style={{ color: 'var(--text-secondary)' }}>Water Goal</span>
                      <strong>{dailyWaterGoalMl} ml / day</strong>
                    </div>
                    <div style={styles.prefRow}>
                      <span style={{ color: 'var(--text-secondary)' }}>Macro Split</span>
                      <strong>
                        {protein}P · {carbs}C · {fat}F
                      </strong>
                    </div>
                  </div>

                  <div style={styles.formulaBox}>
                    <div style={styles.formulaTitle}>HOW BMI IS CALCULATED</div>
                    <div className="font-mono-tabular" style={styles.formulaText}>
                      {effectiveWeightKg} kg ÷ ({heightMeters.toFixed(2)} m)² = <strong>{bmi}</strong>
                    </div>
                    <div style={styles.formulaNote}>
                      Uses {weightHistory.length > 0 ? 'your latest logged weight' : 'your profile weight'} and height ({heightCm} cm).
                    </div>
                  </div>
                </section>

                {/* Account & More */}
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Award size={16} color="#2E6A38" />
                      <h3 style={styles.cardTitle}>Account & More</h3>
                    </div>
                  </div>

                  <div style={styles.accountLinks}>
                    <button
                      type="button"
                      onClick={() => setActiveTab('personal')}
                      style={styles.accountLinkBtn}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <User size={15} color="#52525B" /> Account Details
                      </span>
                      <ChevronRight size={15} color="#9CA3AF" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('goals')}
                      style={styles.accountLinkBtn}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Target size={15} color="#52525B" /> Nutrition Goals
                      </span>
                      <ChevronRight size={15} color="#9CA3AF" />
                    </button>
                    <Link href="/reports" style={styles.accountLinkBtn}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Lock size={15} color="#52525B" /> Reports & Data
                      </span>
                      <ChevronRight size={15} color="#9CA3AF" />
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      style={{ ...styles.accountLinkBtn, color: 'var(--accent-red)' }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <LogOut size={15} /> Log Out
                      </span>
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'personal' && (
            <form onSubmit={handleSave} className="vida-card" style={styles.formCard}>
              <h3 style={styles.cardTitle}>Personal Information & Biometrics</h3>
              <div style={styles.formGrid}>
                <label style={styles.label}>
                  Full Name
                  <input
                    style={styles.input}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
                <label style={styles.label}>
                  Email
                  <input style={{ ...styles.input, opacity: 0.7 }} value={user.email} disabled />
                </label>
                <label style={styles.label}>
                  Age
                  <input
                    style={styles.input}
                    type="number"
                    min={12}
                    max={110}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                </label>
                <label style={styles.label}>
                  Gender
                  <select
                    style={styles.input}
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </label>
                <label style={styles.label}>
                  Height (cm)
                  <input
                    style={styles.input}
                    type="number"
                    min={100}
                    max={250}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                  />
                </label>
                <label style={styles.label}>
                  Weight (kg)
                  <input
                    style={styles.input}
                    type="number"
                    min={25}
                    max={300}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                  />
                </label>
                <label style={styles.label}>
                  Living / Cooking Setup
                  <select
                    style={styles.input}
                    value={livingSetup}
                    onChange={(e) =>
                      setLivingSetup(
                        e.target.value as 'hostel_mess' | 'hostel_self' | 'home_kitchen'
                      )
                    }
                  >
                    <option value="home_kitchen">Home / Family Kitchen</option>
                    <option value="hostel_mess">Hostel / PG (Mess Menu)</option>
                    <option value="hostel_self">Hostel / PG (Self-Cooked / Tiffin)</option>
                  </select>
                </label>
              </div>
              <button type="submit" disabled={saving} style={{ ...styles.primaryBtn, marginTop: 18 }}>
                <Save size={15} />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </form>
          )}

          {activeTab === 'goals' && (
            <form onSubmit={handleSave} className="vida-card" style={styles.formCard}>
              <h3 style={styles.cardTitle}>TDEE Calculator & Daily Goals</h3>
              <div style={styles.formGrid}>
                <label style={styles.label}>
                  Activity Level
                  <select
                    style={styles.input}
                    value={activityLevel}
                    onChange={(e) =>
                      setActivityLevel(
                        e.target.value as 'sedentary' | 'light' | 'moderate' | 'active'
                      )
                    }
                  >
                    <option value="sedentary">Sedentary</option>
                    <option value="light">Light</option>
                    <option value="moderate">Moderate</option>
                    <option value="active">Active</option>
                  </select>
                </label>
                <label style={styles.label}>
                  Fitness Goal
                  <select
                    style={styles.input}
                    value={fitnessGoal}
                    onChange={(e) =>
                      setFitnessGoal(e.target.value as 'lose' | 'maintain' | 'gain')
                    }
                  >
                    <option value="lose">Lose Fat</option>
                    <option value="maintain">Maintain</option>
                    <option value="gain">Lean Bulk</option>
                  </select>
                </label>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button type="button" onClick={calculateAndApplyTDEE} style={styles.calcBtn}>
                    <Calculator size={15} />
                    <span>Calculate & Apply</span>
                  </button>
                </div>
              </div>

              <div style={{ ...styles.formulaBox, marginTop: 14 }}>
                <div style={styles.formulaTitle}>HOW CALORIES &amp; MACROS ARE CALCULATED (MIFFLIN-ST JEOR)</div>
                <div className="font-mono-tabular" style={styles.formulaText}>
                  BMR = 10×{weightKg} + 6.25×{heightCm} − 5×{age} {gender === 'male' ? '+ 5' : '− 161'} = <strong>{bmrPreview} kcal</strong>
                </div>
                <div className="font-mono-tabular" style={styles.formulaText}>
                  TDEE = {bmrPreview} × {activityMultiplier} ({activityLevel}) = <strong>{tdeePreview} kcal</strong> · Goal ({goalDelta >= 0 ? `+${goalDelta}` : goalDelta}) = <strong>{Math.max(tdeePreview + goalDelta, 1200)} kcal</strong>
                </div>
                <div style={styles.formulaNote}>
                  Macros: Protein = 1.8g × weight ({Math.round(numWeightKg * 1.8)}g), Fat = 25% of calories, Carbs = remaining calories (min 50g).
                </div>
              </div>

              <div style={{ ...styles.formGrid, marginTop: 18 }}>
                <label style={styles.label}>
                  Daily Calorie Goal (kcal)
                  <input
                    style={styles.input}
                    type="number"
                    min={800}
                    max={10000}
                    value={dailyCalorieGoal}
                    onChange={(e) => setDailyCalorieGoal(e.target.value)}
                  />
                </label>
                <label style={styles.label}>
                  Protein (g)
                  <input
                    style={styles.input}
                    type="number"
                    min={0}
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                  />
                </label>
                <label style={styles.label}>
                  Carbs (g)
                  <input
                    style={styles.input}
                    type="number"
                    min={0}
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                  />
                </label>
                <label style={styles.label}>
                  Fat (g)
                  <input
                    style={styles.input}
                    type="number"
                    min={0}
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                  />
                </label>
                <label style={styles.label}>
                  Daily Water Goal (ml)
                  <input
                    style={styles.input}
                    type="number"
                    min={500}
                    max={10000}
                    step={250}
                    value={dailyWaterGoalMl}
                    onChange={(e) => setDailyWaterGoalMl(e.target.value)}
                  />
                </label>
              </div>
              <button type="submit" disabled={saving} style={{ ...styles.primaryBtn, marginTop: 18 }}>
                <Save size={15} />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </form>
          )}

          {activeTab === 'preferences' && (
            <form onSubmit={handleSave} className="vida-card" style={styles.formCard}>
              <h3 style={styles.cardTitle}>Dietary Preferences & Allergen Guardrails</h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '6px 0 16px' }}>
                Vida.ai automatically flags packaged products that conflict with your selected preferences.
              </p>
              <div style={styles.chipGrid}>
                {DIET_OPTIONS.map((tag) => {
                  const active = dietaryPreferences.includes(tag);
                  return (
                    <motion.button
                      key={tag}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => toggleDiet(tag)}
                      style={{
                        ...styles.chip,
                        background: active ? '#EBF6E8' : '#FAF8F3',
                        borderColor: active ? '#58A52A' : 'var(--border-warm)',
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      {active && <Check size={14} color="#2E6A38" />}
                      <span>{tag}</span>
                    </motion.button>
                  );
                })}
              </div>
              <button type="submit" disabled={saving} style={{ ...styles.primaryBtn, marginTop: 20 }}>
                <Save size={15} />
                <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
              </button>
            </form>
          )}

          {activeTab === 'subscription' && (
            <section className="vida-card" style={styles.formCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <Crown size={20} color="#D97706" fill="#F5B942" />
                <h3 style={styles.cardTitle}>Vida.ai Membership</h3>
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                You currently have full access to barcode scanning, IFCT Indian foods, AI nutrition & ingredient analysis, daily staples, and personalized reports.
              </p>
            </section>
          )}
        </motion.div>
      )}
    </AppShell>
  );
}

const styles: Record<string, React.CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column', gap: 16 },
  heroBanner: {
    position: 'relative',
    overflow: 'hidden',
    background: '#66752A',
    border: '1px solid #283D16',
    borderRadius: 0,
    padding: '22px 26px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    color: '#FFFFFF',
  },
  heroMountains: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  },
  heroLeft: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: 18,
  },
  heroAvatar: {
    width: 68,
    height: 68,
    borderRadius: 9999,
    background: '#111111',
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid #FFFFFF',
  },
  heroName: { margin: 0, fontSize: 22, fontWeight: 700, color: '#18181B' },
  heroRole: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 12.5,
    color: '#3F3F46',
    marginTop: 2,
  },
  heroSince: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 11.5,
    color: '#52525B',
    marginTop: 4,
  },
  editProfileBtn: {
    position: 'relative',
    zIndex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    color: '#18181B',
    borderRadius: 0,
    padding: '9px 18px',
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
    minWidth: 110,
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
  overviewStack: { display: 'flex', flexDirection: 'column', gap: 16 },
  threeCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 16,
  },
  card: { padding: '18px 20px' },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardTitle: { margin: 0, fontSize: 15.5, fontWeight: 700 },
  statGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 10,
  },
  statTile: {
    borderRadius: 0,
    padding: '11px 12px',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  statVal: { fontSize: 14, fontWeight: 700 },
  statLbl: { fontSize: 11, color: 'var(--text-secondary)' },
  smallEditBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '4px 10px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  goalIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 0,
    background: '#EBF6E8',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  goalBarWrap: {
    height: 10,
    borderRadius: 0,
    background: '#EDEAE0',
    overflow: 'hidden',
    marginBottom: 12,
  },
  goalBarFill: {
    height: '100%',
    borderRadius: 0,
    background: '#58A52A',
  },
  goalFooterRow: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
  },
  goalChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '4px 10px',
    fontSize: 11.5,
    fontWeight: 600,
  },
  bmiBody: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    flexWrap: 'wrap',
  },
  bmiRingWrap: { position: 'relative', width: 104, height: 104, flexShrink: 0 },
  bmiCenter: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bmiLegend: {
    flex: 1,
    minWidth: 140,
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  bmiRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '4px 8px',
    borderRadius: 0,
    fontSize: 12,
  },
  formulaBox: {
    marginTop: 14,
    padding: '10px 12px',
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  formulaTitle: {
    fontSize: 10.5,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#283D16',
  },
  formulaText: {
    fontSize: 12,
    color: '#111111',
  },
  formulaNote: {
    fontSize: 11.5,
    color: '#6E6E6B',
  },
  viewHistLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
    fontWeight: 600,
    color: '#2E6A38',
  },
  weightBarsRow: {
    height: 120,
    display: 'flex',
    alignItems: 'flex-end',
    gap: 8,
  },
  wCol: {
    flex: 1,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
  },
  wTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 24,
    display: 'flex',
    alignItems: 'flex-end',
  },
  wFill: {
    width: '100%',
    borderRadius: '6px 6px 3px 3px',
    background: '#66752A',
  },
  prefRows: { display: 'flex', flexDirection: 'column', gap: 10 },
  prefRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 10px',
    borderRadius: 0,
    background: '#FAF8F3',
    fontSize: 12.5,
  },
  accountLinks: { display: 'flex', flexDirection: 'column', gap: 6 },
  accountLinkBtn: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '9px 10px',
    borderRadius: 0,
    background: '#FAF8F3',
    border: 'none',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    color: '#18181B',
    textAlign: 'left',
  },
  formCard: { padding: 24 },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: 14,
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    fontSize: 12.5,
    fontWeight: 600,
    color: '#3F3F46',
  },
  input: {
    padding: '10px 12px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 14,
    outline: 'none',
  },
  chipGrid: { display: 'flex', flexWrap: 'wrap', gap: 10 },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '9px 14px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    fontSize: 13,
    cursor: 'pointer',
    color: '#18181B',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#1E462B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '11px 20px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  calcBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#EEF6E8',
    color: '#1B3A29',
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: '10px 16px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  successBox: {
    background: 'var(--accent-green-soft)',
    color: '#166534',
    padding: '10px 14px',
    borderRadius: 0,
    fontSize: 13,
    fontWeight: 500,
  },
  errorBox: {
    background: 'var(--accent-red-soft)',
    color: 'var(--accent-red)',
    padding: '10px 14px',
    borderRadius: 0,
    fontSize: 13,
    fontWeight: 500,
  },
};
