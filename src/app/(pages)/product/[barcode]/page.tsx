'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Droplet,
  ExternalLink,
  Flame,
  Leaf,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wheat,
  X,
} from 'lucide-react';
import { buildGoogleSearchUrl, formatCacheTimestamp } from '@/lib/verify-links';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { classifyApiFailure } from '@/lib/api-error';
import { AnalysisConfidenceIndicator } from '@/components/fallbacks/AnalysisConfidenceIndicator';
import { AnalysisErrorState } from '@/components/fallbacks/AnalysisErrorState';
import { BarcodeNotFound } from '@/components/fallbacks/BarcodeNotFound';
import type { ManualNutritionPayload } from '@/components/fallbacks/ManualNutritionEntry';
import type { AIAnalysis, IngredientInsight, NutrientProfile } from '@/lib/schemas';

interface ProductData {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  source?: string;
  categories: string[];
  ingredientsText: string;
  nutriScore: string | null;
  novaGroup: number | null;
  servingSize: string | null;
  nutrients: {
    per100g: NutrientProfile;
    perServing: NutrientProfile;
  };
  aiAnalysis: AIAnalysis | null;
}

interface AlternativeItem {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  source?: string;
  nutriScore: string | null;
  novaGroup: number | null;
  per100g: NutrientProfile;
  rank: number;
  reason: string;
  keyImprovements: string[];
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 48, textAlign: 'center', color: '#6B7280' }}>
          Loading product information...
        </div>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}

function ProductDetailContent() {
  const params = useParams<{ barcode: string }>();
  const barcode = params?.barcode ?? '';
  const { user, apiFetch } = useAuth();

  const [product, setProduct] = useState<ProductData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'alternatives'>('overview');
  const [basis, setBasis] = useState<'per100g' | 'perServing'>('per100g');

  // AI Analysis state
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Alternatives state
  const [alternatives, setAlternatives] = useState<AlternativeItem[] | null>(null);
  const [loadingAlts, setLoadingAlts] = useState(false);
  const [altsError, setAltsError] = useState<string | null>(null);

  // Quick Log state
  const [showLogForm, setShowLogForm] = useState(false);
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('snack');
  const [servings, setServings] = useState(1);
  const [logging, setLogging] = useState(false);
  const [logSuccess, setLogSuccess] = useState<string | null>(null);

  // Ingredient AI Modal state
  const [selectedIngredient, setSelectedIngredient] = useState<string | null>(null);
  const [ingredientInsight, setIngredientInsight] = useState<IngredientInsight | null>(null);
  const [ingredientCacheMeta, setIngredientCacheMeta] = useState<{
    cached: boolean;
    cachedAt?: string;
  } | null>(null);
  const [loadingIngredient, setLoadingIngredient] = useState(false);
  const [ingredientError, setIngredientError] = useState<string | null>(null);

  const loadProduct = React.useCallback(() => {
    if (!barcode) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);

    void apiFetch<{ product: ProductData }>(`/api/products/${encodeURIComponent(barcode)}`).then(
      (res) => {
        setLoading(false);
        if (!res.ok || !res.data?.product) {
          setErrorStatus(res.status || 500);
          setError(res.error || 'Product unavailable in current database');
          return;
        }
        const loaded = res.data.product;
        setProduct(loaded);
        if (user && !loaded.aiAnalysis) {
          void (async () => {
            setAnalyzing(true);
            setAnalysisError(null);
            const aiRes = await apiFetch<{ aiAnalysis: AIAnalysis }>(
              `/api/products/${encodeURIComponent(loaded.barcode)}/analyze`,
              { method: 'POST' }
            );
            setAnalyzing(false);
            if (aiRes.ok && aiRes.data?.aiAnalysis) {
              setProduct((prev) =>
                prev ? { ...prev, aiAnalysis: aiRes.data!.aiAnalysis } : prev
              );
            } else if (!aiRes.ok) {
              setAnalysisError(aiRes.error || 'Failed to analyze product');
            }
          })();
        }
      }
    );
  }, [barcode, apiFetch, user]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  async function handleSubmitMissingProduct(payload: ManualNutritionPayload) {
    const res = await apiFetch<{ product: ProductData }>(
      `/api/products/${encodeURIComponent(barcode)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          name: payload.name,
          brand: payload.brand,
          servingSize: payload.servingLabel,
          ingredientsText: payload.ingredientsText,
          nutrients: {
            calories: payload.calories,
            protein: payload.protein,
            carbs: payload.carbs,
            sugar: payload.sugar,
            fat: payload.fat,
            fiber: payload.fiber,
            sodiumMg: payload.sodiumMg,
          },
        }),
      }
    );
    if (!res.ok || !res.data?.product) {
      setError(
        res.status === 401
          ? 'Please sign in to submit a missing product to the database.'
          : res.error || 'Failed to save product.'
      );
      return;
    }
    setError(null);
    setErrorStatus(null);
    setProduct(res.data.product);
  }

  async function runAnalysis(force = false) {
    if (!product) return;
    setAnalyzing(true);
    setAnalysisError(null);

    const res = await apiFetch<{ aiAnalysis: AIAnalysis }>(
      `/api/products/${encodeURIComponent(product.barcode)}/analyze${force ? '?force=true' : ''}`,
      { method: 'POST' }
    );

    setAnalyzing(false);
    if (!res.ok || !res.data?.aiAnalysis) {
      setAnalysisError(
        res.status === 401
          ? 'Please sign in to run AI nutrition analysis.'
          : res.error || 'Failed to analyze product'
      );
      return;
    }

    setProduct({ ...product, aiAnalysis: res.data.aiAnalysis });
  }

  async function loadAlternatives(force = false) {
    if (!product) return;
    setLoadingAlts(true);
    setAltsError(null);

    const res = await apiFetch<{ alternatives: AlternativeItem[] }>(
      `/api/products/${encodeURIComponent(product.barcode)}/alternatives${force ? '?force=true' : ''}`
    );

    setLoadingAlts(false);
    if (!res.ok || !res.data) {
      setAltsError(
        res.status === 401
          ? 'Please sign in to discover AI-ranked healthier alternatives.'
          : res.error || 'Failed to load alternatives'
      );
      return;
    }

    setAlternatives(res.data.alternatives);
  }

  function handleTabChange(tab: 'overview' | 'alternatives') {
    setActiveTab(tab);
    if (tab === 'alternatives' && product && alternatives === null && !loadingAlts) {
      void loadAlternatives(false);
    }
  }

  async function handleLogFood(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setLogging(true);
    setLogSuccess(null);

    const res = await apiFetch('/api/logs', {
      method: 'POST',
      body: JSON.stringify({
        barcode: product.barcode,
        mealType,
        servings,
        basis:
          basis === 'perServing' && product.nutrients.perServing.calories !== null
            ? 'perServing'
            : 'per100g',
      }),
    });

    setLogging(false);
    if (res.ok) {
      setLogSuccess(`Logged ${servings} serving(s) to ${mealType}!`);
      setShowLogForm(false);
    } else {
      setLogSuccess(res.error || 'Please sign in to log food.');
    }
  }

  async function openIngredientModal(rawName: string) {
    const cleaned = rawName.replace(/[().*]/g, '').trim();
    if (!cleaned) return;
    setSelectedIngredient(cleaned);
    setIngredientInsight(null);
    setIngredientCacheMeta(null);
    setIngredientError(null);
    setLoadingIngredient(true);

    const res = await apiFetch<{
      insight: IngredientInsight;
      cached?: boolean;
      cachedAt?: string;
    }>('/api/ingredients/explain', {
      method: 'POST',
      body: JSON.stringify({
        ingredient: cleaned,
        productName: product?.name,
        ingredientsText: product?.ingredientsText,
      }),
    });

    setLoadingIngredient(false);
    if (!res.ok || !res.data?.insight) {
      setIngredientError(
        res.status === 401
          ? 'Please sign in to ask AI about individual ingredients.'
          : res.error || 'Could not analyze this ingredient.'
      );
      return;
    }

    setIngredientInsight(res.data.insight);
    setIngredientCacheMeta({
      cached: Boolean(res.data.cached),
      cachedAt: res.data.cachedAt,
    });
  }

  const parsedIngredients = product?.ingredientsText
    ? product.ingredientsText
        .split(/[,;]+/)
        .map((item) => item.trim())
        .filter((item) => item.length > 1)
    : [];

  const activeNutrients = product
    ? basis === 'perServing'
      ? product.nutrients.perServing
      : product.nutrients.per100g
    : null;

  // Allergen & Diet Conflict detection against user's dietaryPreferences
  const dietConflicts: string[] = [];
  if (product && user?.dietaryPreferences?.length) {
    const ingLower = product.ingredientsText.toLowerCase();
    const sugar100g = product.nutrients.per100g.sugar ?? 0;
    const carbs100g = product.nutrients.per100g.carbs ?? 0;

    for (const pref of user.dietaryPreferences) {
      const p = pref.toLowerCase();
      if (
        p === 'dairy-free' &&
        /\b(milk|whey|casein|butter|cream|cheese|lactose|ghee|paneer)\b/.test(ingLower)
      ) {
        dietConflicts.push('Contains dairy (conflicts with Dairy-Free)');
      }
      if (
        p === 'gluten-free' &&
        /\b(wheat|barley|rye|malt|gluten|maida|semolina)\b/.test(ingLower)
      ) {
        dietConflicts.push('Contains gluten/wheat (conflicts with Gluten-Free)');
      }
      if (
        p === 'vegan' &&
        /\b(milk|whey|egg|honey|gelatin|chicken|beef|pork|fish|butter|ghee|paneer)\b/.test(
          ingLower
        )
      ) {
        dietConflicts.push('May contain animal-derived ingredients (conflicts with Vegan)');
      }
      if (
        p === 'vegetarian' &&
        /\b(chicken|beef|pork|fish|gelatin|mutton|prawn|shrimp|meat)\b/.test(ingLower)
      ) {
        dietConflicts.push('Contains non-vegetarian ingredients (conflicts with Vegetarian)');
      }
      if (p === 'low sugar' && sugar100g > 15) {
        dietConflicts.push(`High sugar (${sugar100g}g/100g — conflicts with Low Sugar)`);
      }
      if (p === 'keto' && carbs100g > 15) {
        dietConflicts.push(`High carbs (${carbs100g}g/100g — conflicts with Keto)`);
      }
    }
  }

  return (
    <AppShell title="Product Details" subtitle={`Barcode: ${barcode}`}>
      <div style={{ marginBottom: 14 }}>
        <Link href="/scan" style={styles.backLink}>
          <ArrowLeft size={16} />
          <span>Back to Scanner</span>
        </Link>
      </div>

      {loading ? (
        <div className="vida-card" style={{ padding: 36, textAlign: 'center' }}>
          Loading product information...
        </div>
      ) : errorStatus === 404 || (!product && !error) ? (
        <BarcodeNotFound
          barcode={barcode}
          onProductSubmitted={handleSubmitMissingProduct}
        />
      ) : error || !product ? (
        <AnalysisErrorState
          failure={classifyApiFailure({
            status: errorStatus ?? undefined,
            error,
          })}
          onRetry={loadProduct}
        />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          style={styles.stack}
        >
          {/* Product Header Card */}
          <section className="vida-card" style={styles.headerCard}>
            <div style={styles.headerLeft}>
              <div style={styles.imgBox}>
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    style={styles.productImg}
                  />
                ) : (
                  <Leaf size={32} color="#58A52A" />
                )}
              </div>
              <div>
                <div style={{ marginBottom: 6 }}>
                  <AnalysisConfidenceIndicator
                    provenance={product.source === 'manual' ? 'user_entered' : 'verified_db'}
                    sourceLabel={
                      product.source === 'ifct2017'
                        ? 'IFCT 2017'
                        : product.source === 'usda_fdc'
                          ? 'USDA FoodData Central'
                          : product.source === 'manual'
                            ? 'User Submitted'
                            : 'Open Food Facts'
                    }
                  />
                </div>
                <h2 style={styles.productName}>{product.name}</h2>
                <p style={styles.brandText}>{product.brand}</p>
                <div style={styles.badgesRow}>
                  {product.nutriScore && (
                    <span style={styles.nutriBadge}>
                      Nutri-Score {product.nutriScore.toUpperCase()}
                    </span>
                  )}
                  {product.novaGroup && (
                    <span style={styles.novaBadge}>
                      NOVA {product.novaGroup} {product.novaGroup >= 4 ? '· Ultra-Processed' : ''}
                    </span>
                  )}
                  {product.servingSize && (
                    <span style={styles.servingBadge}>Serving: {product.servingSize}</span>
                  )}
                </div>
              </div>
            </div>

            <div style={styles.headerActions}>
              <a
                href={buildGoogleSearchUrl(
                  `${product.name}${product.brand ? ` ${product.brand}` : ''} nutrition ingredients`
                )}
                target="_blank"
                rel="noopener noreferrer"
                style={{ ...styles.printBtn, textDecoration: 'none' }}
                title="Verify product on Google"
              >
                <ExternalLink size={15} />
                <span>Google</span>
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                style={styles.printBtn}
                title="Print / Save PDF Report"
              >
                <Printer size={15} />
                <span>PDF</span>
              </button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => setShowLogForm((v) => !v)}
                style={styles.amberBtn}
              >
                <Plus size={16} />
                <span>Log to Journal</span>
              </motion.button>
            </div>
          </section>

          {dietConflicts.length > 0 && (
            <div style={styles.conflictBanner}>
              <ShieldAlert size={18} color="#B91C1C" />
              <div>
                <strong>Dietary Preference Alert:</strong>{' '}
                {dietConflicts.join(' · ')}
              </div>
            </div>
          )}

          {logSuccess && (
            <div style={styles.infoBanner}>
              <span>{logSuccess}</span>
              <Link href="/tracker" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                View Journal →
              </Link>
            </div>
          )}

          {showLogForm && (
            <motion.form
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleLogFood}
              className="vida-card"
              style={styles.logFormCard}
            >
              <select
                value={mealType}
                onChange={(e) =>
                  setMealType(e.target.value as 'breakfast' | 'lunch' | 'dinner' | 'snack')
                }
                style={styles.select}
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                style={{ ...styles.select, maxWidth: 110 }}
              />
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>serving(s)</span>
              <button type="submit" disabled={logging} style={styles.blackBtn}>
                {logging ? 'Saving...' : 'Save Log'}
              </button>
            </motion.form>
          )}

          {/* 2-Tab Navigation: Overview (Nutrition + AI Analysis) & Alternatives */}
          <div style={styles.tabsBar}>
            {(['overview', 'alternatives'] as const).map((tab) => {
              const active = activeTab === tab;
              const label = tab === 'overview' ? 'Overview' : 'Alternatives';
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleTabChange(tab)}
                  style={{
                    ...styles.tabBtn,
                    color: active ? '#18181B' : 'var(--text-secondary)',
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {label}
                  {active && (
                    <motion.div
                      layoutId="productTabLine"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      style={styles.tabUnderline}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <AnimatePresence mode="wait">
            {activeTab === 'overview' && activeNutrients && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                  gap: 20,
                  alignItems: 'start',
                }}
              >
                {/* 1. TOP PRIORITY: AI Nutrition Analysis */}
                <section className="vida-card" style={styles.card}>
                  <div style={styles.cardHeaderRow}>
                    <h3 style={styles.cardTitle}>AI Nutrition Analysis</h3>
                    {product.aiAnalysis && (
                      <button
                        type="button"
                        onClick={() => void runAnalysis(true)}
                        style={styles.refreshBtn}
                        title="Re-run AI Analysis"
                      >
                        <RefreshCw size={15} />
                      </button>
                    )}
                  </div>

                  {analyzing ? (
                    <div style={styles.centerMsg}>
                      <Sparkles size={26} color="#F5B942" />
                      <p>Analyzing nutrition profile...</p>
                    </div>
                  ) : analysisError ? (
                    <div style={styles.centerMsg}>
                      <p style={{ color: 'var(--accent-red)' }}>{analysisError}</p>
                    </div>
                  ) : !product.aiAnalysis ? (
                    <div style={styles.centerMsg}>
                      <p>
                        {user
                          ? 'Click below to generate an AI nutrition analysis.'
                          : 'Sign in to view AI nutrition analysis and health score.'}
                      </p>
                      {user ? (
                        <button
                          type="button"
                          onClick={() => void runAnalysis(false)}
                          style={styles.amberBtn}
                        >
                          <Sparkles size={15} />
                          <span>Analyze Product</span>
                        </button>
                      ) : (
                        <Link href="/login" style={styles.blackBtn}>
                          Sign In
                        </Link>
                      )}
                    </div>
                  ) : (
                    <div style={styles.analysisGrid}>
                      <div style={styles.scoreHeader}>
                        <div style={styles.scoreCircle}>
                          <span style={styles.scoreNum}>{product.aiAnalysis.healthScore}</span>
                          <span style={styles.scoreDenom}>/100</span>
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={styles.verdictTitle}>
                            {product.aiAnalysis.verdict.toUpperCase()} CHOICE
                          </div>
                          <p style={styles.summarySub}>{product.aiAnalysis.summary}</p>
                          {product.aiAnalysis.dietaryTags?.length > 0 && (
                            <div style={{ ...styles.badgesRow, marginTop: 8 }}>
                              {product.aiAnalysis.dietaryTags.map((tag, i) => (
                                <span key={i} style={styles.servingBadge}>
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Deterministic Score Breakdown */}
                      {product.aiAnalysis.scoreBreakdown &&
                        product.aiAnalysis.scoreBreakdown.length > 0 && (
                          <div>
                            <h4 style={styles.subHeading}>
                              Scientific Score Breakdown (Auditable)
                            </h4>
                            <div style={styles.scorePillsRow}>
                              {product.aiAnalysis.scoreBreakdown.map((item, idx) => (
                                <span
                                  key={idx}
                                  title={item.detail}
                                  style={{
                                    ...styles.scoreFactorPill,
                                    background:
                                      idx === 0
                                        ? '#FAF8F3'
                                        : item.points > 0
                                          ? 'var(--accent-green-soft)'
                                          : 'var(--accent-red-soft)',
                                    color:
                                      idx === 0
                                        ? '#18181B'
                                        : item.points > 0
                                          ? '#166534'
                                          : '#B91C1C',
                                  }}
                                >
                                  {idx === 0
                                    ? `${item.factor}: ${item.points}`
                                    : `${item.points > 0 ? `+${item.points}` : item.points} ${item.factor}`}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                      {/* Macro Quality Breakdown */}
                      {product.aiAnalysis.macroQuality && (
                        <div style={styles.macroQualityGrid}>
                          <div style={styles.mqBox}>
                            <div style={styles.mqLabel}>Protein Quality</div>
                            <div style={styles.mqText}>
                              {product.aiAnalysis.macroQuality.proteinQuality}
                            </div>
                          </div>
                          <div style={styles.mqBox}>
                            <div style={styles.mqLabel}>Carbs & Sugar</div>
                            <div style={styles.mqText}>
                              {product.aiAnalysis.macroQuality.carbAndSugarAssessment}
                            </div>
                          </div>
                          <div style={styles.mqBox}>
                            <div style={styles.mqLabel}>Fat Profile</div>
                            <div style={styles.mqText}>
                              {product.aiAnalysis.macroQuality.fatProfile}
                            </div>
                          </div>
                        </div>
                      )}

                      <div style={styles.insightsCols}>
                        <div>
                          <h4 style={styles.subHeading}>Strengths</h4>
                          <div style={styles.insightList}>
                            {product.aiAnalysis.pros.map((pro, i) => (
                              <div key={i} style={styles.insightRow}>
                                <CheckCircle2 size={16} color="#58A52A" />
                                <span>{pro}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div>
                          <h4 style={styles.subHeading}>Watch-outs & Flagged</h4>
                          <div style={styles.insightList}>
                            {product.aiAnalysis.cons.map((con, i) => (
                              <div key={i} style={styles.insightRow}>
                                <AlertTriangle size={16} color="#EF4444" />
                                <span>{con}</span>
                              </div>
                            ))}
                            {product.aiAnalysis.flaggedIngredients.map((flag, i) => (
                              <div key={`f-${i}`} style={styles.insightRow}>
                                <AlertTriangle size={16} color="#F59E0B" />
                                <span>
                                  <strong>{flag.ingredient}</strong> ({flag.severity}):{' '}
                                  {flag.concern}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Detailed Ingredient Breakdown */}
                      {product.aiAnalysis.ingredientBreakdown &&
                        product.aiAnalysis.ingredientBreakdown.length > 0 && (
                          <div>
                            <h4 style={styles.subHeading}>Ingredient Breakdown</h4>
                            <div style={styles.ingGrid}>
                              {product.aiAnalysis.ingredientBreakdown.map((ing, idx) => (
                                <motion.button
                                  key={idx}
                                  type="button"
                                  whileHover={{ y: -2 }}
                                  whileTap={{ scale: 0.98 }}
                                  onClick={() => void openIngredientModal(ing.name)}
                                  style={styles.ingCardBtn}
                                >
                                  <div style={styles.ingTop}>
                                    <strong style={{ fontSize: 13.5 }}>{ing.name}</strong>
                                    <span
                                      style={{
                                        ...styles.ingRoleBadge,
                                        background:
                                          ing.impact === 'positive'
                                            ? 'var(--accent-green-soft)'
                                            : ing.impact === 'caution'
                                              ? 'var(--accent-red-soft)'
                                              : 'var(--accent-amber-soft)',
                                        color:
                                          ing.impact === 'positive'
                                            ? '#166534'
                                            : ing.impact === 'caution'
                                              ? '#B91C1C'
                                              : '#92400E',
                                      }}
                                    >
                                      {ing.role}
                                    </span>
                                  </div>
                                  <p style={styles.ingExplain}>{ing.explanation}</p>
                                </motion.button>
                              ))}
                            </div>
                          </div>
                        )}

                      {(product.aiAnalysis.processingLevel ||
                        product.aiAnalysis.whoShouldLimit) && (
                        <div style={styles.insightsCols}>
                          {product.aiAnalysis.processingLevel && (
                            <div style={styles.mqBox}>
                              <div style={styles.mqLabel}>Processing Level</div>
                              <div style={styles.mqText}>
                                {product.aiAnalysis.processingLevel}
                              </div>
                            </div>
                          )}
                          {product.aiAnalysis.whoShouldLimit && (
                            <div style={styles.mqBox}>
                              <div style={styles.mqLabel}>Who Should Limit</div>
                              <div style={styles.mqText}>
                                {product.aiAnalysis.whoShouldLimit}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div style={styles.summaryCallout}>
                        <strong>Recommended frequency:</strong>{' '}
                        {product.aiAnalysis.recommendedFrequency}
                      </div>
                    </div>
                  )}
                </section>

                {/* 2. Right Column: Nutrition Facts & Raw Ingredients side-by-side */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <section className="vida-card" style={styles.card}>
                    <div style={styles.cardHeaderRow}>
                      <h3 style={styles.cardTitle}>
                        Nutrition ({basis === 'per100g' ? 'per 100 g' : 'per serving'})
                      </h3>
                      <div style={styles.basisToggle}>
                        <button
                          type="button"
                          onClick={() => setBasis('per100g')}
                          style={{
                            ...styles.basisBtn,
                            background: basis === 'per100g' ? '#18181B' : 'transparent',
                            color: basis === 'per100g' ? '#FFF' : '#52525B',
                          }}
                        >
                          100g
                        </button>
                        <button
                          type="button"
                          onClick={() => setBasis('perServing')}
                          style={{
                            ...styles.basisBtn,
                            background: basis === 'perServing' ? '#18181B' : 'transparent',
                            color: basis === 'perServing' ? '#FFF' : '#52525B',
                          }}
                        >
                          Serving
                        </button>
                      </div>
                    </div>

                    <div style={styles.nutrientList}>
                      <NutrientRow
                        icon={<Flame size={16} color="#F97316" />}
                        label="Calories"
                        value={activeNutrients.calories}
                        unit="kcal"
                      />
                      <NutrientRow
                        icon={<Leaf size={16} color="#58A52A" />}
                        label="Protein"
                        value={activeNutrients.protein}
                        unit="g"
                      />
                      <NutrientRow
                        icon={<Wheat size={16} color="#D97706" />}
                        label="Carbohydrates"
                        value={activeNutrients.carbs}
                        unit="g"
                      />
                      <NutrientRow
                        icon={<AlertTriangle size={16} color="#EF4444" />}
                        label="Sugar"
                        value={activeNutrients.sugar}
                        unit="g"
                      />
                      <NutrientRow
                        icon={<Droplet size={16} color="#B45309" />}
                        label="Fat"
                        value={activeNutrients.fat}
                        unit="g"
                      />
                      <NutrientRow
                        icon={<Droplet size={16} color="#78350F" />}
                        label="Saturated Fat"
                        value={activeNutrients.saturatedFat}
                        unit="g"
                      />
                      <NutrientRow
                        icon={<Leaf size={16} color="#16A34A" />}
                        label="Fiber"
                        value={activeNutrients.fiber}
                        unit="g"
                      />
                      <NutrientRow
                        icon={<Sparkles size={16} color="#6366F1" />}
                        label="Sodium"
                        value={activeNutrients.sodiumMg}
                        unit="mg"
                      />
                    </div>
                  </section>

                  <section className="vida-card" style={styles.card}>
                    <div style={styles.cardHeaderRow}>
                      <h3 style={styles.cardTitle}>Full Ingredients List</h3>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Click any ingredient for AI info
                      </span>
                    </div>
                    {parsedIngredients.length > 0 ? (
                      <div style={styles.ingChipWrap}>
                        {parsedIngredients.map((item, idx) => (
                          <motion.button
                            key={idx}
                            type="button"
                            whileHover={{ scale: 1.03, backgroundColor: '#FFF3D6' }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => void openIngredientModal(item)}
                            style={styles.ingChip}
                          >
                            <Sparkles size={12} color="#D97706" />
                            <span>{item}</span>
                          </motion.button>
                        ))}
                      </div>
                    ) : (
                      <p style={styles.ingredientsText}>
                        No ingredients list provided by manufacturer.
                      </p>
                    )}
                  </section>
                </div>
              </motion.div>
            )}

            {activeTab === 'alternatives' && (
              <motion.div
                key="alternatives"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="vida-card"
                style={styles.card}
              >
                <div style={styles.cardHeaderRow}>
                  <h3 style={styles.cardTitle}>Healthier Alternatives</h3>
                  <button
                    type="button"
                    onClick={() => void loadAlternatives(true)}
                    style={styles.refreshBtn}
                    title="Refresh alternatives"
                  >
                    <RefreshCw size={15} />
                  </button>
                </div>

                {loadingAlts ? (
                  <div style={styles.centerMsg}>
                    Finding healthier alternatives...
                  </div>
                ) : altsError ? (
                  <div style={styles.centerMsg}>
                    <p style={{ color: 'var(--accent-red)' }}>{altsError}</p>
                    {!user && (
                      <Link href="/login" style={styles.blackBtn}>
                        Sign In
                      </Link>
                    )}
                  </div>
                ) : !alternatives || alternatives.length === 0 ? (
                  <div style={styles.centerMsg}>
                    No healthier category peers matched the nutritional criteria for this item.
                  </div>
                ) : (
                  <div style={styles.altList}>
                    {alternatives.map((alt) => (
                      <Link
                        key={alt.barcode}
                        href={`/product/${alt.barcode}`}
                        style={styles.altCard}
                      >
                        <div style={styles.altLeft}>
                          <div style={styles.altImgBox}>
                            {alt.imageUrl ? (
                              <img
                                src={alt.imageUrl}
                                alt={alt.name}
                                style={styles.productImg}
                              />
                            ) : (
                              <Leaf size={20} color="#58A52A" />
                            )}
                          </div>
                          <div>
                            <div style={styles.altName}>{alt.name}</div>
                            <div style={styles.altBrand}>{alt.brand}</div>
                            <p style={styles.altReason}>{alt.reason}</p>
                            <div style={styles.badgesRow}>
                              {alt.keyImprovements.map((imp, idx) => (
                                <span key={idx} style={styles.impBadge}>
                                  {imp}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div style={styles.altRankBadge}>
                          #{alt.rank}
                          {alt.nutriScore ? ` · ${alt.nutriScore.toUpperCase()}` : ''}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <p style={styles.sourceAttribution}>
            {product.barcode.toUpperCase().startsWith('IFCT-')
              ? 'Nutrition data sourced from IFCT 2017 (Indian Food Composition Tables).'
              : 'Product nutrition data sourced from Open Food Facts.'}
          </p>
        </motion.div>
      )}

      {/* AI Ingredient Deep-Dive Modal */}
      <AnimatePresence>
        {selectedIngredient && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedIngredient(null)}
            style={styles.modalBackdrop}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              style={styles.modalCard}
            >
              <div style={styles.modalHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={styles.modalIcon}>
                    <Sparkles size={18} color="#D97706" />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                      {selectedIngredient}
                    </h3>
                    {ingredientInsight && (
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {ingredientInsight.category}
                        {ingredientCacheMeta?.cachedAt
                          ? ` · ${ingredientCacheMeta.cached ? 'Cached' : 'Analyzed'} ${formatCacheTimestamp(ingredientCacheMeta.cachedAt)}`
                          : ''}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIngredient(null)}
                  style={styles.modalClose}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>

              {loadingIngredient ? (
                <div style={styles.centerMsg}>
                  <Sparkles size={24} color="#F5B942" />
                  <p>Asking AI about {selectedIngredient}...</p>
                </div>
              ) : ingredientError ? (
                <div style={styles.centerMsg}>
                  <p style={{ color: 'var(--accent-red)' }}>{ingredientError}</p>
                  {!user && (
                    <Link href="/login" style={styles.blackBtn}>
                      Sign In
                    </Link>
                  )}
                </div>
              ) : ingredientInsight ? (
                <div style={styles.modalBody}>
                  <div style={styles.impactPillRow}>
                    <span
                      style={{
                        ...styles.ingRoleBadge,
                        padding: '5px 12px',
                        fontSize: 12,
                        background:
                          ingredientInsight.healthImpact === 'positive'
                            ? 'var(--accent-green-soft)'
                            : ingredientInsight.healthImpact === 'limit' ||
                                ingredientInsight.healthImpact === 'caution'
                              ? 'var(--accent-red-soft)'
                              : 'var(--accent-amber-soft)',
                        color:
                          ingredientInsight.healthImpact === 'positive'
                            ? '#166534'
                            : ingredientInsight.healthImpact === 'limit' ||
                                ingredientInsight.healthImpact === 'caution'
                              ? '#B91C1C'
                              : '#92400E',
                      }}
                    >
                      Impact: {ingredientInsight.healthImpact.toUpperCase()}
                    </span>
                  </div>

                  <div style={styles.mqBox}>
                    <div style={styles.mqLabel}>What it is</div>
                    <div style={styles.mqText}>{ingredientInsight.whatItIs}</div>
                  </div>
                  <div style={styles.mqBox}>
                    <div style={styles.mqLabel}>Why it&apos;s in this food</div>
                    <div style={styles.mqText}>{ingredientInsight.whatItDoesInFood}</div>
                  </div>
                  <div style={styles.mqBox}>
                    <div style={styles.mqLabel}>How it affects your body</div>
                    <div style={styles.mqText}>{ingredientInsight.bodyEffects}</div>
                  </div>
                  <div style={styles.mqBox}>
                    <div style={styles.mqLabel}>Who should limit or avoid</div>
                    <div style={styles.mqText}>{ingredientInsight.whoShouldAvoid}</div>
                  </div>
                  <div style={styles.summaryCallout}>
                    <strong>Daily guidance:</strong> {ingredientInsight.dailyGuidance}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                    <a
                      href={buildGoogleSearchUrl(`${selectedIngredient} food ingredient nutrition safety`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ ...styles.printBtn, textDecoration: 'none' }}
                    >
                      <ExternalLink size={14} />
                      <span>Verify on Google</span>
                    </a>
                  </div>
                </div>
              ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}

function NutrientRow({
  icon,
  label,
  value,
  unit,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | null;
  unit: string;
}) {
  return (
    <div style={styles.nutrientRow}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {icon}
        <span style={{ fontSize: 13.5, fontWeight: 500 }}>{label}</span>
      </div>
      <span style={{ fontSize: 13.5, fontWeight: 700 }}>
        {value !== null ? `${value} ${unit}` : '—'}
      </span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  backLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13.5,
    fontWeight: 600,
    color: 'var(--text-secondary)',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
  },
  headerCard: {
    padding: 22,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  imgBox: {
    width: 78,
    height: 78,
    borderRadius: 0,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  productImg: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
  },
  productName: {
    margin: 0,
    fontSize: 20,
    fontWeight: 700,
  },
  brandText: {
    margin: '3px 0 8px',
    fontSize: 13.5,
    color: 'var(--text-secondary)',
  },
  badgesRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  nutriBadge: {
    background: 'var(--accent-green-soft)',
    color: '#166534',
    fontSize: 11.5,
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: 0,
  },
  novaBadge: {
    background: 'var(--accent-amber-soft)',
    color: '#92400E',
    fontSize: 11.5,
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: 0,
  },
  servingBadge: {
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    fontSize: 11.5,
    padding: '4px 10px',
    borderRadius: 0,
    color: '#52525B',
  },
  headerActions: {
    display: 'flex',
    gap: 10,
  },
  amberBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#F5B942',
    color: '#18181B',
    border: 'none',
    borderRadius: 0,
    padding: '11px 18px',
    fontSize: 13.5,
    fontWeight: 700,
    cursor: 'pointer',
  },
  blackBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#18181B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '10px 18px',
    fontSize: 13.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  infoBanner: {
    background: 'var(--accent-green-soft)',
    color: '#166534',
    padding: '12px 18px',
    borderRadius: 0,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 13.5,
  },
  logFormCard: {
    padding: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  select: {
    padding: '9px 12px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 13.5,
  },
  tabsBar: {
    display: 'flex',
    gap: 24,
    borderBottom: '1px solid var(--border-warm)',
    paddingBottom: 2,
  },
  tabBtn: {
    position: 'relative',
    background: 'transparent',
    border: 'none',
    padding: '10px 4px 12px',
    fontSize: 14.5,
    cursor: 'pointer',
  },
  tabUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -2,
    height: 3,
    borderRadius: 0,
    background: '#F5B942',
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: 18,
  },
  card: {
    padding: 22,
  },
  cardHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 700,
  },
  basisToggle: {
    display: 'flex',
    gap: 4,
    background: '#FAF8F3',
    padding: 3,
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
  },
  basisBtn: {
    border: 'none',
    borderRadius: 0,
    padding: '5px 12px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  nutrientList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  nutrientRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 10px',
    borderRadius: 0,
    background: '#FAF8F3',
  },
  ingredientsText: {
    margin: 0,
    fontSize: 13.5,
    lineHeight: 1.65,
    color: '#3F3F46',
  },
  centerMsg: {
    padding: '32px 16px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
    color: 'var(--text-secondary)',
  },
  analysisGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  scoreHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 18,
    flexWrap: 'wrap',
  },
  scoreCircle: {
    width: 82,
    height: 82,
    borderRadius: 0,
    border: '6px solid #F5B942',
    background: '#FFFDF7',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  scoreNum: {
    fontSize: 22,
    fontWeight: 800,
    lineHeight: 1,
  },
  scoreDenom: {
    fontSize: 11,
    color: 'var(--text-secondary)',
  },
  verdictTitle: {
    fontSize: 16,
    fontWeight: 700,
    marginBottom: 4,
  },
  summarySub: {
    margin: 0,
    fontSize: 13.5,
    color: 'var(--text-secondary)',
    maxWidth: 620,
    lineHeight: 1.5,
  },
  refreshBtn: {
    marginLeft: 'auto',
    width: 34,
    height: 34,
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  insightsCols: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: 18,
  },
  subHeading: {
    margin: '0 0 10px',
    fontSize: 14,
    fontWeight: 700,
  },
  insightList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  insightRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    fontSize: 13.5,
    lineHeight: 1.45,
  },
  summaryCallout: {
    background: 'var(--accent-amber-soft)',
    border: '1px solid #F6DDA0',
    borderRadius: 0,
    padding: '12px 16px',
    fontSize: 13.5,
  },
  altList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  altCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 0,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
  },
  altLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
  },
  altImgBox: {
    width: 56,
    height: 56,
    borderRadius: 0,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  altName: {
    fontSize: 14.5,
    fontWeight: 700,
  },
  altBrand: {
    fontSize: 12,
    color: 'var(--text-secondary)',
    marginBottom: 4,
  },
  altReason: {
    margin: '0 0 6px',
    fontSize: 13,
    color: '#3F3F46',
  },
  impBadge: {
    background: 'var(--accent-green-soft)',
    color: '#166534',
    fontSize: 11,
    fontWeight: 600,
    padding: '3px 8px',
    borderRadius: 0,
  },
  altRankBadge: {
    background: '#E8F7DF',
    color: '#166534',
    fontWeight: 700,
    fontSize: 12.5,
    padding: '6px 12px',
    borderRadius: 0,
    whiteSpace: 'nowrap',
  },
  sourceAttribution: {
    margin: '4px 0 0',
    textAlign: 'center',
    fontSize: 12,
    color: 'var(--text-muted)',
  },
  macroQualityGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 12,
  },
  mqBox: {
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '12px 14px',
  },
  mqLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: '#18181B',
    marginBottom: 4,
  },
  mqText: {
    fontSize: 13,
    color: '#3F3F46',
    lineHeight: 1.45,
  },
  ingGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
    gap: 12,
  },
  ingCardBtn: {
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '12px 14px',
    textAlign: 'left',
    cursor: 'pointer',
    width: '100%',
  },
  ingChipWrap: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  ingChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '7px 12px',
    fontSize: 12.5,
    fontWeight: 500,
    color: '#18181B',
    cursor: 'pointer',
  },
  modalBackdrop: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(24, 24, 27, 0.48)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    zIndex: 100,
  },
  modalCard: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '86vh',
    overflowY: 'auto',
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: 24,
    boxShadow: '0 24px 60px rgba(24, 24, 27, 0.22)',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalIcon: {
    width: 38,
    height: 38,
    borderRadius: 0,
    background: 'var(--accent-amber-soft)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  modalBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  impactPillRow: {
    display: 'flex',
    gap: 8,
  },
  printBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    color: '#18181B',
    borderRadius: 0,
    padding: '10px 14px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  conflictBanner: {
    background: 'var(--accent-red-soft)',
    border: '1px solid #FECACA',
    color: '#991B1B',
    borderRadius: 0,
    padding: '12px 16px',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 13,
  },
  ingTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  ingRoleBadge: {
    fontSize: 11,
    fontWeight: 600,
    padding: '3px 8px',
    borderRadius: 0,
    whiteSpace: 'nowrap',
  },
  ingExplain: {
    margin: 0,
    fontSize: 12.5,
    color: '#52525B',
    lineHeight: 1.45,
  },
  scorePillsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  scoreFactorPill: {
    fontSize: 12,
    fontWeight: 600,
    padding: '5px 11px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
  },
};
