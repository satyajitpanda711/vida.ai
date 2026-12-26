'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, ScanBarcode } from 'lucide-react';

export function LandingView() {
  return (
    <div style={styles.page}>
      {/* Top Editorial Navbar */}
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <Link href="/" style={styles.brand}>
            <span style={styles.brandMark} aria-hidden="true">
              V
            </span>
            <span style={styles.brandName}>Vida.ai</span>
          </Link>

          <div style={styles.navActions}>
            <Link href="/login" style={styles.signInLink}>
              Sign in
            </Link>
            <Link href="/onboarding" style={styles.navCta}>
              <span>Get Started</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Editorial Welcome Hero */}
      <main style={styles.main}>
        <section style={styles.heroGrid}>
          {/* Left: Value Proposition & Primary Actions */}
          <div style={styles.heroLeft}>
            <div style={styles.eyebrow}>KNOW WHAT IS INSIDE YOUR FOOD</div>
            <h1 style={styles.heroTitle}>
              <span style={{ fontWeight: 500 }}>Understand your food.</span>{' '}
              <span style={{ color: '#6E6E6B', fontWeight: 300 }}>Improve your everyday.</span>
            </h1>
            <p style={styles.heroSub}>
              Your personal AI nutrition companion. Make better food decisions without
              complicated tracking — get real ingredient breakdowns, macro estimates,
              and practical swaps in seconds.
            </p>

            <div style={styles.ctaRow}>
              <Link href="/onboarding" style={styles.primaryBtn}>
                <span>Get started</span>
                <ArrowUpRight size={16} />
              </Link>
              <Link href="/scan" style={styles.secondaryBtn}>
                <ScanBarcode size={16} />
                <span>Analyze a meal</span>
              </Link>
            </div>

            <div style={styles.trustRow}>
              <span style={styles.trustItem}>
                <Check size={14} color="#283D16" /> Open Food Facts + IFCT 2017
              </span>
              <span style={styles.trustItem}>
                <Check size={14} color="#283D16" /> Transparent AI estimates
              </span>
            </div>
          </div>

          {/* Right: Olive-Green Editorial Photography */}
          <div style={styles.heroRight}>
            <div style={styles.heroImageFrame}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero_indian_meal.jpg"
                alt="Indian meal bowl with basmati rice, spiced protein, and fresh vegetables"
                style={styles.heroImg}
              />
            </div>
            <div style={styles.heroCaptionBar}>
              <div style={{ opacity: 0.6 }}>
                <div style={styles.captionTitle}>The Intelligence Behind Every Meal</div>
                <div style={styles.captionSub}>
                  Photo, barcode, nutrition label, or meal description.
                </div>
              </div>
              <Link href="/scan" style={styles.captionLink}>
                <span>Try Analyze</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </section>

        {/* Three-Column Capability Strip */}
        <section style={styles.pillarsGrid}>
          <div style={styles.pillarCard}>
            <div style={styles.pillarNum} className="font-mono-tabular">
              01
            </div>
            <h2 style={styles.pillarTitle}>Analyze Any Food</h2>
            <p style={styles.pillarDesc}>
              Upload a meal photo, scan a packaged barcode, or describe what you ate for instant structured nutrition.
            </p>
          </div>
          <div style={styles.pillarCard}>
            <div style={styles.pillarNum} className="font-mono-tabular">
              02
            </div>
            <h2 style={styles.pillarTitle}>Ingredient Intelligence</h2>
            <p style={styles.pillarDesc}>
              See what each ingredient actually does in your body — with clear positive, neutral, and caution indicators.
            </p>
          </div>
          <div style={styles.pillarCard}>
            <div style={styles.pillarNum} className="font-mono-tabular">
              03
            </div>
            <h2 style={styles.pillarTitle}>Supportive Daily Journal</h2>
            <p style={styles.pillarDesc}>
              Edit AI estimates before saving, track daily protein &amp; calories, and learn from your weekly patterns.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#FFFFFF',
    color: '#111111',
  },
  header: {
    borderBottom: '1px solid #D4D4D0',
    background: '#FFFFFF',
  },
  headerInner: {
    maxWidth: 1280,
    margin: '0 auto',
    padding: '16px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 32,
    height: 32,
    background: '#111111',
    color: '#FFFFFF',
    display: 'grid',
    placeItems: 'center',
    fontSize: 15,
    fontWeight: 600,
  },
  brandName: {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: '-0.01em',
  },
  navActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  signInLink: {
    fontSize: 13.5,
    fontWeight: 500,
    color: '#111111',
  },
  navCta: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#111111',
    color: '#FFFFFF',
    padding: '10px 18px',
    fontSize: 13.5,
    fontWeight: 500,
  },
  main: {
    maxWidth: 1280,
    margin: '0 auto',
    padding: '32px 24px 64px',
    display: 'flex',
    flexDirection: 'column',
    gap: 48,
  },
  heroGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: 32,
    alignItems: 'stretch',
  },
  heroLeft: {
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    padding: 32,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 20,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#66752A',
  },
  heroTitle: {
    margin: 0,
    fontSize: 44,
    fontWeight: 300,
    lineHeight: 1.08,
    letterSpacing: '-0.03em',
    color: '#111111',
  },
  heroSub: {
    margin: 0,
    fontSize: 15,
    lineHeight: 1.55,
    color: '#6E6E6B',
    maxWidth: 520,
  },
  ctaRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 4,
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#111111',
    color: '#FFFFFF',
    padding: '14px 24px',
    fontSize: 14,
    fontWeight: 500,
  },
  secondaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    background: '#FFFFFF',
    color: '#111111',
    border: '1px solid #111111',
    padding: '14px 24px',
    fontSize: 14,
    fontWeight: 500,
  },
  trustRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 18,
    paddingTop: 8,
    borderTop: '1px solid #E8E8E5',
  },
  trustItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12.5,
    color: '#6E6E6B',
  },
  heroRight: {
    background: '#66752A',
    border: '1px solid #283D16',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  heroImageFrame: {
    padding: 24,
  },
  heroImg: {
    width: '100%',
    height: 320,
    objectFit: 'cover',
    display: 'block',
    border: '1px solid #283D16',
  },
  heroCaptionBar: {
    background: '#283D16',
    color: '#FFFFFF',
    padding: '20px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    flexWrap: 'wrap',
  },
  captionTitle: {
    fontSize: 16,
    fontWeight: 500,
  },
  captionSub: {
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  captionLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#111111',
    color: '#FFFFFF',
    padding: '10px 16px',
    fontSize: 13,
    fontWeight: 500,
  },
  pillarsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: 24,
  },
  pillarCard: {
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  pillarNum: {
    fontSize: 12,
    color: '#66752A',
    fontWeight: 600,
  },
  pillarTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 500,
    color: '#111111',
  },
  pillarDesc: {
    margin: 0,
    fontSize: 13.5,
    lineHeight: 1.5,
    color: '#6E6E6B',
  },
};
