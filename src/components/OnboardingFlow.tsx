'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Dumbbell,
  Flame,
  HeartPulse,
  Leaf,
  Scale,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { FoodAnalyzer, type EditableFoodAnalysis } from '@/components/FoodAnalyzer';

export type OnboardingGoal = 'lose' | 'gain' | 'eat_healthier' | 'maintain';

export interface OnboardingDraft {
  goal: OnboardingGoal;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active';
  livingSetup?: 'hostel_mess' | 'hostel_self' | 'home_kitchen';
  pendingMeal?: EditableFoodAnalysis;
}

export const ONBOARDING_DRAFT_KEY = 'vida_onboarding_draft';

const GOALS: Array<{
  id: OnboardingGoal;
  title: string;
  sub: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'lose',
    title: 'Lose weight',
    sub: 'Gentle calorie deficit with filling, high-fiber & protein meals',
    icon: <Flame size={18} color="#EA580C" />,
  },
  {
    id: 'gain',
    title: 'Build muscle',
    sub: 'Hit daily protein targets and fuel recovery',
    icon: <Dumbbell size={18} color="#2563EB" />,
  },
  {
    id: 'eat_healthier',
    title: 'Eat healthier',
    sub: 'Understand ingredients, cut hidden sugars, and eat cleaner',
    icon: <HeartPulse size={18} color="#16A34A" />,
  },
  {
    id: 'maintain',
    title: 'Maintain my weight',
    sub: 'Stay balanced and consistent without overthinking',
    icon: <Scale size={18} color="#7C3AED" />,
  },
];

export function OnboardingFlow() {
  const router = useRouter();
  const { user, apiFetch } = useAuth();

  // Screen 02 = Goal, Screen 03 = Minimal bio, Screen 04/05 = First food analysis & results
  const [step, setStep] = useState<2 | 3 | 4>(2);
  const [hasAnalysisResult, setHasAnalysisResult] = useState(false);

  const [goal, setGoal] = useState<OnboardingGoal>('eat_healthier');
  const [age, setAge] = useState<string>('');
  const [heightCm, setHeightCm] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('');
  const [activityLevel, setActivityLevel] = useState<
    'sedentary' | 'light' | 'moderate' | 'active'
  >('moderate');
  const [livingSetup, setLivingSetup] = useState<
    'hostel_mess' | 'hostel_self' | 'home_kitchen'
  >('home_kitchen');

  function selectGoalAndAdvance(selected: OnboardingGoal) {
    setGoal(selected);
    setTimeout(() => {
      setStep(3);
    }, 200);
  }

  function saveDraft(pendingMeal?: EditableFoodAnalysis) {
    const parsedAge = age ? Number(age) : undefined;
    const parsedHeight = heightCm ? Number(heightCm) : undefined;
    const parsedWeight = weightKg ? Number(weightKg) : undefined;
    const draft: OnboardingDraft = {
      goal,
      ...(parsedAge && parsedAge >= 13 ? { age: parsedAge } : {}),
      ...(parsedHeight && parsedHeight >= 100 ? { heightCm: parsedHeight } : {}),
      ...(parsedWeight && parsedWeight >= 25 ? { weightKg: parsedWeight } : {}),
      activityLevel,
      livingSetup,
      pendingMeal,
    };
    try {
      sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
  }

  async function handleLogMeal(edited: EditableFoodAnalysis) {
    if (user) {
      await apiFetch('/api/logs', {
        method: 'POST',
        body: JSON.stringify({
          mealType: edited.mealType,
          customName: edited.mealTitle,
          portionLabel: edited.portionLabel,
          source: 'ai_estimated',
          nutrients: edited.nutrients,
          notes: `Analyzed via Vida: ${edited.assumptions}`,
        }),
      });
      router.push('/tracker');
      return;
    }

    saveDraft(edited);
    router.push('/register?from=onboarding');
  }

  function handleSkipLogging() {
    saveDraft(undefined);
    if (user) {
      router.push('/');
    } else {
      router.push('/register?from=onboarding');
    }
  }

  const displayStep = step === 4 && hasAnalysisResult ? 5 : step;

  return (
    <div style={styles.page}>
      <header style={styles.topBar}>
        <Link href="/" style={styles.brand}>
          <div style={styles.logoBox}>
            <Leaf size={17} color="#8CE05A" fill="#8CE05A" />
          </div>
          <span style={styles.brandName}>Vida.ai</span>
        </Link>

        <div style={styles.progressWrap}>
          <span style={styles.stepLabel}>Step {displayStep} of 5</span>
          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressFill,
                width: `${(displayStep / 5) * 100}%`,
              }}
            />
          </div>
        </div>

        <Link href="/login" style={styles.signInLink}>
          Sign in
        </Link>
      </header>

      <main style={styles.main}>
        <AnimatePresence mode="wait">
          {step === 2 && (
            <motion.section
              key="step-2"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              style={styles.card}
            >
              <div style={styles.eyebrow}>PERSONALIZATION</div>
              <h1 style={styles.title}>What&apos;s your primary goal?</h1>
              <p style={styles.subtitle}>
                We&apos;ll tailor ingredient insights and nutrition tips around what matters to you.
              </p>

              <div style={styles.goalGrid}>
                {GOALS.map((item) => {
                  const active = goal === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectGoalAndAdvance(item.id)}
                      style={{
                        ...styles.goalCard,
                        ...(active ? styles.goalCardActive : {}),
                      }}
                    >
                      <div style={styles.goalIcon}>{item.icon}</div>
                      <div style={{ flex: 1, textAlign: 'left' }}>
                        <div style={styles.goalTitle}>{item.title}</div>
                        <div style={styles.goalSub}>{item.sub}</div>
                      </div>
                      <ArrowRight size={16} color="#71717A" />
                    </button>
                  );
                })}
              </div>
            </motion.section>
          )}

          {step === 3 && (
            <motion.section
              key="step-3"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              style={styles.card}
            >
              <button
                type="button"
                onClick={() => setStep(2)}
                style={styles.backBtn}
              >
                <ArrowLeft size={14} /> Back
              </button>

              <div style={styles.eyebrow}>OPTIONAL CONTEXT</div>
              <h1 style={styles.title}>A little about you</h1>
              <p style={styles.subtitle}>
                These details help estimate your daily energy &amp; protein needs accurately. You can skip anything and change it later.
              </p>

              <div style={styles.bioGrid}>
                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Age</span>
                  <input
                    type="number"
                    min={13}
                    max={100}
                    value={age}
                    placeholder="Optional"
                    onChange={(e) => setAge(e.target.value)}
                    style={styles.input}
                  />
                </label>

                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Height (cm)</span>
                  <input
                    type="number"
                    min={100}
                    max={250}
                    value={heightCm}
                    placeholder="Optional"
                    onChange={(e) => setHeightCm(e.target.value)}
                    style={styles.input}
                  />
                </label>

                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Current weight (kg)</span>
                  <input
                    type="number"
                    min={25}
                    max={300}
                    value={weightKg}
                    placeholder="Optional"
                    onChange={(e) => setWeightKg(e.target.value)}
                    style={styles.input}
                  />
                </label>

                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Activity level</span>
                  <select
                    value={activityLevel}
                    onChange={(e) =>
                      setActivityLevel(
                        e.target.value as 'sedentary' | 'light' | 'moderate' | 'active'
                      )
                    }
                    style={styles.input}
                  >
                    <option value="sedentary">Sedentary (desk job)</option>
                    <option value="light">Light (1–2 workouts/wk)</option>
                    <option value="moderate">Moderate (3–4 workouts/wk)</option>
                    <option value="active">Active (daily training)</option>
                  </select>
                </label>
              </div>

              <div style={{ marginTop: 14 }}>
                <span style={styles.fieldLabel}>Where do you mostly eat?</span>
                <div style={styles.livingRow}>
                  {[
                    { id: 'home_kitchen', label: 'Home Kitchen' },
                    { id: 'hostel_mess', label: 'Hostel / PG Mess' },
                    { id: 'hostel_self', label: 'Self-Cooking / Eating Out' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setLivingSetup(opt.id as NonNullable<OnboardingDraft['livingSetup']>)
                      }
                      style={{
                        ...styles.livingChip,
                        ...(livingSetup === opt.id ? styles.livingChipActive : {}),
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={styles.bioActions}>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  style={styles.primaryBtn}
                >
                  <span>Continue to first analysis</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  style={styles.skipBtn}
                >
                  Skip for now
                </button>
              </div>
            </motion.section>
          )}

          {step === 4 && (
            <motion.section
              key="step-4"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              style={styles.card}
            >
              <button
                type="button"
                onClick={() => setStep(3)}
                style={styles.backBtn}
              >
                <ArrowLeft size={14} /> Back
              </button>

              <div style={styles.eyebrow}>
                <Sparkles size={12} /> {hasAnalysisResult ? 'YOUR FIRST ANALYSIS' : 'FIRST FOOD ANALYSIS'}
              </div>
              <h1 style={styles.title}>
                {hasAnalysisResult
                  ? 'Here’s what’s in your meal'
                  : 'Let’s analyze your first meal'}
              </h1>
              <p style={styles.subtitle}>
                {hasAnalysisResult
                  ? 'Review the ingredient breakdown, adjust portions or numbers if needed, and optionally save it to your journal.'
                  : 'Take a photo, upload a nutrition label, or describe what you ate — no sign-up required.'}
              </p>

              <FoodAnalyzer
                goal={goal}
                onLogMeal={handleLogMeal}
                onSkipLogging={handleSkipLogging}
                logButtonLabel={user ? 'Add to my food journal' : 'Save & add to my journal'}
                showSkipButton
                onAnalysisReady={(res) => setHasAnalysisResult(Boolean(res))}
              />
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#E8E8E5',
    color: '#111111',
  },
  topBar: {
    maxWidth: 780,
    margin: '0 auto',
    padding: '16px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    textDecoration: 'none',
    color: '#111111',
  },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: 0,
    background: '#111111',
    display: 'grid',
    placeItems: 'center',
  },
  brandName: {
    fontWeight: 600,
    fontSize: 15,
  },
  progressWrap: {
    flex: 1,
    maxWidth: 260,
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  stepLabel: {
    fontSize: 11.5,
    fontWeight: 500,
    color: '#6E6E6B',
    textAlign: 'center',
    fontFamily: 'var(--font-spline-mono), monospace',
  },
  progressTrack: {
    height: 4,
    borderRadius: 0,
    background: '#D4D4D0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 0,
    background: '#66752A',
    transition: 'width 220ms cubic-bezier(0.2, 0, 0, 1)',
  },
  signInLink: {
    fontSize: 13,
    fontWeight: 500,
    color: '#111111',
    textDecoration: 'none',
  },
  main: {
    maxWidth: 680,
    margin: '12px auto 48px',
    padding: '0 24px',
  },
  card: {
    background: '#FFFFFF',
    border: '1px solid #D4D4D0',
    borderRadius: 0,
    padding: '32px 28px',
  },
  backBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    border: 'none',
    background: 'transparent',
    color: '#6E6E6B',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    padding: 0,
    marginBottom: 14,
  },
  eyebrow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#66752A',
    marginBottom: 8,
  },
  title: {
    margin: 0,
    fontSize: 28,
    fontWeight: 300,
    letterSpacing: '-0.02em',
  },
  subtitle: {
    margin: '8px 0 22px',
    fontSize: 14,
    color: '#6E6E6B',
    lineHeight: 1.5,
  },
  goalGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  goalCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    padding: '16px',
    borderRadius: 0,
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    cursor: 'pointer',
    transition: 'border-color 120ms ease-out, background-color 120ms ease-out',
  },
  goalCardActive: {
    borderColor: '#111111',
    background: '#F5F5F3',
  },
  goalIcon: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: 600,
    color: '#111111',
  },
  goalSub: {
    fontSize: 12.5,
    color: '#6E6E6B',
    marginTop: 2,
  },
  bioGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: 12,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  fieldLabel: {
    display: 'block',
    fontSize: 12.5,
    fontWeight: 500,
    color: '#111111',
  },
  input: {
    width: '100%',
    borderRadius: 0,
    border: '1px solid #D4D4D0',
    padding: '10px 12px',
    fontSize: 14,
    background: '#FFFFFF',
    color: '#111111',
  },
  livingRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  livingChip: {
    padding: '8px 14px',
    borderRadius: 0,
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    fontSize: 12.5,
    fontWeight: 500,
    color: '#111111',
    cursor: 'pointer',
  },
  livingChipActive: {
    background: '#111111',
    color: '#FFFFFF',
    borderColor: '#111111',
  },
  bioActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginTop: 24,
  },
  primaryBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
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
    padding: '6px 12px',
  },
};
