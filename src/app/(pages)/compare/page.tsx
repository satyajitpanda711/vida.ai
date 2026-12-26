'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Leaf, Search, Trophy } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import type { AIAnalysis, NutrientProfile } from '@/lib/schemas';

interface CompareProduct {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  nutrients: {
    per100g: NutrientProfile;
    perServing: NutrientProfile;
  };
  aiAnalysis: AIAnalysis | null;
}

interface SearchHit {
  barcode: string;
  name: string;
  brand: string;
  caloriesPer100g: number | null;
}

export default function ComparePage() {
  const { user, apiFetch } = useAuth();
  const [productA, setProductA] = useState<CompareProduct | null>(null);
  const [productB, setProductB] = useState<CompareProduct | null>(null);
  const [loadingA, setLoadingA] = useState(false);
  const [loadingB, setLoadingB] = useState(false);

  async function selectProduct(slot: 'A' | 'B', barcode: string) {
    const setLoading = slot === 'A' ? setLoadingA : setLoadingB;
    const setProduct = slot === 'A' ? setProductA : setProductB;

    setLoading(true);
    const res = await apiFetch<{ product: CompareProduct }>(
      `/api/products/${encodeURIComponent(barcode)}`
    );
    setLoading(false);

    if (res.ok && res.data?.product) {
      let loaded = res.data.product;
      setProduct(loaded);

      if (user && !loaded.aiAnalysis) {
        const aiRes = await apiFetch<{ aiAnalysis: AIAnalysis }>(
          `/api/products/${encodeURIComponent(loaded.barcode)}/analyze`,
          { method: 'POST' }
        );
        if (aiRes.ok && aiRes.data?.aiAnalysis) {
          loaded = { ...loaded, aiAnalysis: aiRes.data.aiAnalysis };
          setProduct(loaded);
        }
      }
    }
  }

  function loadPreset(barcodeA: string, barcodeB: string) {
    void selectProduct('A', barcodeA);
    void selectProduct('B', barcodeB);
  }

  const rows: Array<{
    label: string;
    valA: number | null;
    valB: number | null;
    unit: string;
    better: 'lower' | 'higher' | 'neutral';
  }> =
    productA && productB
      ? [
          {
            label: 'AI Health Score',
            valA: productA.aiAnalysis?.healthScore ?? null,
            valB: productB.aiAnalysis?.healthScore ?? null,
            unit: '/ 100',
            better: 'higher',
          },
          {
            label: 'Calories (100g)',
            valA: productA.nutrients.per100g.calories,
            valB: productB.nutrients.per100g.calories,
            unit: 'kcal',
            better: 'lower',
          },
          {
            label: 'Protein (100g)',
            valA: productA.nutrients.per100g.protein,
            valB: productB.nutrients.per100g.protein,
            unit: 'g',
            better: 'higher',
          },
          {
            label: 'Sugar (100g)',
            valA: productA.nutrients.per100g.sugar,
            valB: productB.nutrients.per100g.sugar,
            unit: 'g',
            better: 'lower',
          },
          {
            label: 'Fiber (100g)',
            valA: productA.nutrients.per100g.fiber,
            valB: productB.nutrients.per100g.fiber,
            unit: 'g',
            better: 'higher',
          },
          {
            label: 'Fat (100g)',
            valA: productA.nutrients.per100g.fat,
            valB: productB.nutrients.per100g.fat,
            unit: 'g',
            better: 'lower',
          },
          {
            label: 'Saturated Fat (100g)',
            valA: productA.nutrients.per100g.saturatedFat,
            valB: productB.nutrients.per100g.saturatedFat,
            unit: 'g',
            better: 'lower',
          },
          {
            label: 'Sodium (100g)',
            valA: productA.nutrients.per100g.sodiumMg,
            valB: productB.nutrients.per100g.sodiumMg,
            unit: 'mg',
            better: 'lower',
          },
          {
            label: 'NOVA Processing',
            valA: productA.novaGroup,
            valB: productB.novaGroup,
            unit: '/ 4',
            better: 'lower',
          },
        ]
      : [];

  let winsA = 0;
  let winsB = 0;
  for (const r of rows) {
    if (r.valA === null || r.valB === null || r.valA === r.valB) continue;
    if (r.better === 'higher') {
      if (r.valA > r.valB) winsA++;
      else winsB++;
    } else if (r.better === 'lower') {
      if (r.valA < r.valB) winsA++;
      else winsB++;
    }
  }

  return (
    <AppShell
      title="Compare Products"
      subtitle="Compare any two packaged or Indian foods side-by-side."
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        style={styles.stack}
      >
        {/* Presets */}
        <div style={styles.presetsRow}>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Quick Compare:
          </span>
          <button
            type="button"
            onClick={() => loadPreset('3017620422003', '7394376616228')}
            style={styles.presetChip}
          >
            Nutella vs Oat Milk
          </button>
          <button
            type="button"
            onClick={() => loadPreset('5449000000996', '7394376616228')}
            style={styles.presetChip}
          >
            Coca-Cola vs Oat Milk
          </button>
          <button
            type="button"
            onClick={() => loadPreset('IFCT-A001', 'IFCT-A015')}
            style={styles.presetChip}
          >
            IFCT Amaranth vs Millet
          </button>
        </div>

        {/* 2 Picker Columns */}
        <div style={styles.pickersGrid}>
          <ProductPickerCard
            title="Product A"
            product={productA}
            loading={loadingA}
            onSelect={(b) => void selectProduct('A', b)}
            apiFetch={apiFetch}
          />
          <ProductPickerCard
            title="Product B"
            product={productB}
            loading={loadingB}
            onSelect={(b) => void selectProduct('B', b)}
            apiFetch={apiFetch}
          />
        </div>

        {/* Side-by-Side Comparison Table */}
        {productA && productB && (
          <section className="vida-card" style={styles.tableCard}>
            <div style={styles.winnerBar}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Trophy size={17} color="#2E6A38" />
                <strong>
                  {winsA === winsB
                    ? 'Nutritionally Tied'
                    : winsA > winsB
                      ? `${productA.name} wins (${winsA} vs ${winsB} metrics)`
                      : `${productB.name} wins (${winsB} vs ${winsA} metrics)`}
                </strong>
              </div>
              <ArrowLeftRight size={16} color="#52525B" />
            </div>

            <div style={styles.table}>
              <div style={styles.tableHead}>
                <div>Metric</div>
                <div>{productA.name}</div>
                <div>{productB.name}</div>
              </div>

              {rows.map((row) => {
                const aWins =
                  row.valA !== null &&
                  row.valB !== null &&
                  row.valA !== row.valB &&
                  ((row.better === 'higher' && row.valA > row.valB) ||
                    (row.better === 'lower' && row.valA < row.valB));
                const bWins =
                  row.valA !== null &&
                  row.valB !== null &&
                  row.valA !== row.valB &&
                  ((row.better === 'higher' && row.valB > row.valA) ||
                    (row.better === 'lower' && row.valB < row.valA));

                return (
                  <div key={row.label} style={styles.tableRow}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{row.label}</div>
                    <div style={aWins ? styles.winCell : styles.cell}>
                      {row.valA !== null ? `${row.valA} ${row.unit}` : '—'}
                    </div>
                    <div style={bWins ? styles.winCell : styles.cell}>
                      {row.valB !== null ? `${row.valB} ${row.unit}` : '—'}
                    </div>
                  </div>
                );
              })}

              <div style={styles.tableRow}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Nutri-Score</div>
                <div style={styles.cell}>
                  {productA.nutriScore ? productA.nutriScore.toUpperCase() : '—'}
                </div>
                <div style={styles.cell}>
                  {productB.nutriScore ? productB.nutriScore.toUpperCase() : '—'}
                </div>
              </div>
            </div>
          </section>
        )}
      </motion.div>
    </AppShell>
  );
}

function ProductPickerCard({
  title,
  product,
  loading,
  onSelect,
  apiFetch,
}: {
  title: string;
  product: CompareProduct | null;
  loading: boolean;
  onSelect: (barcode: string) => void;
  apiFetch: <T = unknown>(
    url: string,
    init?: RequestInit
  ) => Promise<{ ok: boolean; status: number; data?: T; error?: string }>;
}) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || /^\d{4,14}$/.test(q)) {
      return;
    }
    const timer = setTimeout(async () => {
      const res = await apiFetch<{ results: SearchHit[] }>(
        `/api/products/search?q=${encodeURIComponent(q)}`
      );
      if (res.ok && res.data) {
        setHits(res.data.results.slice(0, 5));
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, apiFetch]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    if (/^\d{4,14}$/.test(cleaned) || cleaned.toUpperCase().startsWith('IFCT-')) {
      onSelect(cleaned);
      setHits([]);
    }
  }

  return (
    <section className="vida-card" style={styles.pickerCard}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#2E6A38', marginBottom: 8 }}>
        {title}
      </div>
      <form onSubmit={handleSubmit} style={styles.searchRow}>
        <Search size={15} color="#9CA3AF" />
        <input
          value={query}
          onChange={(e) => {
          const val = e.target.value;
          setQuery(val);
          const q = val.trim();
          if (q.length < 2 || /^\d{4,14}$/.test(q)) {
            setHits([]);
          }
        }}
          placeholder="Search food name or enter barcode..."
          style={styles.input}
        />
      </form>

      {hits.length > 0 && (
        <div style={styles.hitsList}>
          {hits.map((h) => (
            <button
              key={h.barcode}
              type="button"
              onClick={() => {
                onSelect(h.barcode);
                setHits([]);
                setQuery(h.name);
              }}
              style={styles.hitBtn}
            >
              <span style={{ fontWeight: 600 }}>{h.name}</span>
              <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {h.brand}
              </span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 12 }}>
          Loading product...
        </p>
      ) : product ? (
        <div style={styles.selectedBox}>
          <div style={styles.imgBox}>
            {product.imageUrl ? (
              <img src={product.imageUrl} alt={product.name} style={styles.img} />
            ) : (
              <Leaf size={22} color="#58A52A" />
            )}
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14.5 }}>{product.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {product.brand}
            </div>
          </div>
        </div>
      ) : (
        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '12px 0 0' }}>
          Search or pick a preset above.
        </p>
      )}
    </section>
  );
}

const styles: Record<string, React.CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column', gap: 16 },
  presetsRow: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  presetChip: {
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '6px 14px',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  pickersGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
    gap: 16,
  },
  pickerCard: { padding: 18 },
  searchRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '9px 12px',
  },
  input: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    width: '100%',
    fontSize: 13.5,
  },
  hitsList: {
    marginTop: 8,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    background: '#FAF8F3',
    borderRadius: 0,
    padding: 6,
  },
  hitBtn: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    border: 'none',
    background: '#FFFFFF',
    borderRadius: 0,
    padding: '7px 10px',
    fontSize: 12.5,
    cursor: 'pointer',
    textAlign: 'left',
  },
  selectedBox: {
    marginTop: 12,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 0,
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
  },
  imgBox: {
    width: 48,
    height: 48,
    borderRadius: 0,
    background: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  img: { width: '100%', height: '100%', objectFit: 'contain' },
  tableCard: { padding: 20 },
  winnerBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: '#EEF6E8',
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: '12px 16px',
    marginBottom: 14,
    fontSize: 14,
    color: '#1E462B',
  },
  table: { display: 'flex', flexDirection: 'column', gap: 6 },
  tableHead: {
    display: 'grid',
    gridTemplateColumns: '1.2fr 1fr 1fr',
    gap: 10,
    padding: '8px 12px',
    fontSize: 12.5,
    fontWeight: 700,
    color: 'var(--text-secondary)',
  },
  tableRow: {
    display: 'grid',
    gridTemplateColumns: '1.2fr 1fr 1fr',
    gap: 10,
    padding: '10px 12px',
    borderRadius: 0,
    background: '#FAF8F3',
    alignItems: 'center',
  },
  cell: { fontSize: 13.5, fontWeight: 500 },
  winCell: {
    fontSize: 13.5,
    fontWeight: 700,
    color: '#166534',
    background: 'var(--accent-green-soft)',
    padding: '4px 10px',
    borderRadius: 0,
    justifySelf: 'start',
  },
};
