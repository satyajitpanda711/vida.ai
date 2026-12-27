'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  ChevronRight,
  Leaf,
  ScanBarcode,
  Search,
  ShieldCheck,
  Sparkles,
  StopCircle,
  Zap,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { FoodAnalyzer, type EditableFoodAnalysis } from '@/components/FoodAnalyzer';
import { ONBOARDING_DRAFT_KEY } from '@/components/OnboardingFlow';

const SAMPLE_BARCODES = [
  { label: 'Nutella', barcode: '3017620422003', emoji: '🍫' },
  { label: 'Coca-Cola', barcode: '5449000000996', emoji: '🥤' },
  { label: 'Oat Milk', barcode: '7394376616228', emoji: '🥛' },
];

interface SearchResultItem {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  caloriesPer100g: number | null;
}

export default function ScanPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 48, textAlign: 'center', color: '#6B7280' }}>
          Loading scanner...
        </div>
      }
    >
      <ScanPageContent />
    </Suspense>
  );
}

function ScanPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const { user, loading: authLoading, apiFetch } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'analyze' | 'camera' | 'manual'>(
    initialQ ? 'manual' : 'analyze'
  );
  const [loggedSuccess, setLoggedSuccess] = useState<string | null>(null);
  const [guestScanUsed, setGuestScanUsed] = useState(false);
  const [query, setQuery] = useState(initialQ);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResultItem[] | null>(null);

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  useEffect(() => {
    setGuestScanUsed(localStorage.getItem('vida_guest_scan_used') === '1');
    return () => {
      if (scannerRef.current) {
        void scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  function markGuestScanUsed() {
    if (!user) {
      localStorage.setItem('vida_guest_scan_used', '1');
      setGuestScanUsed(true);
    }
  }

  const runNameSearch = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (cleaned.length < 2) {
        setSearchError('Enter at least 2 characters to search by name.');
        return;
      }
      setSearching(true);
      setSearchError(null);

      const res = await apiFetch<{ results: SearchResultItem[] }>(
        `/api/products/search?q=${encodeURIComponent(cleaned)}`
      );

      setSearching(false);
      if (!res.ok || !res.data) {
        setSearchError(res.error || 'Search failed');
        setResults([]);
        return;
      }
      setResults(res.data.results);
    },
    [apiFetch]
  );

  useEffect(() => {
    if (initialQ) {
      setMode('manual');
      setQuery(initialQ);
      if (/^\d{4,14}$/.test(initialQ.trim())) {
        router.push(`/product/${encodeURIComponent(initialQ.trim())}`);
      } else {
        void runNameSearch(initialQ);
      }
    }
  }, [initialQ, router, runNameSearch]);

  // Real-time debounced search as user types in Search / Barcode mode
  useEffect(() => {
    if (mode !== 'manual') return;
    const cleaned = query.trim();
    if (cleaned.length < 2 || /^\d{4,14}$/.test(cleaned)) {
      if (cleaned.length < 2) setResults(null);
      return;
    }

    const timer = setTimeout(() => {
      void runNameSearch(cleaned);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, mode, runNameSearch]);

  async function startCamera() {
    setCameraError(null);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('vida-qr-reader');
      scannerRef.current = instance;
      setScanning(true);

      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 150 } },
        (decodedText) => {
          void instance.stop().then(() => {
            setScanning(false);
            markGuestScanUsed();
            router.push(`/product/${encodeURIComponent(decodedText.trim())}`);
          });
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setScanning(false);
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Camera access unavailable. Use Search / Barcode instead.'
      );
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScanning(false);
  }

  function handleSearchOrBarcodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;

    if (/^\d{4,14}$/.test(cleaned)) {
      markGuestScanUsed();
      router.push(`/product/${encodeURIComponent(cleaned)}`);
    } else {
      void runNameSearch(cleaned);
    }
  }

  async function handleLogAnalyzedMeal(edited: EditableFoodAnalysis) {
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
        customName: edited.mealTitle,
        portionLabel: edited.portionLabel,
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
      title="Analyze Food"
      subtitle="Upload a food photo, scan a barcode, or describe a meal to see ingredients & nutrition."
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="vida-card"
        style={styles.container}
      >
        {!authLoading && !user && mode !== 'analyze' && (
          <div style={guestScanUsed ? styles.guestLimitBanner : styles.guestInfoBanner}>
            <span>
              {guestScanUsed
                ? 'You have used your 1 free guest scan. Sign up free for unlimited scans, or explore the sample products below.'
                : 'Guest Mode: 1 free custom scan included (plus unlimited sample scans below).'}
            </span>
            {guestScanUsed && (
              <Link href="/register" style={styles.guestCtaBtn}>
                Get Started Free
              </Link>
            )}
          </div>
        )}

        {loggedSuccess && (
          <div style={styles.guestInfoBanner}>
            <span>{loggedSuccess}</span>
            <Link href="/tracker" style={styles.guestCtaBtn}>
              View in Journal
            </Link>
          </div>
        )}

        {!authLoading && !user && guestScanUsed && mode !== 'analyze' ? null : (
          <>
            {/* Segmented Toggle */}
        <div style={styles.toggleWrap}>
          {(['analyze', 'camera', 'manual'] as const).map((tab) => {
            const active = mode === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  if (tab !== 'camera' && scanning) void stopCamera();
                  setMode(tab);
                }}
                style={styles.toggleBtn}
              >
                {active && (
                  <motion.div
                    layoutId="scanModePill"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    style={styles.toggleActiveBg}
                  />
                )}
                <span
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    color: active ? '#FFFFFF' : '#18181B',
                  }}
                >
                  {tab === 'analyze' ? (
                    <Sparkles size={15} />
                  ) : tab === 'camera' ? (
                    <Camera size={15} />
                  ) : (
                    <Search size={15} />
                  )}
                  {tab === 'analyze'
                    ? 'Analyze Meal / Photo'
                    : tab === 'camera'
                      ? 'Scan Barcode'
                      : 'Search Foods'}
                </span>
              </button>
            );
          })}
        </div>

        {mode === 'analyze' ? (
          <FoodAnalyzer
            goal={
              user?.biometrics?.fitnessGoal === 'lose'
                ? 'lose'
                : user?.biometrics?.fitnessGoal === 'gain'
                  ? 'gain'
                  : 'eat_healthier'
            }
            onAnalysisComplete={() => router.push('/scan/results')}
            onLogMeal={handleLogAnalyzedMeal}
            logButtonLabel={user ? 'Add to my Journal' : 'Save & add to Journal'}
          />
        ) : mode === 'camera' ? (
          <div style={styles.cameraArea}>
            <div style={styles.viewfinder}>
              <div id="vida-qr-reader" style={{ width: '100%', minHeight: 260 }} />
              {!scanning && (
                <div style={styles.viewfinderOverlay}>
                  {/* Botanical foliage on left edge of viewfinder */}
                  <svg
                    className="vida-desktop-only"
                    style={styles.vfLeaves}
                    width="110"
                    height="180"
                    viewBox="0 0 110 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 180C12 130 34 86 72 54C46 92 32 134 24 180H0Z"
                      fill="#629D54"
                      fillOpacity="0.45"
                    />
                    <path
                      d="M0 120C20 90 50 72 86 68C52 84 26 108 12 142L0 120Z"
                      fill="#82BC6F"
                      fillOpacity="0.38"
                    />
                    <path
                      d="M0 64C22 44 48 34 78 36C48 48 26 66 10 92L0 64Z"
                      fill="#4B8444"
                      fillOpacity="0.42"
                    />
                  </svg>

                  <div style={styles.vfLeft}>
                    <ScanBarcode size={40} color="#FFFFFF" strokeWidth={1.7} />
                    <p style={styles.overlayText}>
                      Align the product barcode within the frame
                    </p>
                  </div>

                  {/* Decorative pouch + corner brackets matching reference */}
                  <div className="vida-desktop-only" style={styles.vfBracketBox}>
                    <svg width="110" height="120" viewBox="0 0 110 120" fill="none">
                      <path d="M8 22V10C8 8.9 8.9 8 10 8H22" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                      <path d="M88 8H100C101.1 8 102 8.9 102 10V22" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                      <path d="M8 98V110C8 111.1 8.9 112 10 112H22" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                      <path d="M88 112H100C101.1 112 102 111.1 102 110V98" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                      <rect x="22" y="18" width="66" height="84" rx="10" fill="#F4EFE4" />
                      <path d="M22 76H88V92C88 97.5 83.5 102 78 102H32C26.5 102 22 97.5 22 92V76Z" fill="#78A75A" />
                      <rect x="34" y="62" width="42" height="22" rx="4" fill="#FFFFFF" />
                      <path d="M39 67V79M43 67V79M46 67V79M51 67V79M54 67V79M59 67V79M62 67V79M67 67V79M70 67V79" stroke="#18181B" strokeWidth="1.6" />
                    </svg>
                  </div>
                </div>
              )}
            </div>

            {cameraError && <div style={styles.errorBox}>{cameraError}</div>}

            <div style={styles.controls}>
              {!scanning ? (
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={startCamera}
                  style={styles.amberBtn}
                >
                  <Camera size={18} />
                  <span>Start Camera Scanner</span>
                </motion.button>
              ) : (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={stopCamera}
                  style={styles.stopBtn}
                >
                  <StopCircle size={18} />
                  <span>Stop Camera</span>
                </motion.button>
              )}
            </div>
          </div>
        ) : (
          <div style={styles.manualSection}>
            <form onSubmit={handleSearchOrBarcodeSubmit} style={styles.manualForm}>
              <label style={styles.label}>
                Product Name or Barcode
                <div style={styles.inputRow}>
                  <Search size={18} color="#9CA3AF" />
                  <input
                    type="text"
                    required
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Nutella, Greek Yogurt, or 3017620422003"
                    style={styles.input}
                  />
                </div>
              </label>
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={searching}
                style={styles.blackBtn}
              >
                <span>{searching ? 'Searching...' : 'Search Product'}</span>
                <ArrowRight size={16} />
              </motion.button>
            </form>

            {searchError && <div style={styles.errorBox}>{searchError}</div>}

            {results !== null && (
              <div style={styles.resultsWrap}>
                <div style={styles.resultsHeader}>
                  <span>
                    {results.length} matching product{results.length === 1 ? '' : 's'}
                  </span>
                </div>
                {results.length === 0 ? (
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0 }}>
                    No products matched &ldquo;{query}&rdquo;. Try another name or brand.
                  </p>
                ) : (
                  <div style={styles.resultsList}>
                    {results.map((item) => (
                      <Link
                        key={item.barcode}
                        href={`/product/${encodeURIComponent(item.barcode)}`}
                        onClick={() => markGuestScanUsed()}
                        style={styles.resultRow}
                      >
                        <div style={styles.resultLeft}>
                          <div style={styles.resultImgBox}>
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                style={styles.resultImg}
                              />
                            ) : (
                              <Leaf size={18} color="#58A52A" />
                            )}
                          </div>
                          <div>
                            <div style={styles.resultName}>{item.name}</div>
                            <div style={styles.resultMeta}>
                              {item.brand}
                              {item.caloriesPer100g !== null
                                ? ` · ${item.caloriesPer100g} kcal/100g`
                                : ''}
                              {item.nutriScore
                                ? ` · Nutri-Score ${item.nutriScore.toUpperCase()}`
                                : ''}
                            </div>
                          </div>
                        </div>
                        <ChevronRight size={16} color="#9CA3AF" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
          </>
        )}

        {/* Quick-Test Sample Barcodes */}
        <div style={styles.samplesWrap}>
          <span style={styles.samplesLabel}>Try a sample product:</span>
          <div style={styles.samplesRow}>
            {SAMPLE_BARCODES.map((item) => (
              <motion.button
                key={item.barcode}
                whileHover={{ y: -2, borderColor: '#74B743' }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => router.push(`/product/${item.barcode}`)}
                style={styles.sampleChip}
              >
                <span style={styles.sampleEmoji}>{item.emoji}</span>
                <span>
                  {item.label} ({item.barcode})
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Bottom 3 Feature Highlights matching reference */}
      <div style={styles.featuresRow}>
        <div style={styles.featureItem}>
          <div style={styles.featureIcon}>
            <Zap size={17} color="#42793E" />
          </div>
          <div>
            <div style={styles.featureTitle}>Instant Analysis</div>
            <div style={styles.featureSub}>Get nutrition facts in seconds</div>
          </div>
        </div>
        <div style={styles.featureItem}>
          <div style={styles.featureIcon}>
            <ShieldCheck size={17} color="#42793E" />
          </div>
          <div>
            <div style={styles.featureTitle}>Trusted Data</div>
            <div style={styles.featureSub}>Verified from reliable sources</div>
          </div>
        </div>
        <div style={styles.featureItem}>
          <div style={styles.featureIcon}>
            <Sparkles size={17} color="#42793E" />
          </div>
          <div>
            <div style={styles.featureTitle}>AI Insights</div>
            <div style={styles.featureSub}>Healthier choices and alternatives</div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 760,
    margin: '0 auto',
    padding: 26,
  },
  toggleWrap: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    background: '#FFFFFF',
    borderBottom: '1px solid #D4D4D0',
    marginBottom: 22,
  },
  toggleBtn: {
    position: 'relative',
    border: 'none',
    background: 'transparent',
    padding: '12px 10px',
    borderRadius: 0,
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    display: 'flex',
    justifyContent: 'center',
    color: '#111111',
  },
  toggleActiveBg: {
    position: 'absolute',
    inset: 0,
    borderRadius: 0,
    background: '#111111',
  },
  cameraArea: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
  },
  viewfinder: {
    position: 'relative',
    width: '100%',
    minHeight: 245,
    borderRadius: 0,
    overflow: 'hidden',
    background: '#283D16',
    border: '1px solid #111111',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinderOverlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    padding: '0 32px',
    gap: 20,
    background: 'rgba(22, 46, 31, 0.45)',
    pointerEvents: 'none',
  },
  vfLeft: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 10,
    textAlign: 'center',
  },
  vfLeaves: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    pointerEvents: 'none',
    zIndex: 0,
  },
  vfBracketBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayText: {
    color: '#F4F4F5',
    fontSize: 13.5,
    fontWeight: 500,
    margin: 0,
  },
  controls: {
    display: 'flex',
    justifyContent: 'center',
  },
  amberBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#66752A',
    color: '#FFFFFF',
    border: '1px solid #283D16',
    borderRadius: 0,
    padding: '12px 26px',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  stopBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#BA1A1A',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '12px 24px',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  manualSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  manualForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    fontSize: 13.5,
    fontWeight: 600,
  },
  inputRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    borderRadius: 0,
    padding: '12px 16px',
  },
  input: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    width: '100%',
    fontSize: 15,
  },
  blackBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    background: '#111111',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '14px 20px',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  errorBox: {
    width: '100%',
    background: 'var(--accent-red-soft)',
    color: 'var(--accent-red)',
    padding: '10px 14px',
    borderRadius: 0,
    fontSize: 13,
  },
  resultsWrap: {
    marginTop: 4,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  resultsHeader: {
    fontSize: 12.5,
    fontWeight: 600,
    color: 'var(--text-secondary)',
  },
  resultsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  resultRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '10px 12px',
    borderRadius: 0,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
  },
  resultLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  resultImgBox: {
    width: 44,
    height: 44,
    borderRadius: 0,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  resultImg: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
  },
  resultName: {
    fontSize: 14,
    fontWeight: 600,
    color: '#18181B',
  },
  resultMeta: {
    fontSize: 12,
    color: 'var(--text-secondary)',
  },
  samplesWrap: {
    marginTop: 26,
    paddingTop: 18,
    borderTop: '1px solid var(--border-warm)',
  },
  samplesLabel: {
    display: 'block',
    fontSize: 12.5,
    color: 'var(--text-secondary)',
    marginBottom: 10,
    fontWeight: 500,
  },
  samplesRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  sampleChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '7px 14px',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
    color: '#18181B',
  },
  sampleEmoji: {
    fontSize: 14,
  },
  featuresRow: {
    maxWidth: 760,
    margin: '20px auto 0',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 16,
    padding: '4px 8px',
  },
  featureItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 0,
    background: '#EBF5E6',
    border: '1px solid #D7EACF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureTitle: {
    fontSize: 13,
    fontWeight: 700,
    color: '#18181B',
  },
  featureSub: {
    fontSize: 11.5,
    color: 'var(--text-secondary)',
  },
  guestInfoBanner: {
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    color: '#1E462B',
    borderRadius: 0,
    padding: '10px 14px',
    fontSize: 12.5,
    fontWeight: 500,
    marginBottom: 16,
  },
  guestLimitBanner: {
    background: 'var(--accent-amber-soft)',
    border: '1px solid #F6DDA0',
    color: '#78350F',
    borderRadius: 0,
    padding: '12px 14px',
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 16,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  guestCtaBtn: {
    background: '#1E462B',
    color: '#FFFFFF',
    padding: '7px 14px',
    borderRadius: 0,
    fontSize: 12.5,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
};
