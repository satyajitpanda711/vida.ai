'use client';

import { useEffect, useState } from 'react';

interface ApiResult {
  endpoint: string;
  method: string;
  status: number;
  durationMs: number;
  body: unknown;
}

const SAMPLE_BARCODES = [
  { label: 'Nutella', code: '3017620422003' },
  { label: 'Coca-Cola', code: '5449000000996' },
  { label: 'Oat Milk', code: '7394376616228' },
];

export default function ApiTestingWorkbench() {
  const [result, setResult] = useState<ApiResult | null>(null);
  const [loading, setLoading] = useState(false);

  // Auth state
  const [name, setName] = useState('Test User');
  const [email, setEmail] = useState('test@vida.ai');
  const [password, setPassword] = useState('Password123!');
  const [dailyCalorieGoal, setDailyCalorieGoal] = useState(2100);

  // Product state
  const [barcode, setBarcode] = useState('3017620422003');
  const [forceFlag, setForceFlag] = useState(false);

  // Food log state
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('snack');
  const [servings, setServings] = useState(1);
  const [basis, setBasis] = useState<'perServing' | 'per100g'>('perServing');
  const [gramsConsumed, setGramsConsumed] = useState(30);
  const [logDate, setLogDate] = useState('');
  const [deleteLogId, setDeleteLogId] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setLogDate(new Date().toISOString().slice(0, 10));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Report state
  const [reportDays, setReportDays] = useState(7);
  const [includeInsights, setIncludeInsights] = useState(true);

  async function callApi(
    method: string,
    endpoint: string,
    payload?: unknown
  ) {
    setLoading(true);
    const start = performance.now();
    try {
      const res = await fetch(endpoint, {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
        credentials: 'include',
      });
      const durationMs = Math.round(performance.now() - start);
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        body = await res.text();
      }
      setResult({
        endpoint,
        method,
        status: res.status,
        durationMs,
        body,
      });
    } catch (err) {
      setResult({
        endpoint,
        method,
        status: 0,
        durationMs: Math.round(performance.now() - start),
        body: { error: err instanceof Error ? err.message : 'Network error' },
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Vida.ai — API Testing Workbench</h1>
          <p style={styles.subtitle}>
            Interactive backend console for Auth (HTTP-only JWT), Open Food Facts, Groq AI, Food Logs, and Reports.
          </p>
        </div>
        <button
          style={styles.btnSecondary}
          disabled={loading}
          onClick={() => callApi('GET', '/api/health')}
        >
          GET /api/health
        </button>
      </header>

      <div style={styles.grid}>
        {/* Left column: Controls */}
        <div style={styles.column}>
          {/* 1. Auth */}
          <section style={styles.card}>
            <h2 style={styles.cardTitle}>1. Authentication (JWT Cookies)</h2>
            <div style={styles.row}>
              <input
                style={styles.input}
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                style={styles.input}
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div style={styles.row}>
              <input
                style={styles.input}
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <input
                style={styles.input}
                type="number"
                placeholder="Calorie Goal"
                value={dailyCalorieGoal}
                onChange={(e) => setDailyCalorieGoal(Number(e.target.value))}
              />
            </div>
            <div style={styles.btnGroup}>
              <button
                style={styles.btnPrimary}
                disabled={loading}
                onClick={() =>
                  callApi('POST', '/api/auth/register', {
                    name,
                    email,
                    password,
                    dailyCalorieGoal,
                  })
                }
              >
                Register
              </button>
              <button
                style={styles.btnPrimary}
                disabled={loading}
                onClick={() => callApi('POST', '/api/auth/login', { email, password })}
              >
                Login
              </button>
              <button
                style={styles.btnSecondary}
                disabled={loading}
                onClick={() => callApi('GET', '/api/auth/me')}
              >
                GET /me
              </button>
              <button
                style={styles.btnSecondary}
                disabled={loading}
                onClick={() =>
                  callApi('PATCH', '/api/auth/me', { dailyCalorieGoal })
                }
              >
                PATCH Goal
              </button>
              <button
                style={styles.btnSecondary}
                disabled={loading}
                onClick={() => callApi('POST', '/api/auth/refresh')}
              >
                Refresh Token
              </button>
              <button
                style={styles.btnDanger}
                disabled={loading}
                onClick={() => callApi('POST', '/api/auth/logout')}
              >
                Logout
              </button>
            </div>
          </section>

          {/* 2. Product, AI Analysis & Alternatives */}
          <section style={styles.card}>
            <h2 style={styles.cardTitle}>2. Product Lookup, Groq AI & Alternatives</h2>
            <div style={styles.row}>
              <input
                style={styles.input}
                placeholder="Barcode (e.g. 3017620422003)"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
              />
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={forceFlag}
                  onChange={(e) => setForceFlag(e.target.checked)}
                />
                Force refresh / re-run
              </label>
            </div>
            <div style={styles.sampleRow}>
              <span style={styles.muted}>Samples:</span>
              {SAMPLE_BARCODES.map((s) => (
                <button
                  key={s.code}
                  style={styles.chip}
                  onClick={() => setBarcode(s.code)}
                >
                  {s.label} ({s.code})
                </button>
              ))}
            </div>
            <div style={styles.btnGroup}>
              <button
                style={styles.btnPrimary}
                disabled={loading}
                onClick={() =>
                  callApi(
                    'GET',
                    `/api/products/${encodeURIComponent(barcode)}${forceFlag ? '?refresh=true' : ''}`
                  )
                }
              >
                Fetch Product
              </button>
              <button
                style={styles.btnPrimary}
                disabled={loading}
                onClick={() =>
                  callApi(
                    'POST',
                    `/api/products/${encodeURIComponent(barcode)}/analyze${forceFlag ? '?force=true' : ''}`
                  )
                }
              >
                Groq AI Analyze
              </button>
              <button
                style={styles.btnSecondary}
                disabled={loading}
                onClick={() =>
                  callApi(
                    'GET',
                    `/api/products/${encodeURIComponent(barcode)}/alternatives${forceFlag ? '?force=true' : ''}`
                  )
                }
              >
                Find Alternatives
              </button>
            </div>
          </section>

          {/* 3. Food Logs */}
          <section style={styles.card}>
            <h2 style={styles.cardTitle}>3. Food Logs (Nutrient Snapshot)</h2>
            <div style={styles.row}>
              <select
                style={styles.input}
                value={mealType}
                onChange={(e) =>
                  setMealType(e.target.value as 'breakfast' | 'lunch' | 'dinner' | 'snack')
                }
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
              <select
                style={styles.input}
                value={basis}
                onChange={(e) => setBasis(e.target.value as 'perServing' | 'per100g')}
              >
                <option value="perServing">Per Serving</option>
                <option value="per100g">Per 100g</option>
              </select>
              <input
                style={styles.input}
                type="number"
                step="0.5"
                placeholder="Servings"
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
              />
              {basis === 'per100g' && (
                <input
                  style={styles.input}
                  type="number"
                  placeholder="Grams"
                  value={gramsConsumed}
                  onChange={(e) => setGramsConsumed(Number(e.target.value))}
                />
              )}
            </div>
            <div style={styles.btnGroup}>
              <button
                style={styles.btnPrimary}
                disabled={loading}
                onClick={() =>
                  callApi('POST', '/api/logs', {
                    barcode,
                    mealType,
                    servings,
                    basis,
                    ...(basis === 'per100g' ? { gramsConsumed } : {}),
                  })
                }
              >
                Log Scanned Product
              </button>
              <input
                style={{ ...styles.input, maxWidth: 150 }}
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
              />
              <button
                style={styles.btnSecondary}
                disabled={loading}
                onClick={() => callApi('GET', `/api/logs?date=${logDate}`)}
              >
                GET Logs (Date)
              </button>
            </div>
            <div style={{ ...styles.row, marginTop: 10 }}>
              <input
                style={styles.input}
                placeholder="Log ID to delete"
                value={deleteLogId}
                onChange={(e) => setDeleteLogId(e.target.value)}
              />
              <button
                style={styles.btnDanger}
                disabled={loading || !deleteLogId.trim()}
                onClick={() =>
                  callApi('DELETE', `/api/logs/${encodeURIComponent(deleteLogId.trim())}`)
                }
              >
                Delete Log
              </button>
            </div>
          </section>

          {/* 4. Reports */}
          <section style={styles.card}>
            <h2 style={styles.cardTitle}>4. Reports & Personal Insights</h2>
            <div style={styles.row}>
              <input
                style={{ ...styles.input, maxWidth: 110 }}
                type="number"
                min={1}
                max={90}
                value={reportDays}
                onChange={(e) => setReportDays(Number(e.target.value))}
              />
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={includeInsights}
                  onChange={(e) => setIncludeInsights(e.target.checked)}
                />
                Include Groq AI Insights
              </label>
            </div>
            <div style={styles.btnGroup}>
              <button
                style={styles.btnPrimary}
                disabled={loading}
                onClick={() =>
                  callApi('GET', `/api/reports/product/${encodeURIComponent(barcode)}`)
                }
              >
                Product Report
              </button>
              <button
                style={styles.btnPrimary}
                disabled={loading}
                onClick={() =>
                  callApi(
                    'GET',
                    `/api/reports/calories?days=${reportDays}&includeInsights=${includeInsights}`
                  )
                }
              >
                Calorie Report
              </button>
            </div>
          </section>
        </div>

        {/* Right column: Response Inspector */}
        <section style={{ ...styles.card, ...styles.inspector }}>
          <div style={styles.inspectorHeader}>
            <h2 style={styles.cardTitle}>Response Inspector</h2>
            {result && (
              <div style={styles.metaRow}>
                <span
                  style={{
                    ...styles.badge,
                    background:
                      result.status >= 200 && result.status < 300
                        ? '#065f46'
                        : '#7f1d1d',
                  }}
                >
                  {result.method} {result.status}
                </span>
                <span style={styles.muted}>{result.durationMs} ms</span>
              </div>
            )}
          </div>
          {result ? (
            <>
              <div style={styles.endpointLine}>{result.endpoint}</div>
              <pre style={styles.pre}>{JSON.stringify(result.body, null, 2)}</pre>
            </>
          ) : (
            <p style={styles.muted}>
              {loading
                ? 'Executing request...'
                : 'Click any endpoint button on the left to inspect the JSON response.'}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: 1320,
    margin: '0 auto',
    padding: '24px 20px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
    borderBottom: '1px solid var(--panel-border)',
    paddingBottom: 16,
  },
  title: {
    margin: 0,
    fontSize: 22,
    fontWeight: 700,
  },
  subtitle: {
    margin: '4px 0 0',
    color: 'var(--muted)',
    fontSize: 13,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
    gap: 18,
    alignItems: 'start',
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  card: {
    background: 'var(--panel)',
    border: '1px solid var(--panel-border)',
    borderRadius: 0,
    padding: 16,
  },
  cardTitle: {
    margin: '0 0 12px',
    fontSize: 15,
    fontWeight: 600,
  },
  row: {
    display: 'flex',
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  sampleRow: {
    display: 'flex',
    gap: 6,
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 10,
    fontSize: 12,
  },
  input: {
    flex: 1,
    minWidth: 120,
    padding: '8px 10px',
    borderRadius: 0,
    border: '1px solid var(--panel-border)',
    background: 'var(--input-bg)',
    color: 'var(--text)',
    fontSize: 13,
  },
  btnGroup: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  btnPrimary: {
    padding: '8px 12px',
    borderRadius: 0,
    border: 'none',
    background: 'var(--accent)',
    color: '#032217',
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  btnSecondary: {
    padding: '8px 12px',
    borderRadius: 0,
    border: '1px solid var(--panel-border)',
    background: '#1b2434',
    color: 'var(--text)',
    fontWeight: 500,
    fontSize: 13,
    cursor: 'pointer',
  },
  btnDanger: {
    padding: '8px 12px',
    borderRadius: 0,
    border: 'none',
    background: 'var(--danger)',
    color: '#fff',
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  chip: {
    padding: '4px 8px',
    borderRadius: 0,
    border: '1px solid var(--panel-border)',
    background: 'var(--input-bg)',
    color: 'var(--text)',
    fontSize: 11,
    cursor: 'pointer',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    color: 'var(--muted)',
  },
  muted: {
    color: 'var(--muted)',
    fontSize: 13,
  },
  inspector: {
    position: 'sticky',
    top: 20,
    minHeight: 500,
    display: 'flex',
    flexDirection: 'column',
  },
  inspectorHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metaRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    padding: '3px 8px',
    borderRadius: 0,
    fontSize: 12,
    fontWeight: 600,
    color: '#fff',
  },
  endpointLine: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: 'var(--accent)',
    marginBottom: 8,
    wordBreak: 'break-all',
  },
  pre: {
    margin: 0,
    padding: 12,
    borderRadius: 0,
    background: 'var(--input-bg)',
    border: '1px solid var(--panel-border)',
    fontSize: 12,
    lineHeight: 1.45,
    overflow: 'auto',
    maxHeight: '70vh',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
};
