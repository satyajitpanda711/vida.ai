'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, ScanBarcode } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import {
  FoodAnalyzer,
  LATEST_ANALYSIS_KEY,
  type EditableFoodAnalysis,
} from '@/components/FoodAnalyzer';
import { ONBOARDING_DRAFT_KEY } from '@/components/OnboardingFlow';
import type { FoodAnalysis } from '@/lib/schemas';

export default function AnalysisResultsPage() {
  const router = useRouter();
  const { user, apiFetch } = useAuth();
  const { showToast } = useToast();
  const [initialAnalysis, setInitialAnalysis] = useState<FoodAnalysis | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loggedSuccess, setLoggedSuccess] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(LATEST_ANALYSIS_KEY);
        if (raw) {
          setInitialAnalysis(JSON.parse(raw) as FoodAnalysis);
        }
      } catch {
        // ignore parse errors
      } finally {
        setLoaded(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  async function handleLogMeal(edited: EditableFoodAnalysis) {
    setLoggedSuccess(null);
    if (!user) {
      try {
        sessionStorage.setItem(
          ONBOARDING_DRAFT_KEY,
          JSON.stringify({
            goal: 'eat_healthier',
            pendingMeal: edited,
          })
        );
      } catch {
        // ignore storage errors
      }
      router.push('/register?from=onboarding');
      return;
    }

    const res = await apiFetch('/api/logs', {
      method: 'POST',
      body: JSON.stringify({
        mealType: edited.mealType,
        productName: edited.mealTitle,
        dataSource: edited.provenance === 'user_entered' ? 'manual' : 'ai_estimated',
        idempotencyKey: edited.idempotencyKey,
        nutrients: edited.nutrients,
        notes: `Analyzed via Vida: ${edited.assumptions}`,
      }),
    });

    if (res.ok) {
      setLoggedSuccess(`Added "${edited.mealTitle}" to your Journal.`);
      showToast(`Added "${edited.mealTitle}" to your Journal.`, 'success');
    } else {
      showToast(res.error || 'Could not save meal.', 'error');
    }
  }

  return (
    <AppShell
      title="Food Analysis Results"
      subtitle="Review identified items, ingredient intelligence, and serving assumptions before saving."
    >
      <div style={styles.container}>
        <div style={styles.topRow}>
          <Link href="/scan" style={styles.backLink}>
            <ArrowLeft size={15} />
            <span>Back to Food Analysis</span>
          </Link>
        </div>

        {loggedSuccess && (
          <div style={styles.successBanner}>
            <span>{loggedSuccess}</span>
            <Link href="/tracker" style={styles.journalBtn}>
              <span>View in Journal</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        )}

        {!loaded ? (
          <div style={styles.emptyCard}>Loading analysis...</div>
        ) : !initialAnalysis ? (
          <div style={styles.emptyCard}>
            <h2 style={styles.emptyTitle}>No recent meal analysis found</h2>
            <p style={styles.emptyDesc}>
              Analyze a meal photo, barcode, or food description to inspect its ingredients and nutrition here.
            </p>
            <Link href="/scan" style={styles.primaryBtn}>
              <ScanBarcode size={16} />
              <span>Analyze Food</span>
            </Link>
          </div>
        ) : (
          <div className="vida-card" style={styles.resultsCard}>
            <FoodAnalyzer
              initialAnalysis={initialAnalysis}
              goal={
                user?.biometrics?.fitnessGoal === 'lose'
                  ? 'lose'
                  : user?.biometrics?.fitnessGoal === 'gain'
                    ? 'gain'
                    : 'eat_healthier'
              }
              onLogMeal={handleLogMeal}
              logButtonLabel={user ? 'Add to my Journal' : 'Save & add to Journal'}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 960,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  topRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    fontWeight: 500,
    color: '#111111',
  },
  successBanner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
    background: '#283D16',
    color: '#FFFFFF',
    padding: '14px 18px',
    fontSize: 13.5,
  },
  journalBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    color: '#111111',
    padding: '8px 14px',
    fontSize: 12.5,
    fontWeight: 600,
  },
  resultsCard: {
    padding: 24,
  },
  emptyCard: {
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    padding: 32,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 12,
  },
  emptyTitle: {
    margin: 0,
    fontSize: 22,
    fontWeight: 400,
    color: '#111111',
  },
  emptyDesc: {
    margin: 0,
    fontSize: 14,
    color: '#6E6E6B',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#111111',
    color: '#FFFFFF',
    padding: '12px 20px',
    fontSize: 13.5,
    fontWeight: 500,
    marginTop: 4,
  },
};
