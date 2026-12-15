'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, Flame, Leaf, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export default function RegisterPage() {
  const router = useRouter();
  const { apiFetch, refreshUser } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dailyCalorieGoal, setDailyCalorieGoal] = useState(2000);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name,
        email,
        password,
        dailyCalorieGoal,
      }),
    });

    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not create account');
      return;
    }

    await refreshUser();
    router.push('/');
  }

  return (
    <div style={styles.page}>
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        style={styles.card}
      >
        <Link href="/" style={styles.brand}>
          <div style={styles.logoBox}>
            <Leaf size={20} color="#58A52A" fill="#58A52A" />
          </div>
          <span style={styles.brandName}>Vida AI</span>
        </Link>

        <h1 style={styles.title}>Create your account</h1>
        <p style={styles.subtitle}>
          Start understanding packaged food and hitting your nutrition goals.
        </p>

        {error && <div style={styles.errorBox}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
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
                placeholder="Jose Maria"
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

          <label style={styles.label}>
            Daily calorie goal (kcal)
            <div style={styles.inputWrap}>
              <Flame size={16} color="#F5B942" />
              <input
                type="number"
                min={800}
                max={10000}
                value={dailyCalorieGoal}
                onChange={(e) => setDailyCalorieGoal(Number(e.target.value))}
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
            <span>{submitting ? 'Creating account...' : 'Get Started'}</span>
            <ArrowRight size={16} />
          </motion.button>
        </form>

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
    background: 'radial-gradient(circle at top left, #FFF5DC 0%, #F8F6F0 55%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 26,
    padding: 32,
    boxShadow: '0 24px 60px -20px rgba(24, 24, 27, 0.1)',
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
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
  title: {
    margin: 0,
    fontSize: 24,
    fontWeight: 700,
    letterSpacing: '-0.025em',
  },
  subtitle: {
    margin: '6px 0 20px',
    fontSize: 13.5,
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
  },
  errorBox: {
    background: 'var(--accent-red-soft)',
    color: 'var(--accent-red)',
    padding: '10px 14px',
    borderRadius: 12,
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 16,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    fontSize: 13,
    fontWeight: 600,
    color: '#27272A',
  },
  inputWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: '#FAF8F3',
    border: '1px solid var(--border-warm)',
    borderRadius: 14,
    padding: '11px 14px',
  },
  input: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    width: '100%',
    fontSize: 14,
    color: '#18181B',
  },
  submitBtn: {
    marginTop: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    background: '#18181B',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 14,
    padding: '13px 18px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  footerText: {
    margin: '18px 0 0',
    textAlign: 'center',
    fontSize: 13,
    color: 'var(--text-secondary)',
  },
  link: {
    color: '#18181B',
    fontWeight: 600,
    textDecoration: 'underline',
  },
};
