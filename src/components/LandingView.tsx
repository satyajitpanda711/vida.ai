'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Camera,
  Check,
  FileText,
  Lock,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';

const SHOWCASE_TABS = [
  {
    id: 'ahead',
    eyebrow: '01 · DAILY INTELLIGENCE',
    title: 'Start your day two steps ahead',
    desc: 'See your daily calorie and protein progress, hydration, and planned vs. actual meals in one calm overview — without spreadsheet friction.',
    badge: 'Home Dashboard',
    image: '/images/hero_indian_meal.jpg',
    previewTitle: 'Grilled Paneer & Dal Bowl',
    previewMeta: '520 kcal · 28g Protein · 54g Carbs · 19g Fat',
    bullets: [
      'Real-time calorie & macro balance against your personal target',
      'Hostel Mess Mode adapts to your weekly menu automatically',
      'Supportive nudges without guilt or red warning banners',
    ],
  },
  {
    id: 'synthesis',
    eyebrow: '02 · INGREDIENT INTELLIGENCE',
    title: "Synthesis you'll actually use",
    desc: 'Click any ingredient or scan a packaged product to see what is inside, what it does in your body, and practical swaps.',
    badge: 'Ingredient Engine',
    image: '/images/bowl_chicken_rice.jpg',
    previewTitle: 'Emulsifiers, Palm Oil & Whole Grains',
    previewMeta: 'ICMR-NIN · WHO · FSSAI · NOVA Classification',
    bullets: [
      'Positive, neutral, and caution classification for every key ingredient',
      'Deterministic 1–100 health score computed before AI explanation',
      'Allergen & dietary preference alerts checked automatically',
    ],
  },
  {
    id: 'answer',
    eyebrow: '03 · GROUNDED AI COMPANION',
    title: 'Find the answer without hunting it down',
    desc: 'Ask what to eat with your remaining calories and protein. Vida.ai grounds every suggestion in your live food logs and IFCT 2017.',
    badge: 'RAG Assistant',
    image: '/images/bowl_indian_curry.jpg',
    previewTitle: '“I have 550 kcal and 30g protein left today”',
    previewMeta: 'Grounded in 542 Indian whole foods + Nutrition Memory',
    bullets: [
      'Reads your actual remaining calorie & macro budget before answering',
      'Cites verified ICMR-NIN, WHO, and FSSAI guidelines',
      '1-tap logging directly from recommendations into your Journal',
    ],
  },
] as const;

const WORKFLOW_CARDS = [
  {
    icon: Camera,
    title: 'Meal Photo & Description Analysis',
    desc: 'Describe what is on your plate or upload a nutrition label. Get identified items, portion estimates, and editable macros in seconds.',
    href: '/scan',
    cta: 'Try Analyze',
  },
  {
    icon: ScanBarcode,
    title: 'Barcode & Packaged Food Lookup',
    desc: 'Scan barcodes via camera or search Open Food Facts & IFCT 2017. Missing barcodes offer label OCR and manual product submission.',
    href: '/scan',
    cta: 'Scan Barcode',
  },
  {
    icon: Sparkles,
    title: 'Evidence-Backed Ingredient Clarity',
    desc: 'Understand what palm oil, soy lecithin, millets, or added sugars actually do — grounded in our 8-domain nutrition knowledge base.',
    href: '/scan',
    cta: 'Inspect Ingredients',
  },
  {
    icon: Utensils,
    title: 'Hostel Mess & Home Meal Planner',
    desc: 'Upload your weekly PG/hostel mess menu (PDF, Excel, or text) and generate target-aware meal plans with affordable protein add-ons.',
    href: '/planner',
    cta: 'Open Planner',
  },
  {
    icon: BookOpen,
    title: 'Zero-Guilt Daily Food Journal',
    desc: 'Correct AI estimates before saving, log saved staples in one tap, track water intake, and keep immutable historical snapshots.',
    href: '/tracker',
    cta: 'Open Journal',
  },
  {
    icon: FileText,
    title: 'Weekly Insights & PDF Reports',
    desc: 'Spot protein and calorie patterns across 7 or 30 days, and download a clean multi-page PDF nutrition report anytime.',
    href: '/reports',
    cta: 'View Insights',
  },
];

const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function LandingView() {
  const [activeTabId, setActiveTabId] = useState<(typeof SHOWCASE_TABS)[number]['id']>('ahead');
  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeTabId) ?? SHOWCASE_TABS[0];

  const mockupRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const { scrollYProgress: mockupScroll } = useScroll({
    target: mockupRef,
    offset: ['start end', 'end start'],
  });
  const mockupScale = useTransform(mockupScroll, [0, 0.38, 0.85], [0.95, 1, 0.985]);
  const mockupY = useTransform(mockupScroll, [0, 0.5, 1], [28, 0, -18]);
  const heroImgScale = useTransform(mockupScroll, [0, 0.5, 1], [1.06, 1, 1.03]);

  return (
    <div style={styles.page}>
      {/* Hairline Apple-style Scroll Progress Indicator */}
      <motion.div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          background: '#66752A',
          transformOrigin: '0% 50%',
          scaleX: smoothProgress,
          zIndex: 50,
        }}
      />
      {/* Sticky Minimal Top Navigation (Dia-inspired) */}
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <Link href="/" style={styles.brand}>
            <span style={styles.brandMark} aria-hidden="true">
              V
            </span>
            <span style={styles.brandName}>Vida.ai</span>
          </Link>

          <nav className="vida-desktop-only" aria-label="Landing navigation" style={styles.topLinks}>
            <a href="#intelligence" style={styles.topLink}>
              Intelligence
            </a>
            <a href="#workflows" style={styles.topLink}>
              How it works
            </a>
            <a href="#privacy" style={styles.topLink}>
              Transparency
            </a>
          </nav>

          <div style={styles.navActions}>
            <Link href="/login" style={styles.signInLink}>
              Sign in
            </Link>
            <Link href="/onboarding" style={styles.navCta}>
              <span>Get Started</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Centered Editorial Hero + Large Product Showcase Window */}
        <section style={styles.heroSection}>
          <div style={styles.heroTextWrap}>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: APPLE_EASE }}
              style={styles.eyebrow}
            >
              FOOD &amp; INGREDIENT INTELLIGENCE
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.06, ease: APPLE_EASE }}
              style={styles.heroTitle}
            >
              More than a calorie counter.{' '}
              <span style={{ color: '#6E6E6B', fontWeight: 300 }}>
                Know what&apos;s inside your food.
              </span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14, ease: APPLE_EASE }}
              style={styles.heroSub}
            >
              Vida.ai pairs Open Food Facts, IFCT 2017 Indian food composition tables, and
              evidence-backed AI explanations so you can make better food decisions without
              complicated tracking.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.22, ease: APPLE_EASE }}
              style={styles.heroCtas}
            >
              <Link href="/onboarding">
                <motion.span
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  style={styles.primaryBtn}
                >
                  <span>Get Started Free</span>
                  <ArrowUpRight size={16} />
                </motion.span>
              </Link>
              <Link href="/scan">
                <motion.span
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  style={styles.secondaryBtn}
                >
                  <ScanBarcode size={16} />
                  <span>Analyze a Meal</span>
                </motion.span>
              </Link>
            </motion.div>
          </div>

          {/* Large Centered Product Window Mockup with Scroll Parallax & Scale */}
          <motion.div
            ref={mockupRef}
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.28, ease: APPLE_EASE }}
            style={{
              ...styles.mockupOuter,
              scale: mockupScale,
              y: mockupY,
            }}
          >
            <div style={styles.mockupTopBar}>
              <div style={styles.mockupWindowDots}>
                <span style={styles.windowDot} />
                <span style={styles.windowDot} />
                <span style={styles.windowDot} />
              </div>
              <div className="font-mono-tabular" style={styles.mockupUrlBar}>
                vida.ai / analyze / grilled-paneer-dal-bowl
              </div>
              <Link href="/scan" style={styles.mockupOpenLink}>
                <span>Live Demo</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            <div style={styles.mockupBody}>
              {/* Left: Immersive Food Photography */}
              <div style={{ ...styles.mockupPhotoCol, overflow: 'hidden' }}>
                <motion.img
                  src="/images/hero_indian_meal.jpg"
                  alt="Indian meal bowl analyzed by Vida.ai"
                  style={{ ...styles.mockupImg, scale: heroImgScale }}
                />
                <div style={styles.mockupPhotoCaption}>
                  <span style={styles.provenanceBadge}>AI ESTIMATED · EDITABLE</span>
                  <span className="font-mono-tabular" style={{ fontSize: 12, color: '#FFFFFF' }}>
                    HIGH CONFIDENCE
                  </span>
                </div>
              </div>

              {/* Right: Structured Nutrition & Ingredient Intelligence */}
              <div style={styles.mockupIntelCol}>
                <div>
                  <div style={styles.mockupLabel}>IDENTIFIED MEAL</div>
                  <h2 style={styles.mockupDishTitle}>Spiced Paneer, Dal &amp; Basmati Bowl</h2>
                  <p style={styles.mockupDishSub}>1 full bowl (~380 g) · Adjustable serving</p>
                </div>

                <div style={styles.mockupMacroGrid}>
                  <div style={styles.mockupMacroCell}>
                    <div style={styles.macroKey}>Calories</div>
                    <div className="font-mono-tabular" style={styles.macroVal}>
                      540 kcal
                    </div>
                  </div>
                  <div style={styles.mockupMacroCell}>
                    <div style={styles.macroKey}>Protein</div>
                    <div className="font-mono-tabular" style={styles.macroVal}>
                      28 g
                    </div>
                  </div>
                  <div style={styles.mockupMacroCell}>
                    <div style={styles.macroKey}>Carbs</div>
                    <div className="font-mono-tabular" style={styles.macroVal}>
                      56 g
                    </div>
                  </div>
                  <div style={styles.mockupMacroCell}>
                    <div style={styles.macroKey}>Fat</div>
                    <div className="font-mono-tabular" style={styles.macroVal}>
                      21 g
                    </div>
                  </div>
                </div>

                <div style={styles.mockupIngredients}>
                  <div style={styles.mockupLabel}>WHAT&apos;S INSIDE &amp; WHAT IT DOES</div>
                  <div style={styles.ingMiniRow}>
                    <strong>Paneer &amp; Toor Dal</strong>
                    <span style={styles.ingTagPositive}>POSITIVE</span>
                  </div>
                  <p style={styles.ingMiniDesc}>
                    Complete dairy + pulse protein pairing for steady satiety and muscle recovery.
                  </p>
                  <div style={{ ...styles.ingMiniRow, marginTop: 8 }}>
                    <strong>Cooking Ghee / Oil (1 tsp)</strong>
                    <span style={styles.ingTagNeutral}>NEUTRAL</span>
                  </div>
                  <p style={styles.ingMiniDesc}>
                    Aids fat-soluble vitamin absorption; portion-adjustable before logging.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* 2. Interactive Tabbed Intelligence Showcase (Dia "reads between the tabs" pattern) */}
        <motion.section
          id="intelligence"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.18 }}
          transition={{ duration: 0.65, ease: APPLE_EASE }}
          style={styles.showcaseSection}
        >
          <div style={styles.sectionHeader}>
            <div style={styles.eyebrow}>VIDA READS BETWEEN THE INGREDIENTS</div>
            <h2 style={styles.sectionTitle}>
              Nutrition intelligence that adapts to your real meals
            </h2>
          </div>

          <div style={styles.showcaseGrid}>
            {/* Left: Interactive Selector Cards */}
            <div style={styles.tabList} role="tablist" aria-label="Vida capabilities">
              {SHOWCASE_TABS.map((tab) => {
                const active = tab.id === activeTabId;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTabId(tab.id)}
                    style={{
                      ...styles.tabCard,
                      background: active ? '#111111' : '#FFFFFF',
                      color: active ? '#FFFFFF' : '#111111',
                      borderColor: active ? '#111111' : '#D4D4D0',
                    }}
                  >
                    <div
                      className="font-mono-tabular"
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: active ? '#B7BD45' : '#66752A',
                      }}
                    >
                      {tab.eyebrow}
                    </div>
                    <div style={{ fontSize: 19, fontWeight: 500, marginTop: 6 }}>
                      {tab.title}
                    </div>
                    <p
                      style={{
                        margin: '6px 0 0',
                        fontSize: 13.5,
                        lineHeight: 1.5,
                        color: active ? 'rgba(255,255,255,0.75)' : '#6E6E6B',
                      }}
                    >
                      {tab.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right: Active Preview Panel */}
            <div style={styles.showcasePreview}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: APPLE_EASE }}
                  style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
                >
                  <div style={styles.showcaseImgWrap}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeTab.image}
                      alt={activeTab.previewTitle}
                      style={styles.showcaseImg}
                    />
                  </div>
                  <div style={styles.showcaseContent}>
                    <span style={styles.oliveBadge}>{activeTab.badge}</span>
                    <h3 style={styles.previewHeading}>{activeTab.previewTitle}</h3>
                    <div className="font-mono-tabular" style={styles.previewMeta}>
                      {activeTab.previewMeta}
                    </div>
                    <ul style={styles.bulletList}>
                      {activeTab.bullets.map((b) => (
                        <li key={b} style={styles.bulletItem}>
                          <Check size={14} color="#283D16" style={{ flexShrink: 0, marginTop: 3 }} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </motion.section>

        {/* 3. Built for How You Actually Eat (6-card Workflow Grid) */}
        <motion.section
          id="workflows"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: APPLE_EASE }}
          style={styles.workflowsSection}
        >
          <div style={styles.sectionHeader}>
            <div style={styles.eyebrow}>BUILT FOR HOW YOU ACTUALLY EAT</div>
            <h2 style={styles.sectionTitle}>
              From hostel mess plates to packaged grocery labels
            </h2>
          </div>

          <div style={styles.cardsGrid}>
            {WORKFLOW_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: idx * 0.05, ease: APPLE_EASE }}
                  whileHover={{ y: -3 }}
                  style={styles.workflowCard}
                >
                  <div style={styles.workflowIcon}>
                    <Icon size={18} color="#111111" strokeWidth={1.75} />
                  </div>
                  <h3 style={styles.workflowTitle}>{card.title}</h3>
                  <p style={styles.workflowDesc}>{card.desc}</p>
                  <Link href={card.href} style={styles.workflowLink}>
                    <span>{card.cta}</span>
                    <ArrowUpRight size={14} />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </motion.section>

        {/* 4. Privacy & Data Integrity Band (Dia "Privacy first with you in control") */}
        <motion.section
          id="privacy"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.18 }}
          transition={{ duration: 0.65, ease: APPLE_EASE }}
          style={styles.privacySection}
        >
          <div style={styles.privacyHeader}>
            <div style={{ ...styles.eyebrow, color: '#B7BD45' }}>
              PRIVACY &amp; SCIENTIFIC TRANSPARENCY
            </div>
            <h2 style={styles.privacyTitle}>
              Data-backed clarity, with you in control
            </h2>
            <p style={styles.privacySub}>
              We never present AI guesses as verified clinical facts, and we never shame you for
              what you eat.
            </p>
          </div>

          <div style={styles.privacyGrid}>
            <div style={styles.privacyCard}>
              <ShieldCheck size={20} color="#B7BD45" />
              <h3 style={styles.privacyCardTitle}>Clear Data Provenance</h3>
              <p style={styles.privacyCardDesc}>
                Every number is labeled as Verified Database (Open Food Facts / IFCT 2017), OCR
                Extracted, AI Estimated, or User Entered.
              </p>
            </div>
            <div style={styles.privacyCard}>
              <Lock size={20} color="#B7BD45" />
              <h3 style={styles.privacyCardTitle}>Private Account Isolation</h3>
              <p style={styles.privacyCardDesc}>
                Protected by httpOnly JWT sessions and user-isolated MongoDB logs. Your journal and
                biometrics are never shared.
              </p>
            </div>
            <div style={styles.privacyCard}>
              <Sparkles size={20} color="#B7BD45" />
              <h3 style={styles.privacyCardTitle}>Editable Before Logging</h3>
              <p style={styles.privacyCardDesc}>
                Scale servings, fix ingredients, or enter nutrition manually whenever an image or
                barcode is unavailable.
              </p>
            </div>
          </div>
        </motion.section>

        {/* 5. Final CTA Band (Dia "Ready for a better day?") */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.65, ease: APPLE_EASE }}
          style={styles.finalCtaSection}
        >
          <div style={styles.bowlTrio}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/bowl_berry_oats.jpg" alt="Berry oats bowl" style={styles.trioImg} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/bowl_chicken_rice.jpg"
              alt="Protein rice bowl"
              style={styles.trioImgCenter}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/bowl_indian_curry.jpg"
              alt="Indian curry bowl"
              style={styles.trioImg}
            />
          </div>

          <h2 style={styles.finalTitle}>Ready to understand your food?</h2>
          <p style={styles.finalSub}>
            Start with a 30-second goal setup and analyze your first meal before even creating an
            account.
          </p>

          <div style={styles.heroCtas}>
            <Link href="/onboarding" style={styles.primaryBtn}>
              <span>Get Started</span>
              <ArrowUpRight size={16} />
            </Link>
            <Link href="/scan" style={styles.secondaryBtn}>
              <span>Analyze a Meal Now</span>
            </Link>
          </div>
        </motion.section>
      </main>

      {/* 6. Editorial 4-Column Footer */}
      <footer style={styles.footer}>
        <div style={styles.footerInner}>
          <div>
            <div style={styles.brand}>
              <span style={styles.brandMark} aria-hidden="true">
                V
              </span>
              <span style={styles.brandName}>Vida.ai</span>
            </div>
            <p style={styles.footerTag}>
              Editorial Food &amp; Ingredient Intelligence for everyday meals and packaged foods.
            </p>
          </div>

          <div style={styles.footerCols}>
            <div style={styles.footerCol}>
              <div style={styles.footerColTitle}>Product</div>
              <Link href="/scan" style={styles.footerLink}>
                Analyze Food
              </Link>
              <Link href="/tracker" style={styles.footerLink}>
                Food Journal
              </Link>
              <Link href="/reports" style={styles.footerLink}>
                Insights &amp; PDF
              </Link>
            </div>
            <div style={styles.footerCol}>
              <div style={styles.footerColTitle}>Tools</div>
              <Link href="/planner" style={styles.footerLink}>
                Meal Planner
              </Link>
              <Link href="/assistant" style={styles.footerLink}>
                AI Companion
              </Link>
              <Link href="/compare" style={styles.footerLink}>
                Compare Products
              </Link>
            </div>
            <div style={styles.footerCol}>
              <div style={styles.footerColTitle}>Account</div>
              <Link href="/onboarding" style={styles.footerLink}>
                Get Started
              </Link>
              <Link href="/login" style={styles.footerLink}>
                Sign In
              </Link>
              <Link href="/register" style={styles.footerLink}>
                Register
              </Link>
            </div>
          </div>
        </div>
      </footer>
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
    position: 'sticky',
    top: 0,
    zIndex: 30,
    background: '#FFFFFF',
    borderBottom: '1px solid #D4D4D0',
  },
  headerInner: {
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
  brandMark: {
    width: 30,
    height: 30,
    background: '#111111',
    color: '#FFFFFF',
    display: 'grid',
    placeItems: 'center',
    fontSize: 14,
    fontWeight: 600,
  },
  brandName: {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: '-0.01em',
  },
  topLinks: {
    display: 'flex',
    alignItems: 'center',
    gap: 28,
  },
  topLink: {
    fontSize: 13.5,
    fontWeight: 500,
    color: '#6E6E6B',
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
    padding: '9px 16px',
    fontSize: 13,
    fontWeight: 500,
  },
  heroSection: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '64px 24px 48px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 44,
  },
  heroTextWrap: {
    maxWidth: 760,
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 18,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.08em',
    color: '#66752A',
  },
  heroTitle: {
    margin: 0,
    fontSize: 'clamp(34px, 5vw, 56px)',
    fontWeight: 500,
    lineHeight: 1.06,
    letterSpacing: '-0.03em',
    color: '#111111',
  },
  heroSub: {
    margin: 0,
    fontSize: 16,
    lineHeight: 1.6,
    color: '#6E6E6B',
    maxWidth: 620,
  },
  heroCtas: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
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
  mockupOuter: {
    width: '100%',
    border: '1px solid #111111',
    background: '#F5F5F3',
  },
  mockupTopBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: '10px 16px',
    background: '#FFFFFF',
    borderBottom: '1px solid #D4D4D0',
  },
  mockupWindowDots: {
    display: 'flex',
    gap: 6,
  },
  windowDot: {
    width: 8,
    height: 8,
    borderRadius: 9999,
    background: '#D4D4D0',
  },
  mockupUrlBar: {
    fontSize: 12,
    color: '#6E6E6B',
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    padding: '4px 12px',
  },
  mockupOpenLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
    fontWeight: 600,
    color: '#283D16',
  },
  mockupBody: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    background: '#FFFFFF',
  },
  mockupPhotoCol: {
    background: '#66752A',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    borderRight: '1px solid #D4D4D0',
  },
  mockupImg: {
    width: '100%',
    height: 300,
    objectFit: 'cover',
    display: 'block',
  },
  mockupPhotoCaption: {
    background: '#283D16',
    padding: '12px 18px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  provenanceBadge: {
    fontSize: 10.5,
    fontWeight: 600,
    letterSpacing: '0.05em',
    color: '#111111',
    background: '#B7BD45',
    padding: '3px 8px',
  },
  mockupIntelCol: {
    padding: 28,
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
  },
  mockupLabel: {
    fontSize: 10.5,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#6E6E6B',
  },
  mockupDishTitle: {
    margin: '4px 0 0',
    fontSize: 24,
    fontWeight: 500,
    letterSpacing: '-0.02em',
  },
  mockupDishSub: {
    margin: '4px 0 0',
    fontSize: 13,
    color: '#6E6E6B',
  },
  mockupMacroGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: 8,
  },
  mockupMacroCell: {
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    padding: '10px 12px',
  },
  macroKey: {
    fontSize: 11,
    color: '#6E6E6B',
  },
  macroVal: {
    fontSize: 15,
    fontWeight: 600,
    color: '#111111',
    marginTop: 2,
  },
  mockupIngredients: {
    borderTop: '1px solid #E8E8E5',
    paddingTop: 14,
  },
  ingMiniRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 13.5,
    marginTop: 6,
  },
  ingTagPositive: {
    fontSize: 10,
    fontWeight: 600,
    padding: '2px 7px',
    background: '#283D16',
    color: '#FFFFFF',
  },
  ingTagNeutral: {
    fontSize: 10,
    fontWeight: 600,
    padding: '2px 7px',
    background: '#E8E8E5',
    color: '#111111',
  },
  ingMiniDesc: {
    margin: '3px 0 0',
    fontSize: 12.5,
    color: '#6E6E6B',
    lineHeight: 1.45,
  },
  showcaseSection: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '56px 24px',
    borderTop: '1px solid #E8E8E5',
  },
  sectionHeader: {
    maxWidth: 680,
    marginBottom: 28,
  },
  sectionTitle: {
    margin: '8px 0 0',
    fontSize: 'clamp(26px, 3.5vw, 38px)',
    fontWeight: 400,
    lineHeight: 1.15,
    letterSpacing: '-0.02em',
  },
  showcaseGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
    gap: 24,
    alignItems: 'stretch',
  },
  tabList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  tabCard: {
    textAlign: 'left',
    padding: 20,
    border: '1px solid #D4D4D0',
    cursor: 'pointer',
    transition: 'background-color 120ms ease-out, border-color 120ms ease-out',
  },
  showcasePreview: {
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    display: 'flex',
    flexDirection: 'column',
  },
  showcaseImgWrap: {
    borderBottom: '1px solid #D4D4D0',
    background: '#283D16',
  },
  showcaseImg: {
    width: '100%',
    height: 240,
    objectFit: 'cover',
    display: 'block',
  },
  showcaseContent: {
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  oliveBadge: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: 600,
    background: '#66752A',
    color: '#FFFFFF',
    padding: '3px 9px',
  },
  previewHeading: {
    margin: 0,
    fontSize: 21,
    fontWeight: 500,
  },
  previewMeta: {
    fontSize: 12.5,
    color: '#6E6E6B',
  },
  bulletList: {
    margin: '6px 0 0',
    padding: 0,
    listStyle: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  bulletItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    fontSize: 13.5,
    color: '#111111',
    lineHeight: 1.45,
  },
  workflowsSection: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '56px 24px',
    borderTop: '1px solid #E8E8E5',
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 20,
  },
  workflowCard: {
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  workflowIcon: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    display: 'grid',
    placeItems: 'center',
  },
  workflowTitle: {
    margin: '4px 0 0',
    fontSize: 17,
    fontWeight: 600,
  },
  workflowDesc: {
    margin: 0,
    fontSize: 13.5,
    lineHeight: 1.55,
    color: '#6E6E6B',
    flex: 1,
  },
  workflowLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 13,
    fontWeight: 600,
    color: '#283D16',
    marginTop: 6,
  },
  privacySection: {
    background: '#111111',
    color: '#FFFFFF',
    padding: '64px 24px',
  },
  privacyHeader: {
    maxWidth: 1200,
    margin: '0 auto 32px',
  },
  privacyTitle: {
    margin: '8px 0 0',
    fontSize: 'clamp(26px, 3.5vw, 38px)',
    fontWeight: 400,
    letterSpacing: '-0.02em',
  },
  privacySub: {
    margin: '10px 0 0',
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.7)',
    maxWidth: 600,
  },
  privacyGrid: {
    maxWidth: 1200,
    margin: '0 auto',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: 20,
  },
  privacyCard: {
    border: '1px solid #2A2A2A',
    background: '#181818',
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  privacyCardTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 500,
  },
  privacyCardDesc: {
    margin: 0,
    fontSize: 13.5,
    lineHeight: 1.55,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  finalCtaSection: {
    maxWidth: 820,
    margin: '0 auto',
    padding: '72px 24px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
  },
  bowlTrio: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 8,
  },
  trioImg: {
    width: 56,
    height: 56,
    borderRadius: 9999,
    objectFit: 'cover',
    border: '1px solid #D4D4D0',
  },
  trioImgCenter: {
    width: 80,
    height: 80,
    borderRadius: 9999,
    objectFit: 'cover',
    border: '1px solid #111111',
  },
  finalTitle: {
    margin: 0,
    fontSize: 'clamp(28px, 4vw, 42px)',
    fontWeight: 400,
    letterSpacing: '-0.02em',
  },
  finalSub: {
    margin: 0,
    fontSize: 15,
    color: '#6E6E6B',
    maxWidth: 520,
    lineHeight: 1.55,
  },
  footer: {
    borderTop: '1px solid #D4D4D0',
    background: '#F5F5F3',
    padding: '48px 24px',
  },
  footerInner: {
    maxWidth: 1200,
    margin: '0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 32,
  },
  footerTag: {
    margin: '10px 0 0',
    fontSize: 13,
    color: '#6E6E6B',
    maxWidth: 280,
    lineHeight: 1.5,
  },
  footerCols: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 48,
  },
  footerCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  footerColTitle: {
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.04em',
    color: '#111111',
    marginBottom: 4,
  },
  footerLink: {
    fontSize: 13,
    color: '#6E6E6B',
  },
};
