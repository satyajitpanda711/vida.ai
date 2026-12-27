'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Bookmark, Bot, CalendarDays, Check, Flame, Send, Sparkles, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import type { AssistantReply } from '@/lib/schemas';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  recommendations?: AssistantReply['recommendations'];
  sources?: Array<{
    title: string;
    source: string;
    score: number;
  }>;
}

const QUICK_PROMPTS = [
  'I have calories left today. What can I eat for dinner?',
  'Suggest a high-protein Indian meal within my remaining budget',
  'What is a quick low-calorie snack I can have right now?',
];

export default function AssistantPage() {
  const { user, loading, apiFetch } = useAuth();
  const { showToast } = useToast();
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [remaining, setRemaining] = useState<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    void apiFetch<{ messages: ChatTurn[] }>('/api/assistant/chat').then((res) => {
      if (res.ok && res.data?.messages) {
        setTurns(res.data.messages);
      }
    });
  }, [user, apiFetch]);

  async function clearHistory() {
    const res = await apiFetch('/api/assistant/chat', { method: 'DELETE' });
    if (res.ok) {
      setTurns([]);
      showToast('Chat history cleared.', 'info');
    }
  }

  async function sendQuestion(promptText: string) {
    const clean = promptText.trim();
    if (clean.length < 2 || sending) return;

    setQuestion('');
    setTurns((prev) => [...prev, { role: 'user', text: clean }]);
    setSending(true);

    const res = await apiFetch<{
      remainingBudget: { calories: number; protein: number; carbs: number; fat: number };
      reply: AssistantReply;
      sources?: Array<{ title: string; source: string; score: number }>;
    }>('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ question: clean }),
    });

    setSending(false);
    if (!res.ok || !res.data) {
      setTurns((prev) => [
        ...prev,
        { role: 'assistant', text: res.error || 'Could not reach companion.' },
      ]);
      return;
    }

    setRemaining(res.data.remainingBudget);
    setTurns((prev) => [
      ...prev,
      {
        role: 'assistant',
        text: res.data!.reply.answer,
        recommendations: res.data!.reply.recommendations,
        sources: res.data!.sources,
      },
    ]);
  }

  async function handleAddToPlan(rec: AssistantReply['recommendations'][number]) {
    const res = await apiFetch('/api/planner/add-meal', {
      method: 'POST',
      body: JSON.stringify({
        mealType: rec.mealType,
        meal: {
          name: rec.name,
          portion: rec.portion,
          calories: rec.calories,
          protein: rec.protein,
          carbs: rec.carbs,
          fat: rec.fat,
        },
      }),
    });
    if (res.ok) {
      showToast(`Added "${rec.name}" to your ${rec.mealType} Meal Plan!`, 'success');
    } else {
      showToast(res.error || 'Could not add meal to plan.', 'error');
    }
  }

  async function handleLogRec(rec: AssistantReply['recommendations'][number]) {
    const res = await apiFetch('/api/logs', {
      method: 'POST',
      body: JSON.stringify({
        productName: `${rec.name} (${rec.portion})`,
        brand: 'AI Companion',
        mealType: rec.mealType,
        servings: 1,
        dataSource: 'ai_estimated',
        confidence: 'medium',
        nutrients: {
          calories: rec.calories,
          protein: rec.protein,
          carbs: rec.carbs,
          fat: rec.fat,
        },
      }),
    });
    if (res.ok) {
      showToast(`Logged "${rec.name}" in today's ${rec.mealType}!`, 'success');
    } else {
      showToast(res.error || 'Could not log meal.', 'error');
    }
  }

  async function handleSaveStaple(rec: AssistantReply['recommendations'][number]) {
    const res = await apiFetch('/api/staples', {
      method: 'POST',
      body: JSON.stringify({
        name: rec.name,
        portionLabel: rec.portion,
        defaultMealType: rec.mealType,
        source: 'ai_estimated',
        nutrients: {
          calories: rec.calories,
          protein: rec.protein,
          carbs: rec.carbs,
          sugar: null,
          fat: rec.fat,
          saturatedFat: null,
          fiber: null,
          sodiumMg: null,
        },
      }),
    });
    if (res.ok) {
      showToast(`Saved "${rec.name}" to My Staples!`, 'success');
    } else {
      showToast(res.error || 'Could not save staple.', 'error');
    }
  }

  return (
    <AppShell
      title="AI Companion"
      subtitle="Personalized meal guidance grounded in your live food logs & Nutrition Memory."
    >
      {loading ? (
        <div className="vida-card" style={{ padding: 32 }}>Loading companion...</div>
      ) : !user ? (
        <div className="vida-card" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Sign in to chat with your AI Companion</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
            Your companion reads your today&apos;s food logs, remaining macros, and saved staples to recommend meals.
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
          {/* Live Budget Strip */}
          {remaining && (
            <div style={styles.budgetStrip}>
              <span style={styles.budgetPill}>
                <Flame size={14} color="#EA580C" />
                <strong>{remaining.calories} kcal</strong> remaining
              </span>
              <span style={styles.budgetPill}>
                <strong>{remaining.protein}g</strong> protein left
              </span>
              <span style={styles.budgetPill}>
                <strong>{remaining.carbs}g</strong> carbs left
              </span>
              <span style={styles.budgetPill}>
                <strong>{remaining.fat}g</strong> fat left
              </span>
              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={() => void clearHistory()}
                  style={{
                    ...styles.budgetPill,
                    cursor: 'pointer',
                    background: '#FFFFFF',
                    color: '#6E6E6B',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Trash2 size={13} />
                  <span>Clear Chat</span>
                </button>
              )}
            </div>
          )}

          {/* Chat Container */}
          <section className="vida-card" style={styles.chatCard}>
            {turns.length === 0 ? (
              <div style={styles.emptyState}>
                <div style={styles.botBadge}>
                  <Bot size={26} color="#1E462B" />
                </div>
                <h2 style={{ margin: '8px 0 4px', fontSize: 18 }}>
                  Ask anything about today&apos;s nutrition
                </h2>
                <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  I check your live food logs, remaining calorie/protein budget, saved staples, and Indian IFCT foods before answering.
                </p>
                <div style={styles.quickGrid}>
                  {QUICK_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void sendQuestion(p)}
                      style={styles.quickChip}
                    >
                      <Sparkles size={13} color="#2E6A38" />
                      <span>{p}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div style={styles.messagesCol}>
                {turns.map((turn, idx) => (
                  <div
                    key={idx}
                    style={{
                      ...styles.bubble,
                      alignSelf: turn.role === 'user' ? 'flex-end' : 'flex-start',
                      background: turn.role === 'user' ? '#1E462B' : '#FAF8F3',
                      color: turn.role === 'user' ? '#FFFFFF' : '#18181B',
                      border:
                        turn.role === 'user' ? 'none' : '1px solid var(--border-warm)',
                    }}
                  >
                    <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55 }}>{turn.text}</p>

                    {turn.sources && turn.sources.length > 0 && (
                      <div style={styles.sourcesRow}>
                        <span style={styles.sourcesLabel}>Sources:</span>
                        {turn.sources.map((src, sIdx) => (
                          <span key={sIdx} style={styles.sourceBadge} title={src.source}>
                            {src.title}
                          </span>
                        ))}
                      </div>
                    )}

                    {turn.recommendations && turn.recommendations.length > 0 && (
                      <div style={styles.recsGrid}>
                        {turn.recommendations.map((rec, rIdx) => (
                          <div key={rIdx} style={styles.recCard}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                                {rec.name} ·{' '}
                                <span style={{ color: '#52525B', fontWeight: 500 }}>
                                  {rec.portion}
                                </span>
                              </div>
                              <div style={{ fontSize: 11.5, color: '#2E6A38', fontWeight: 600 }}>
                                {Math.round(rec.calories)} kcal · {Math.round(rec.protein)}g P ·{' '}
                                {Math.round(rec.carbs)}g C · {Math.round(rec.fat)}g F
                              </div>
                              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#52525B' }}>
                                {rec.whyItFits}
                              </p>
                            </div>
                            <div style={styles.recActions}>
                              <button
                                type="button"
                                onClick={() => void handleAddToPlan(rec)}
                                style={styles.planBtn}
                              >
                                <CalendarDays size={12} />
                                <span>Add to Meal Plan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleLogRec(rec)}
                                style={styles.logBtn}
                              >
                                <Check size={12} />
                                <span>I Ate This</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSaveStaple(rec)}
                                style={styles.stapleBtn}
                              >
                                <Bookmark size={12} />
                                <span>Save as Staple</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {sending && (
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Checking your food logs & calculating recommendations...
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion(question);
              }}
              style={styles.inputBar}
            >
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask e.g. 'I have 500 kcal left today, what should I eat for dinner?'"
                style={styles.input}
              />
              <button type="submit" disabled={sending} style={styles.sendBtn}>
                <Send size={15} />
                <span>Ask</span>
              </button>
            </form>
          </section>
        </motion.div>
      )}
    </AppShell>
  );
}

const styles: Record<string, React.CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column', gap: 16 },
  budgetStrip: { display: 'flex', flexWrap: 'wrap', gap: 10 },
  budgetPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '7px 14px',
    fontSize: 12.5,
  },
  toastBox: {
    background: 'var(--accent-green-soft)',
    color: '#166534',
    padding: '10px 16px',
    borderRadius: 0,
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 13,
  },
  chatCard: {
    padding: 20,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    minHeight: 460,
    justifyContent: 'space-between',
  },
  emptyState: {
    textAlign: 'center',
    padding: '28px 16px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  botBadge: {
    width: 52,
    height: 52,
    borderRadius: 0,
    background: '#EEF6E8',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    maxWidth: 640,
  },
  quickChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '8px 14px',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
    color: '#18181B',
  },
  messagesCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    maxHeight: '55vh',
    overflowY: 'auto',
    paddingRight: 4,
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: 0,
    padding: '12px 16px',
  },
  recsGrid: {
    marginTop: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  recCard: {
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '12px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  recActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  planBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: '#EEF6E8',
    color: '#1E462B',
    border: '1px solid #CFE3C6',
    borderRadius: 0,
    padding: '5px 11px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  logBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: '#42793E',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '5px 11px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  stapleBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: '#FAF8F3',
    color: '#18181B',
    border: '1px solid var(--border-warm)',
    borderRadius: 0,
    padding: '5px 11px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  sourcesRow: {
    marginTop: 8,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  sourcesLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-secondary)',
  },
  sourceBadge: {
    fontSize: 10.5,
    fontWeight: 600,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    color: '#2E6A38',
    borderRadius: 0,
    padding: '2px 8px',
  },
  inputBar: {
    display: 'flex',
    gap: 10,
    paddingTop: 10,
    borderTop: '1px solid var(--border-warm)',
  },
  input: {
    flex: 1,
    padding: '11px 14px',
    borderRadius: 0,
    border: '1px solid var(--border-warm)',
    background: '#FAF8F3',
    fontSize: 13.5,
    outline: 'none',
  },
  sendBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#1E462B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '0 18px',
    fontSize: 13.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  primaryBtn: {
    display: 'inline-flex',
    background: '#1E462B',
    color: '#FFFFFF',
    padding: '11px 20px',
    borderRadius: 0,
    fontSize: 14,
    fontWeight: 600,
  },
};
