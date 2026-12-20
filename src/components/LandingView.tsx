'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Flame,
  Leaf,
  Lock,
  ScanBarcode,
  Search,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';

const SAMPLES = [
  {
    name: 'Nutella Hazelnut Spread',
    sub: 'Packaged · Barcode 3017620422003',
    badge: 'Sample Scan',
    href: '/product/3017620422003',
    emoji: '🍫',
  },
  {
    name: 'Oatly Oat Milk',
    sub: 'Packaged · Barcode 7394376616228',
    badge: 'Sample Scan',
    href: '/product/7394376616228',
    emoji: '🥛',
  },
  {
    name: 'Amaranth Seed (Ramdana)',
    sub: 'IFCT 2017 · Indian Whole Food',
    badge: 'Indian Food DB',
    href: '/product/IFCT-A001',
    emoji: '🌾',
  },
];

export function LandingView() {
  return (
    <div style={styles.page}>
      {/* Sticky Glass Navbar */}
      <header style={styles.navWrap}>
        <div style={styles.navInner}>
          <Link href="/" style={styles.brand}>
            <div style={styles.logoBox}>
              <Leaf size={18} color="#8CE05A" fill="#8CE05A" />
            </div>
            <span style={styles.brandName}>Vida AI</span>
          </Link>

          <nav className="vida-desktop-only" style={styles.navLinks}>
            <a href="#features" style={styles.navLink}>Features</a>
            <a href="#how-it-works" style={styles.navLink}>How It Works</a>
            <a href="#samples" style={styles.navLink}>Sample Scans</a>
          </nav>

          <div style={styles.navActions}>
            <Link href="/login" style={styles.signInBtn}>
              Sign In
            </Link>
            <Link href="/register" style={styles.ctaNavBtn}>
              <span>Get Started</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section style={styles.heroSection}>
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          style={styles.heroLeft}
        >
          <div style={styles.heroBadge}>
            <Sparkles size={13} color="#1E462B" />
            <span>AI-Powered Food Intelligence</span>
          </div>

          <h1 style={styles.heroTitle}>
            Know what you eat.{' '}
            <span style={styles.heroHighlight}>Understand what it does.</span>
          </h1>

          <p style={styles.heroSub}>
            Scan any packaged food barcode or search 542+ Indian & global foods. Get
            instant AI ingredient breakdowns, discover healthier swaps, and track your
            daily calories & protein effortlessly.
          </p>

          <div style={styles.heroCtas}>
            <Link href="/register">
              <motion.span
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                style={styles.primaryCta}
              >
                <span>Get Started Free</span>
                <ArrowRight size={16} />
              </motion.span>
            </Link>
            <Link href="/scan">
              <motion.span
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                style={styles.secondaryCta}
              >
                <ScanBarcode size={16} />
                <span>Try 1-Time Scan</span>
              </motion.span>
            </Link>
          </div>

          <div style={styles.trustRow}>
            <span style={styles.trustItem}>
              <CheckCircle2 size={14} color="#42793E" /> Open Food Facts + IFCT 2017
            </span>
            <span style={styles.trustItem}>
              <ShieldCheck size={14} color="#42793E" /> Private & Secure
            </span>
          </div>
        </motion.div>

        {/* Interactive Preview Card */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.12, type: 'spring', stiffness: 260, damping: 24 }}
          style={styles.previewCard}
        >
          <div style={styles.previewTop}>
            <div>
              <div style={{ fontSize: 11.5, color: '#52525B', fontWeight: 600 }}>
                LIVE AI ANALYSIS PREVIEW
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
                Packaged Spread vs. Swap
              </div>
            </div>
            <div style={styles.scoreBadge}>62 → 88</div>
          </div>

          <div style={styles.previewRows}>
            <div style={styles.previewRow}>
              <Flame size={15} color="#EA580C" />
              <span>539 kcal / 100g · High Added Sugar (56g)</span>
            </div>
            <div style={styles.previewRow}>
              <Sparkles size={15} color="#D97706" />
              <span>Tap any ingredient for an AI deep-dive</span>
            </div>
            <div style={styles.previewSwap}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#1E462B' }}>
                  HEALTHIER ALTERNATIVE
                </div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>
                  Natural Unsweetened Nut Butter
                </div>
              </div>
              <span style={styles.swapTag}>-85% Sugar</span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Instant Sample Scans */}
      <section id="samples" style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Try a sample scan right now</h2>
          <p style={styles.sectionSub}>
            No account needed to explore these curated product reports.
          </p>
        </div>

        <div style={styles.threeCol}>
          {SAMPLES.map((s, idx) => (
            <motion.div
              key={s.href}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
            >
              <Link href={s.href} style={styles.sampleCard}>
                <div style={styles.sampleEmoji}>{s.emoji}</div>
                <div style={{ flex: 1 }}>
                  <span style={styles.sampleBadge}>{s.badge}</span>
                  <div style={styles.sampleName}>{s.name}</div>
                  <div style={styles.sampleSub}>{s.sub}</div>
                </div>
                <ArrowRight size={16} color="#1E462B" />
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>How Vida AI works</h2>
          <p style={styles.sectionSub}>
            From grocery aisle to daily calorie & protein tracking in 3 steps.
          </p>
        </div>

        <div style={styles.threeCol}>
          {[
            {
              num: '01',
              title: 'Scan or Search Anything',
              desc: 'Use your camera barcode scanner, search global products by name, or look up 542+ Indian whole foods from IFCT 2017.',
              icon: <Search size={20} color="#1E462B" />,
            },
            {
              num: '02',
              title: 'AI Ingredient & Macro Clarity',
              desc: 'Get an instant health score, macro quality check, and click any ingredient to learn what it does in your body.',
              icon: <Sparkles size={20} color="#1E462B" />,
            },
            {
              num: '03',
              title: 'Swap & Track Daily Goals',
              desc: 'Discover healthier category alternatives, 1-tap log your usual staples, and track calories, protein, water, and weight.',
              icon: <BarChart3 size={20} color="#1E462B" />,
            },
          ].map((step) => (
            <div key={step.num} className="vida-card" style={styles.stepCard}>
              <div style={styles.stepTop}>
                <div style={styles.stepIcon}>{step.icon}</div>
                <span style={styles.stepNum}>{step.num}</span>
              </div>
              <h3 style={styles.stepTitle}>{step.title}</h3>
              <p style={styles.stepDesc}>{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Highlights */}
      <section id="features" style={styles.section}>
        <div style={styles.bentoGrid}>
          <div className="vida-card" style={styles.bentoCard}>
            <Utensils size={20} color="#2E6A38" />
            <h3 style={styles.bentoTitle}>My Staples & AI Meal Estimator</h3>
            <p style={styles.bentoDesc}>
              Save your daily chai, snacks, or gym meals for 1-tap logging—or describe home-cooked dishes in plain English to estimate macros.
            </p>
          </div>
          <div className="vida-card" style={styles.bentoCard}>
            <Lock size={20} color="#2E6A38" />
            <h3 style={styles.bentoTitle}>Allergen & Diet Guardrails</h3>
            <p style={styles.bentoDesc}>
              Set Vegan, Vegetarian, Gluten-Free, Dairy-Free, Low Sugar, or Keto preferences and get instant conflict alerts on scanned labels.
            </p>
          </div>
          <div className="vida-card" style={styles.bentoCard}>
            <BarChart3 size={20} color="#2E6A38" />
            <h3 style={styles.bentoTitle}>TDEE, Water & Weight Reports</h3>
            <p style={styles.bentoDesc}>
              Auto-calculate your daily calorie & protein targets at signup, track hydration & body weight, and export PDF/CSV reports.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section style={styles.bottomCtaSection}>
        <div style={styles.bottomBanner}>
          <div>
            <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700, color: '#FFFFFF' }}>
              Ready to eat smarter every day?
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 14, color: '#D1E0D6' }}>
              Create your free account in 30 seconds with personalized calorie & protein targets.
            </p>
          </div>
          <Link href="/register" style={styles.bottomBtn}>
            <span>Create Free Account</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: 'radial-gradient(circle at top right, #EBF5E4 0%, #F8F6F0 45%)',
    color: '#18181B',
  },
  navWrap: {
    position: 'sticky',
    top: 0,
    zIndex: 40,
    background: 'rgba(248, 246, 240, 0.86)',
    backdropFilter: 'blur(14px)',
    borderBottom: '1px solid var(--border-warm)',
  },
  navInner: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '14px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    background: '#1E462B',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 19,
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  navLinks: {
    display: 'flex',
    gap: 24,
    fontSize: 14,
    fontWeight: 500,
    color: '#3F3F46',
  },
  navLink: {
    color: '#3F3F46',
  },
  navActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  signInBtn: {
    padding: '8px 14px',
    fontSize: 13.5,
    fontWeight: 600,
    color: '#18181B',
  },
  ctaNavBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#1E462B',
    color: '#FFFFFF',
    padding: '9px 16px',
    borderRadius: 999,
    fontSize: 13.5,
    fontWeight: 600,
  },
  heroSection: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '56px 24px 36px',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: 36,
    alignItems: 'center',
  },
  heroLeft: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 16,
  },
  heroBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#EBF6E8',
    border: '1px solid #CFE3C6',
    borderRadius: 999,
    padding: '6px 14px',
    fontSize: 12.5,
    fontWeight: 600,
    color: '#1E462B',
  },
  heroTitle: {
    margin: 0,
    fontSize: 'clamp(34px, 4.5vw, 50px)',
    fontWeight: 800,
    lineHeight: 1.08,
    letterSpacing: '-0.03em',
  },
  heroHighlight: {
    color: '#2E6A38',
  },
  heroSub: {
    margin: 0,
    fontSize: 16,
    lineHeight: 1.6,
    color: '#52525B',
    maxWidth: 520,
  },
  heroCtas: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
    marginTop: 6,
  },
  primaryCta: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#1E462B',
    color: '#FFFFFF',
    padding: '13px 24px',
    borderRadius: 999,
    fontSize: 14.5,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 12px 26px -10px rgba(30, 70, 43, 0.5)',
  },
  secondaryCta: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#FFFFFF',
    color: '#18181B',
    border: '1px solid var(--border-warm)',
    padding: '13px 22px',
    borderRadius: 999,
    fontSize: 14.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  trustRow: {
    display: 'flex',
    gap: 18,
    flexWrap: 'wrap',
    fontSize: 12.5,
    color: '#52525B',
    marginTop: 6,
  },
  trustItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
  },
  previewCard: {
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 26,
    padding: 26,
    boxShadow: '0 24px 60px -22px rgba(24, 24, 27, 0.14)',
  },
  previewTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  scoreBadge: {
    background: '#EBF6E8',
    color: '#1E462B',
    fontWeight: 800,
    fontSize: 14,
    padding: '7px 14px',
    borderRadius: 999,
  },
  previewRows: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  previewRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: '#FAF8F3',
    padding: '11px 14px',
    borderRadius: 14,
    fontSize: 13.5,
    fontWeight: 500,
  },
  previewSwap: {
    background: 'linear-gradient(135deg, #EEF6E8 0%, #DCECD5 100%)',
    border: '1px solid #CFE3C6',
    borderRadius: 16,
    padding: '14px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  swapTag: {
    background: '#1E462B',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 700,
    padding: '5px 11px',
    borderRadius: 999,
  },
  section: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '36px 24px',
  },
  sectionHeader: {
    marginBottom: 22,
  },
  sectionTitle: {
    margin: 0,
    fontSize: 26,
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  sectionSub: {
    margin: '6px 0 0',
    fontSize: 14.5,
    color: '#52525B',
  },
  threeCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
    gap: 18,
  },
  sampleCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 20,
    padding: '18px 20px',
    boxShadow: 'var(--shadow-card)',
  },
  sampleEmoji: {
    fontSize: 30,
    width: 50,
    height: 50,
    borderRadius: 14,
    background: '#FAF8F3',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sampleBadge: {
    display: 'inline-block',
    fontSize: 10.5,
    fontWeight: 700,
    background: '#EBF6E8',
    color: '#2E6A38',
    padding: '2px 8px',
    borderRadius: 999,
    marginBottom: 4,
  },
  sampleName: {
    fontSize: 15,
    fontWeight: 700,
  },
  sampleSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  stepCard: {
    padding: 24,
  },
  stepTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  stepIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    background: '#EBF6E8',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 13,
    fontWeight: 800,
    color: '#9CA3AF',
  },
  stepTitle: {
    margin: '0 0 8px',
    fontSize: 17,
    fontWeight: 700,
  },
  stepDesc: {
    margin: 0,
    fontSize: 13.5,
    lineHeight: 1.55,
    color: '#52525B',
  },
  bentoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 18,
  },
  bentoCard: {
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  bentoTitle: {
    margin: 0,
    fontSize: 16.5,
    fontWeight: 700,
  },
  bentoDesc: {
    margin: 0,
    fontSize: 13.5,
    lineHeight: 1.55,
    color: '#52525B',
  },
  bottomCtaSection: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '24px 24px 64px',
  },
  bottomBanner: {
    background: 'linear-gradient(115deg, #173424 0%, #2B503B 100%)',
    borderRadius: 24,
    padding: '32px 32px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 18,
  },
  bottomBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#FFFFFF',
    color: '#173424',
    padding: '13px 22px',
    borderRadius: 999,
    fontSize: 14,
    fontWeight: 700,
  },
};
