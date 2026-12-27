'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { buildGoogleSearchUrl } from '@/lib/verify-links';
import type { NutrientProfile } from '@/lib/schemas';
import type {
  NormalizedRecipeIngredient,
  RecipeInstructionStep,
  RecipeNutritionSummary,
} from '@/lib/schemas/recipe';

interface RecipeItem {
  _id: string;
  title: string;
  description: string;
  contentKind?: 'single_meal' | 'diet_plan';
  imageUrl: string | null;
  sourceUrl: string | null;
  sourceType: string;
  servings: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  cuisine: string;
  tags: string[];
  ingredients: NormalizedRecipeIngredient[];
  instructions: RecipeInstructionStep[];
  nutrition: RecipeNutritionSummary;
  createdAt: string;
}

type ImportMode = 'url' | 'text' | 'image';

const COLLAPSED_INGREDIENT_COUNT = 4;

export default function RecipesPage() {
  const { user, loading: authLoading, apiFetch } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showImport, setShowImport] = useState(true);
  const [mode, setMode] = useState<ImportMode>('url');
  const [sourceUrl, setSourceUrl] = useState('');
  const [rawText, setRawText] = useState('');
  const [servingsOverride, setServingsOverride] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);

  const [importing, setImporting] = useState(false);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [showAllIngredients, setShowAllIngredients] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('lunch');
  const [logging, setLogging] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    async function fetchInitial() {
      if (!user) {
        if (!cancelled) setLoadingRecipes(false);
        return;
      }
      const res = await apiFetch<{ recipes: RecipeItem[] }>('/api/recipes/import');
      if (cancelled) return;
      setLoadingRecipes(false);
      if (res.ok && res.data?.recipes) {
        setRecipes(res.data.recipes);
        if (res.data.recipes.length > 0) {
          setSelectedId((prev) => prev ?? res.data!.recipes[0]._id);
          setShowImport(false);
        }
      }
    }

    void fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, apiFetch]);

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);

    setOcrLoading(true);
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      const {
        data: { text },
      } = await worker.recognize(file);
      await worker.terminate();
      const cleaned = text.trim();
      if (cleaned.length >= 10) {
        setRawText(cleaned);
        showToast('Extracted recipe text from image. Review or import now.', 'success');
      } else {
        showToast('Could not read much text from image — add a short caption below.', 'info');
      }
    } catch {
      showToast('Image OCR unavailable — paste the recipe caption below.', 'error');
    } finally {
      setOcrLoading(false);
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to save and analyze recipes.', 'error');
      return;
    }

    const payload: Record<string, unknown> = {};
    if (mode === 'url') {
      if (!sourceUrl.trim()) {
        showToast('Paste a YouTube, Instagram, or recipe URL first.', 'error');
        return;
      }
      payload.sourceUrl = sourceUrl.trim();
      if (rawText.trim().length >= 10) {
        payload.rawText = rawText.trim();
      }
    } else {
      if (rawText.trim().length < 10) {
        showToast('Paste the recipe caption, transcript, or ingredients (min 10 chars).', 'error');
        return;
      }
      payload.rawText = rawText.trim();
      if (sourceUrl.trim()) {
        payload.sourceUrl = sourceUrl.trim();
      }
    }

    if (imagePreview && imagePreview.length < 1_400_000) {
      payload.imageUrl = imagePreview;
    }

    const servingsNum = Number(servingsOverride);
    if (Number.isFinite(servingsNum) && servingsNum > 0) {
      payload.servingsOverride = servingsNum;
    }

    setImporting(true);
    const res = await apiFetch<{ recipe: RecipeItem; importId: string }>(
      '/api/recipes/import',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    setImporting(false);

    if (!res.ok || !res.data?.recipe) {
      showToast(res.error || 'Could not import recipe. Try pasting the caption text.', 'error');
      return;
    }

    const created = res.data.recipe;
    setRecipes((prev) => [created, ...prev]);
    setSelectedId(created._id);
    setShowAllIngredients(false);
    setEditingTitle(false);
    setShowImport(false);
    setSourceUrl('');
    setRawText('');
    setServingsOverride('');
    setImagePreview(null);
    showToast(`Imported "${created.title}"!`, 'success');
  }

  async function handleSaveTitle(recipe: RecipeItem) {
    const trimmed = draftTitle.trim();
    if (!trimmed || trimmed === recipe.title) {
      setEditingTitle(false);
      return;
    }
    setSavingTitle(true);
    const res = await apiFetch<{ recipe: RecipeItem }>(`/api/recipes/${recipe._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: trimmed }),
    });
    setSavingTitle(false);

    if (!res.ok || !res.data?.recipe) {
      showToast(res.error || 'Could not rename recipe.', 'error');
      return;
    }

    setRecipes((prev) =>
      prev.map((item) => (item._id === recipe._id ? res.data!.recipe : item))
    );
    setEditingTitle(false);
    showToast('Recipe renamed.', 'success');
  }

  async function handleRecalculateServings(recipe: RecipeItem, nextServings: number) {
    if (nextServings <= 0) return;
    setRecalculating(true);
    const res = await apiFetch<{ recipe: RecipeItem }>(
      `/api/recipes/${recipe._id}/recalculate`,
      {
        method: 'POST',
        body: JSON.stringify({ servings: nextServings }),
      }
    );
    setRecalculating(false);

    if (!res.ok || !res.data?.recipe) {
      showToast(res.error || 'Could not recalculate servings.', 'error');
      return;
    }

    setRecipes((prev) =>
      prev.map((item) => (item._id === recipe._id ? res.data!.recipe : item))
    );
    showToast(`Updated to ${nextServings} serving${nextServings === 1 ? '' : 's'}.`, 'success');
  }

  async function handleLogServing(recipe: RecipeItem) {
    setLogging(true);
    const res = await apiFetch<{ deduplicated?: boolean }>(
      `/api/recipes/${recipe._id}/log`,
      {
        method: 'POST',
        body: JSON.stringify({
          mealType,
          servingsConsumed: 1,
          idempotencyKey: `recipe-${recipe._id}-${Date.now()}`,
        }),
      }
    );
    setLogging(false);

    if (!res.ok) {
      showToast(res.error || 'Could not log recipe to journal.', 'error');
      return;
    }

    showToast(`Logged 1 serving of "${recipe.title}" to ${mealType}.`, 'success');
  }

  async function handleDelete(recipe: RecipeItem) {
    const res = await apiFetch<{ deletedId: string }>(`/api/recipes/${recipe._id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      showToast(res.error || 'Could not delete recipe.', 'error');
      return;
    }
    const next = recipes.filter((r) => r._id !== recipe._id);
    setRecipes(next);
    if (selectedId === recipe._id) {
      setSelectedId(next[0]?._id ?? null);
    }
    if (next.length === 0) {
      setShowImport(true);
    }
    showToast(`Removed "${recipe.title}".`, 'info');
  }

  const activeRecipe = recipes.find((r) => r._id === selectedId) ?? recipes[0] ?? null;
  const visibleIngredients = activeRecipe
    ? showAllIngredients
      ? activeRecipe.ingredients
      : activeRecipe.ingredients.slice(0, COLLAPSED_INGREDIENT_COUNT)
    : [];
  const hasMoreIngredients =
    (activeRecipe?.ingredients.length ?? 0) > COLLAPSED_INGREDIENT_COUNT;

  return (
    <AppShell
      title="Recipes"
      subtitle="Save dishes from links, captions, or screenshots with simplified steps and per-serving macros."
    >
      <div style={styles.page}>
        {!authLoading && !user ? (
          <div style={styles.card}>
            <h2 style={styles.h2}>Sign in to save & analyze recipes</h2>
            <p style={styles.mutedText}>
              Import recipes from links, captions, or screenshots and log them directly to your daily journal.
            </p>
            <Link href="/login" style={styles.primaryBtn}>
              Sign In
            </Link>
          </div>
        ) : (
          <>
            {/* Top bar: Toggle Import */}
            <div style={styles.topBar}>
              <div style={styles.sectionLabel}>
                {recipes.length > 0
                  ? `${recipes.length} SAVED RECIPE${recipes.length === 1 ? '' : 'S'}`
                  : 'GET STARTED'}
              </div>
              <button
                type="button"
                onClick={() => setShowImport((v) => !v)}
                style={showImport && recipes.length > 0 ? styles.outlineBtn : styles.primaryBtn}
              >
                {showImport && recipes.length > 0 ? <X size={14} /> : <Plus size={14} />}
                <span>{showImport && recipes.length > 0 ? 'Hide Import' : 'Import Recipe'}</span>
              </button>
            </div>

            {/* Collapsible Import Panel */}
            {showImport && (
              <section style={styles.card}>
                <div style={styles.modeTabs}>
                  <button
                    type="button"
                    onClick={() => setMode('url')}
                    style={{
                      ...styles.modeBtn,
                      ...(mode === 'url' ? styles.modeBtnActive : {}),
                    }}
                  >
                    <Link2 size={14} />
                    <span>Link / Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('text')}
                    style={{
                      ...styles.modeBtn,
                      ...(mode === 'text' ? styles.modeBtnActive : {}),
                    }}
                  >
                    <Sparkles size={14} />
                    <span>Caption / Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('image')}
                    style={{
                      ...styles.modeBtn,
                      ...(mode === 'image' ? styles.modeBtnActive : {}),
                    }}
                  >
                    <ImageIcon size={14} />
                    <span>Screenshot</span>
                  </button>
                </div>

                <form onSubmit={handleImport} style={styles.form}>
                  {mode === 'url' && (
                    <div>
                      <label style={styles.label}>YouTube, Instagram, or Recipe URL</label>
                      <input
                        type="url"
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=... or recipe link"
                        style={styles.input}
                      />
                    </div>
                  )}

                  {mode === 'image' && (
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImagePick}
                        style={{ display: 'none' }}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        style={styles.uploadBtn}
                      >
                        {ocrLoading ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Upload size={15} />
                        )}
                        <span>
                          {ocrLoading
                            ? 'Reading recipe text...'
                            : 'Upload recipe screenshot or food photo'}
                        </span>
                      </button>
                      {imagePreview && (
                        <img
                          src={imagePreview}
                          alt="Uploaded recipe preview"
                          style={styles.previewImg}
                        />
                      )}
                    </div>
                  )}

                  <div>
                    <label style={styles.label}>
                      {mode === 'url'
                        ? 'Optional: Paste Instagram caption or transcript'
                        : 'Recipe caption, transcript, or ingredient list'}
                    </label>
                    <textarea
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      rows={3}
                      placeholder="e.g. 200g paneer, 1 tbsp ghee, 1 onion, 2 tomatoes, 1 tsp garam masala. Saute onions, add tomatoes and paneer..."
                      style={styles.textarea}
                    />
                  </div>

                  <div style={styles.rowBetween}>
                    <div style={{ maxWidth: 160 }}>
                      <label style={styles.label}>Servings (optional)</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={servingsOverride}
                        onChange={(e) => setServingsOverride(e.target.value)}
                        placeholder="Auto"
                        style={styles.input}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={importing || ocrLoading}
                      style={{ ...styles.primaryBtn, alignSelf: 'flex-end' }}
                    >
                      {importing ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <ChefHat size={15} />
                      )}
                      <span>{importing ? 'Extracting...' : 'Extract Recipe'}</span>
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Main Content: Saved Recipes + Active Recipe */}
            <div style={styles.grid}>
              {recipes.length > 0 && (
                <section style={{ ...styles.card, padding: 14 }}>
                  <div style={styles.sectionLabel}>YOUR RECIPE BOX</div>
                  {loadingRecipes ? (
                    <p style={styles.mutedText}>Loading recipes...</p>
                  ) : (
                    <div style={styles.recipeList}>
                      {recipes.map((r) => {
                        const active = activeRecipe?._id === r._id;
                        return (
                          <button
                            key={r._id}
                            type="button"
                            onClick={() => {
                              setSelectedId(r._id);
                              setShowAllIngredients(false);
                              setEditingTitle(false);
                            }}
                            style={{
                              ...styles.recipeListItem,
                              ...(active ? styles.recipeListItemActive : {}),
                            }}
                          >
                            <div style={{ textAlign: 'left', flex: 1, minWidth: 0 }}>
                              <div style={styles.listTitle}>{r.title}</div>
                              <div style={styles.listMeta}>
                                {Math.round(r.nutrition.perServing.calories ?? 0)} kcal ·{' '}
                                {Math.round(r.nutrition.perServing.protein ?? 0)}g P ·{' '}
                                {r.servings} srv
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              <div>
                {activeRecipe ? (
                  <section style={styles.card}>
                    {activeRecipe.imageUrl && !brokenImages[activeRecipe._id] && (
                      <img
                        src={activeRecipe.imageUrl}
                        alt={activeRecipe.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [activeRecipe._id]: true,
                          }))
                        }
                        style={styles.heroImg}
                      />
                    )}

                    {activeRecipe.contentKind === 'diet_plan' && (
                      <div style={styles.dietBanner}>
                        <AlertCircle size={16} color="#66752A" style={{ flexShrink: 0 }} />
                        <div style={{ flex: 1, fontSize: 13 }}>
                          <strong>Multi-meal diet plan detected:</strong> Macros below combine all listed meals.
                          For day-by-day scheduling,{' '}
                          <Link href="/planner" style={{ color: '#283D16', fontWeight: 600 }}>
                            open Meal Planner →
                          </Link>
                        </div>
                      </div>
                    )}

                    <div style={styles.detailHeader}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div style={styles.badgeRow}>
                          <span style={styles.tagBadge}>{activeRecipe.sourceType.toUpperCase()}</span>
                          {activeRecipe.cuisine && (
                            <span style={styles.tagBadge}>{activeRecipe.cuisine}</span>
                          )}
                        </div>

                        {editingTitle ? (
                          <div style={styles.renameRow}>
                            <input
                              type="text"
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              style={styles.input}
                              autoFocus
                            />
                            <button
                              type="button"
                              disabled={savingTitle}
                              onClick={() => void handleSaveTitle(activeRecipe)}
                              style={styles.primaryBtn}
                            >
                              <Check size={14} />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTitle(false)}
                              style={styles.outlineBtn}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <div style={styles.titleRow}>
                            <h2 style={styles.h2}>{activeRecipe.title}</h2>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTitle(activeRecipe.title);
                                setEditingTitle(true);
                              }}
                              style={styles.iconOnlyBtn}
                              aria-label="Rename recipe"
                              title="Rename recipe"
                            >
                              <Edit3 size={14} />
                            </button>
                          </div>
                        )}

                        {activeRecipe.description && (
                          <p style={styles.mutedText}>{activeRecipe.description}</p>
                        )}
                      </div>

                      <div style={styles.actionGroup}>
                        <button
                          type="button"
                          onClick={() => void handleDelete(activeRecipe)}
                          style={styles.outlineBtn}
                          aria-label="Delete recipe"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Per-serving macros */}
                    <div style={styles.rowBetween}>
                      <div style={styles.sectionLabel}>NUTRITION PER SERVING</div>
                      <a
                        href={buildGoogleSearchUrl(
                          `${activeRecipe.title} calories protein carbs fat nutrition facts`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={styles.toggleLink}
                      >
                        <ExternalLink size={13} />
                        <span>Verify nutrients on Google</span>
                      </a>
                    </div>
                    <div style={styles.macroBar}>
                      <MacroBox label="Calories / srv" value={activeRecipe.nutrition.perServing.calories} unit="kcal" />
                      <MacroBox label="Protein" value={activeRecipe.nutrition.perServing.protein} unit="g" />
                      <MacroBox label="Carbs" value={activeRecipe.nutrition.perServing.carbs} unit="g" />
                      <MacroBox label="Fat" value={activeRecipe.nutrition.perServing.fat} unit="g" />
                    </div>

                    {/* Servings adjuster & Log */}
                    <div style={styles.logBar}>
                      <div style={styles.servingsAdjust}>
                        <Utensils size={14} />
                        <span style={styles.monoLabel}>Servings: {activeRecipe.servings}</span>
                        <button
                          type="button"
                          disabled={recalculating || activeRecipe.servings <= 1}
                          onClick={() =>
                            void handleRecalculateServings(
                              activeRecipe,
                              Math.max(1, activeRecipe.servings - 1)
                            )
                          }
                          style={styles.miniBtn}
                        >
                          -
                        </button>
                        <button
                          type="button"
                          disabled={recalculating}
                          onClick={() =>
                            void handleRecalculateServings(activeRecipe, activeRecipe.servings + 1)
                          }
                          style={styles.miniBtn}
                        >
                          +
                        </button>
                        {recalculating && <RefreshCw size={13} className="animate-spin" />}
                      </div>

                      <div style={styles.logControls}>
                        <select
                          value={mealType}
                          onChange={(e) =>
                            setMealType(
                              e.target.value as 'breakfast' | 'lunch' | 'dinner' | 'snack'
                            )
                          }
                          style={styles.select}
                        >
                          <option value="breakfast">Breakfast</option>
                          <option value="lunch">Lunch</option>
                          <option value="snack">Snack</option>
                          <option value="dinner">Dinner</option>
                        </select>
                        <button
                          type="button"
                          disabled={logging}
                          onClick={() => void handleLogServing(activeRecipe)}
                          style={styles.primaryBtn}
                        >
                          {logging ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Plus size={14} />
                          )}
                          <span>Log 1 Serving</span>
                        </button>
                      </div>
                    </div>

                    {/* Expandable Ingredients */}
                    <div style={styles.subSection}>
                      <div style={styles.rowBetween}>
                        <div style={styles.sectionLabel}>
                          INGREDIENTS ({activeRecipe.ingredients.length})
                        </div>
                        {hasMoreIngredients && (
                          <button
                            type="button"
                            onClick={() => setShowAllIngredients((v) => !v)}
                            style={styles.toggleLink}
                          >
                            <span>
                              {showAllIngredients
                                ? 'Show less'
                                : `Show all ${activeRecipe.ingredients.length}`}
                            </span>
                            {showAllIngredients ? (
                              <ChevronUp size={14} />
                            ) : (
                              <ChevronDown size={14} />
                            )}
                          </button>
                        )}
                      </div>
                      <div style={styles.ingList}>
                        {visibleIngredients.map((ing, idx) => (
                          <div key={`${ing.name}-${idx}`} style={styles.ingRow}>
                            <div>
                              <span style={{ fontWeight: 600 }}>
                                {ing.quantity} {ing.unit} {ing.name}
                              </span>
                              {ing.preparation ? ` (${ing.preparation})` : ''}
                              <span style={styles.ingGrams}> · {ing.grams}g</span>
                            </div>
                            <div style={styles.ingRight}>
                              <span style={styles.monoLabel}>
                                {Math.round(ing.nutrients.calories ?? 0)} kcal ·{' '}
                                {Math.round(ing.nutrients.protein ?? 0)}g P
                              </span>
                              <span style={styles.sourceTag}>{ing.matchedSource.toUpperCase()}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Simplified Steps */}
                    <div style={styles.subSection}>
                      <div style={styles.sectionLabel}>SIMPLIFIED STEPS</div>
                      <div style={styles.stepList}>
                        {activeRecipe.instructions.map((step) => (
                          <div key={step.stepNumber} style={styles.stepRow}>
                            <div style={styles.stepNum}>{step.stepNumber}</div>
                            <div style={{ flex: 1 }}>
                              <div style={styles.stepTitle}>
                                {step.title}
                                {step.durationMinutes ? (
                                  <span style={styles.stepTime}>
                                    <Clock size={12} /> {step.durationMinutes}m
                                  </span>
                                ) : null}
                              </div>
                              <p style={styles.stepText}>{step.instruction}</p>
                              {step.tip && <div style={styles.stepTip}>Tip: {step.tip}</div>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                ) : !showImport ? (
                  <section style={styles.card}>
                    <div style={{ textAlign: 'center', padding: '36px 16px' }}>
                      <Flame size={28} color="#66752A" style={{ margin: '0 auto 10px' }} />
                      <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 600 }}>
                        Your Recipe Box is Ready
                      </h3>
                      <p style={styles.mutedText}>
                        Click Import Recipe above to turn a YouTube link, Reel caption, or screenshot into clean steps and macros.
                      </p>
                    </div>
                  </section>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function MacroBox({
  label,
  value,
  unit,
}: {
  label: string;
  value: NutrientProfile['calories'];
  unit: string;
}) {
  return (
    <div style={styles.macroBox}>
      <div style={styles.macroLabel}>{label}</div>
      <div style={styles.macroVal}>
        {value !== null ? Math.round(value) : '—'} <span style={styles.macroUnit}>{unit}</span>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(240px, 300px) minmax(0, 1fr)',
    gap: 20,
    alignItems: 'start',
  },
  card: {
    background: '#FFFFFF',
    border: '1px solid #D4D4D0',
    padding: 20,
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  sectionLabel: {
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 11,
    letterSpacing: '0.08em',
    color: '#6E6E6B',
  },
  modeTabs: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 8,
  },
  modeBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '9px 10px',
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    color: '#111111',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  modeBtnActive: {
    background: '#111111',
    color: '#FFFFFF',
    borderColor: '#111111',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  label: {
    display: 'block',
    fontSize: 12,
    fontWeight: 500,
    color: '#6E6E6B',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    padding: '9px 12px',
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    fontSize: 13.5,
    color: '#111111',
    boxSizing: 'border-box',
  },
  textarea: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    fontSize: 13.5,
    color: '#111111',
    resize: 'vertical',
    boxSizing: 'border-box',
  },
  uploadBtn: {
    width: '100%',
    padding: '12px',
    border: '1px dashed #66752A',
    background: '#F5F5F3',
    color: '#111111',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
  previewImg: {
    width: '100%',
    maxHeight: 180,
    objectFit: 'cover',
    border: '1px solid #D4D4D0',
    marginTop: 8,
  },
  heroImg: {
    width: '100%',
    maxHeight: 240,
    objectFit: 'cover',
    border: '1px solid #D4D4D0',
  },
  dietBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    border: '1px solid #66752A',
    background: '#F5F5F3',
    color: '#111111',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    padding: '9px 14px',
    background: '#66752A',
    color: '#FFFFFF',
    border: '1px solid #66752A',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    textDecoration: 'none',
  },
  outlineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '8px 12px',
    background: '#FFFFFF',
    color: '#111111',
    border: '1px solid #D4D4D0',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
    textDecoration: 'none',
  },
  iconOnlyBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    color: '#111111',
    cursor: 'pointer',
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  renameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  toggleLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    background: 'transparent',
    border: 'none',
    padding: 0,
    fontSize: 12.5,
    fontWeight: 600,
    color: '#66752A',
    cursor: 'pointer',
  },
  rowBetween: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  recipeList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  recipeListItem: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  recipeListItemActive: {
    borderColor: '#111111',
    background: '#FFFFFF',
  },
  listTitle: {
    fontSize: 13.5,
    fontWeight: 600,
    color: '#111111',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  listMeta: {
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 11.5,
    color: '#6E6E6B',
    marginTop: 2,
  },
  detailHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    flexWrap: 'wrap',
  },
  badgeRow: {
    display: 'flex',
    gap: 6,
    marginBottom: 6,
  },
  tagBadge: {
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 10.5,
    padding: '3px 7px',
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    color: '#111111',
  },
  h2: {
    margin: 0,
    fontSize: 22,
    fontWeight: 600,
    color: '#111111',
  },
  mutedText: {
    margin: '4px 0 0',
    fontSize: 13.5,
    color: '#6E6E6B',
    lineHeight: 1.5,
  },
  actionGroup: {
    display: 'flex',
    gap: 8,
  },
  macroBar: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 10,
  },
  macroBox: {
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    padding: '10px 12px',
  },
  macroLabel: {
    fontSize: 11.5,
    color: '#6E6E6B',
  },
  macroVal: {
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 18,
    fontWeight: 600,
    color: '#111111',
    marginTop: 2,
  },
  macroUnit: {
    fontSize: 12,
    fontWeight: 400,
    color: '#6E6E6B',
  },
  logBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    padding: '12px 14px',
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
  },
  servingsAdjust: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  miniBtn: {
    width: 26,
    height: 26,
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    color: '#111111',
    fontWeight: 600,
    cursor: 'pointer',
  },
  logControls: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  select: {
    padding: '9px 10px',
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    fontSize: 13,
    color: '#111111',
  },
  subSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    paddingTop: 6,
    borderTop: '1px solid #E8E8E5',
  },
  ingList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  ingRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    border: '1px solid #E8E8E5',
    fontSize: 13,
  },
  ingGrams: {
    color: '#6E6E6B',
    fontSize: 12,
  },
  ingRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  monoLabel: {
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 12,
    color: '#111111',
  },
  sourceTag: {
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 10,
    padding: '2px 6px',
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    color: '#66752A',
  },
  stepList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  stepRow: {
    display: 'flex',
    gap: 12,
    alignItems: 'flex-start',
    padding: '10px 12px',
    border: '1px solid #E8E8E5',
  },
  stepNum: {
    width: 24,
    height: 24,
    background: '#111111',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: 12,
    flexShrink: 0,
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: 600,
    color: '#111111',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  stepTime: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11.5,
    fontWeight: 400,
    color: '#6E6E6B',
  },
  stepText: {
    margin: '4px 0 0',
    fontSize: 13,
    color: '#111111',
    lineHeight: 1.5,
  },
  stepTip: {
    marginTop: 4,
    fontSize: 12,
    color: '#66752A',
  },
};
