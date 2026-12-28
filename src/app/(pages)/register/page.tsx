'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Leaf,
  Lock,
  Mail,
  Ruler,
  Scale,
  User,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import {
  ONBOARDING_DRAFT_KEY,
  type OnboardingDraft,
} from '@/components/OnboardingFlow';

const DIET_OPTIONS = [
  'High Protein',
  'Low Sugar',
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Keto',
];

export default function RegisterPage() {
  const router = useRouter();
  const { apiFetch, refreshUser } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Biometrics & Fitness profile (no hardcoded defaults; user enters their own values)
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
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [onboardingDraft, setOnboardingDraft] = useState<OnboardingDraft | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as OnboardingDraft;
        setOnboardingDraft(parsed);
        if (parsed.age) setAge(String(parsed.age));
        if (parsed.heightCm) setHeightCm(String(parsed.heightCm));
        if (parsed.weightKg) setWeightKg(String(parsed.weightKg));
        if (parsed.activityLevel) setActivityLevel(parsed.activityLevel);
        if (parsed.livingSetup) setLivingSetup(parsed.livingSetup);
        setFitnessGoal(
          parsed.goal === 'eat_healthier' ? 'maintain' : parsed.goal
        );
        if (parsed.goal === 'eat_healthier') {
          setDietaryPreferences(['Low Sugar']);
        }
      } catch {
        // ignore invalid draft
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const recommendedTargets = useMemo(() => {
    const a = Number(age);
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!Number.isFinite(a) || a < 12 || !Number.isFinite(h) || h < 100 || !Number.isFinite(w) || w < 25) {
      return null;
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
    const calories = Math.max(Math.round(tdee + delta), 1200);
    const protein = Math.round(w * 1.8);
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(Math.round((calories - protein * 4 - fat * 9) / 4), 50);
    return { calories, protein, carbs, fat };
  }, [age, gender, heightCm, weightKg, activityLevel, fitnessGoal]);

  function toggleDiet(tag: string) {
    setDietaryPreferences((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function submitRegistration(skipBiometrics = false) {
    setError(null);
    if (!skipBiometrics && !recommendedTargets) {
      setError('Please enter valid age, height (cm), and weight (kg), or click Skip for now.');
      return;
    }
    setSubmitting(true);

    const payload: Record<string, unknown> = {
      name,
      email,
      password,
      dietaryPreferences,
      livingSetup,
    };

    if (!skipBiometrics && recommendedTargets) {
      payload.dailyCalorieGoal = recommendedTargets.calories;
      payload.macroGoals = {
        protein: recommendedTargets.protein,
        carbs: recommendedTargets.carbs,
        fat: recommendedTargets.fat,
      };
      payload.biometrics = {
        age: Number(age),
        gender,
        heightCm: Number(heightCm),
        weightKg: Number(weightKg),
        activityLevel,
        fitnessGoal,
      };
    }

    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      setSubmitting(false);
      setError(res.error || 'Could not create account');
      return;
    }

    if (onboardingDraft?.pendingMeal) {
      await apiFetch('/api/logs', {
        method: 'POST',
        body: JSON.stringify({
          mealType: onboardingDraft.pendingMeal.mealType,
          customName: onboardingDraft.pendingMeal.mealTitle,
          portionLabel: onboardingDraft.pendingMeal.portionLabel,
          source: 'ai_estimated',
          nutrients: onboardingDraft.pendingMeal.nutrients,
          notes: `Analyzed during onboarding: ${onboardingDraft.pendingMeal.assumptions}`,
        }),
      });
    }

    try {
      sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
    } catch {
      // ignore
    }

    setSubmitting(false);
    await refreshUser();
    router.push(onboardingDraft?.pendingMeal ? '/tracker' : '/');
  }

  function handleNextStep(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (onboardingDraft?.age && onboardingDraft?.heightCm && onboardingDraft?.weightKg) {
      void submitRegistration();
      return;
    }
    setStep(2);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitRegistration();
  }

  return (
    <div style={styles.page}>
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        style={styles.card}
      >
        <div style={styles.topRow}>
          <Link href="/" style={styles.brand}>
            <div style={styles.logoBox}>
              <Leaf size={20} color="#58A52A" fill="#58A52A" />
            </div>
            <span style={styles.brandName}>Vida.ai</span>
          </Link>
          <span style={styles.stepPill}>Step {step} of 2</span>
        </div>

        <h1 style={styles.title}>
          {onboardingDraft
            ? 'Save your journal & first analysis'
            : step === 1
              ? 'Create your account'
              : 'Your body & fitness goals'}
        </h1>
        <p style={styles.subtitle}>
          {onboardingDraft
            ? onboardingDraft.pendingMeal
              ? `Create your account to save "${onboardingDraft.pendingMeal.mealTitle}" and your personalized targets.`
              : 'Create your account to save your personalized nutrition targets.'
            : step === 1
              ? 'Start understanding packaged food and hitting your nutrition goals.'
              : 'We calculate your personalized daily calories & protein automatically.'}
        </p>

        {error && <div style={styles.errorBox}>{error}</div>}

        {step === 1 ? (
          <form onSubmit={handleNextStep} style={styles.form}>
            <label style={styles.label}>
              Full name
              <div style={styles.inputWrap}>
                <User size={16} color="#9CA3AF" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Satya"
                  style={styles.input}
                />
              </div>
            </label>

            <label style={styles.label}>
              Email address
              <div style={styles.inputWrap}>
                <Mail size={16} color="#9CA3AF" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={styles.input}
                />
              </div>
            </label>

            <label style={styles.label}>
              Password (min 8 chars)
              <div style={styles.inputWrap}>
                <Lock size={16} color="#9CA3AF" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={styles.input}
                />
              </div>
            </label>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={submitting}
              style={styles.submitBtn}
            >
              <span>
                {submitting
                  ? 'Saving your journal...'
                  : onboardingDraft
                    ? 'Create Account & Save'
                    : 'Continue to Fitness Profile'}
              </span>
              <ArrowRight size={16} />
            </motion.button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.twoCol}>
              <label style={styles.label}>
                Height (cm)
                <div style={styles.inputWrap}>
                  <Ruler size={15} color="#2E6A38" />
                  <input
                    type="number"
                    min={100}
                    max={250}
                    required
                    placeholder="e.g. 173"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    style={styles.input}
                  />
                </div>
              </label>
              <label style={styles.label}>
                Weight (kg)
                <div style={styles.inputWrap}>
                  <Scale size={15} color="#D97706" />
                  <input
                    type="number"
                    min={25}
                    max={300}
                    step="0.5"
                    required
                    placeholder="e.g. 72"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    style={styles.input}
                  />
                </div>
              </label>
            </div>

            <div style={styles.twoCol}>
              <label style={styles.label}>
                Age
                <div style={styles.inputWrap}>
                  <input
                    type="number"
                    min={12}
                    max={110}
                    required
                    placeholder="e.g. 24"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    style={styles.input}
                  />
                </div>
              </label>
              <label style={styles.label}>
                Gender
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                  style={styles.selectBox}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>
            </div>

            <div style={styles.twoCol}>
              <label style={styles.label}>
                Exercise / Activity
                <select
                  value={activityLevel}
                  onChange={(e) =>
                    setActivityLevel(
                      e.target.value as 'sedentary' | 'light' | 'moderate' | 'active'
                    )
                  }
                  style={styles.selectBox}
                >
                  <option value="sedentary">Sedentary (Desk job)</option>
                  <option value="light">Light (1–2 workouts/wk)</option>
                  <option value="moderate">Moderate (3–5 workouts/wk)</option>
                  <option value="active">Active (6–7 workouts/wk)</option>
                </select>
              </label>
              <label style={styles.label}>
                Goal
                <select
                  value={fitnessGoal}
                  onChange={(e) =>
                    setFitnessGoal(e.target.value as 'lose' | 'maintain' | 'gain')
                  }
                  style={styles.selectBox}
                >
                  <option value="lose">Lose Fat</option>
                  <option value="maintain">Maintain Weight</option>
                  <option value="gain">Lean Bulk / Muscle</option>
                </select>
              </label>
            </div>

            <label style={styles.label}>
              Living / Cooking Setup
              <select
                value={livingSetup}
                onChange={(e) =>
                  setLivingSetup(
                    e.target.value as 'hostel_mess' | 'hostel_self' | 'home_kitchen'
                  )
                }
                style={styles.selectBox}
              >
                <option value="home_kitchen">Home / Family Kitchen</option>
                <option value="hostel_mess">Hostel / PG (Mess Menu)</option>
                <option value="hostel_self">Hostel / PG (Self-Cooked / Tiffin)</option>
              </select>
            </label>

            {/* Live Target Preview */}
            <div style={styles.targetPreview}>
              <div style={styles.previewHead}>
                <Dumbbell size={15} color="#1E462B" />
                <span>Your Daily Targets</span>
              </div>
              {recommendedTargets ? (
                <div style={styles.previewValues}>
                  <span>
                    <Flame size={13} color="#EA580C" />{' '}
                    <strong>{recommendedTargets.calories}</strong> kcal
                  </span>
                  <span>
                    <strong>{recommendedTargets.protein}g</strong> Protein
                  </span>
                  <span>
                    <strong>{recommendedTargets.carbs}g</strong> Carbs
                  </span>
                  <span>
                    <strong>{recommendedTargets.fat}g</strong> Fat
                  </span>
                </div>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Enter your age, height, and weight above to calculate personalized daily targets.
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>
                Dietary Preferences (optional)
              </div>
              <div style={styles.chipGrid}>
                {DIET_OPTIONS.map((tag) => {
                  const active = dietaryPreferences.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleDiet(tag)}
                      style={{
                        ...styles.chip,
                        background: active ? '#EBF6E8' : '#FAF8F3',
                        borderColor: active ? '#58A52A' : 'var(--border-warm)',
                        fontWeight: active ? 600 : 500,
                      }}
                    >
                      {active && <Check size={12} color="#2E6A38" />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <button
                type="button"
                onClick={() => setStep(1)}
                style={styles.backBtn}
              >
                <ArrowLeft size={15} />
                <span>Back</span>
              </button>
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={submitting}
                style={{ ...styles.submitBtn, flex: 1, marginTop: 0 }}
              >
                <span>{submitting ? 'Creating account...' : 'Complete Sign Up'}</span>
                <ArrowRight size={16} />
              </motion.button>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitRegistration(true)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: 12.5,
                fontWeight: 600,
                textDecoration: 'underline',
                cursor: 'pointer',
                alignSelf: 'center',
                marginTop: 4,
              }}
            >
              Skip body details for now & enter app →
            </button>
          </form>
        )}

        <p style={styles.footerText}>
          Already have an account?{' '}
          <Link href="/login" style={styles.link}>
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: 'radial-gradient(circle at top left, #EBF5E4 0%, #F8F6F0 55%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 490,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: 30,
    boxShadow: '0 24px 60px -20px rgba(24, 24, 27, 0.1)',
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 0,
    background: 'var(--accent-green-soft)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 19,
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  stepPill: {
    fontSize: 12,
    fontWeight: 600,
    background: '#EEF6E8',
    color: '#1E462B',
    padding: '4px 10px',
    borderRadius: 0,
  },
  title: {
    margin: 0,
    fontSize: 23,
    fontWeight: 700,
    letterSpacing: '-0.025em',
  },
  subtitle: {
    margin: '6px 0 18px',
    fontSize: 13.5,
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
  },
  errorBox: {
    background: 'var(--accent-red-soft)',
    color: 'var(--accent-red)',
    padding: '10px 14px',
    borderRadius: 0,
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 14,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 13,
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 10,
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
    fontSize: 12.5,
    fontWeight: 600,
    color: '#27272A',
  },
  inputWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '10px 12px',
  },
  input: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    width: '100%',
    fontSize: 13.5,
    color: '#18181B',
  },
  selectBox: {
    padding: '10px 12px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 13,
    color: '#18181B',
    outline: 'none',
  },
  targetPreview: {
    background: 'linear-gradient(135deg, #EEF6E8 0%, #DCECD5 100%)',
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: '12px 14px',
  },
  previewHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 700,
    color: '#1E462B',
    marginBottom: 6,
  },
  previewValues: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 12,
    fontSize: 12.5,
    color: '#18181B',
  },
  chipGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '6px 11px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    fontSize: 12,
    cursor: 'pointer',
    color: '#18181B',
  },
  backBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FAF8F3',
    color: '#18181B',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '12px 16px',
    fontSize: 13.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  submitBtn: {
    marginTop: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    background: '#1E462B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '12px 18px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  footerText: {
    margin: '16px 0 0',
    textAlign: 'center',
    fontSize: 13,
    color: 'var(--text-secondary)',
  },
  link: {
    color: '#1E462B',
    fontWeight: 600,
    textDecoration: 'underline',
  },
};
