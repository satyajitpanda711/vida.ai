'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarDays,
  ChevronRight,
  Crown,
  Home,
  Leaf,
  LogIn,
  ScanBarcode,
  Search,
  Terminal,
  User,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/scan', label: 'Scan Product', icon: ScanBarcode },
  { href: '/compare', label: 'Compare', icon: ArrowLeftRight },
  { href: '/planner', label: 'Meal Planner', icon: CalendarDays },
  { href: '/assistant', label: 'AI Companion', icon: Bot },
  { href: '/tracker', label: 'My Journal', icon: BookOpen },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/api-workbench', label: 'API Console', icon: Terminal },
];

export function AppShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [liveResults, setLiveResults] = useState<
    Array<{
      barcode: string;
      name: string;
      brand: string;
      caloriesPer100g: number | null;
    }>
  >([]);
  const [liveSearching, setLiveSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const firstName = user?.name?.split(' ')[0] || 'Guest';

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setShowDropdown(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || /^\d{4,14}$/.test(q)) {
      setLiveResults([]);
      setLiveSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLiveSearching(true);
      try {
        const res = await fetch(
          `/api/products/search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            data?: {
              results?: Array<{
                barcode: string;
                name: string;
                brand: string;
                caloriesPer100g: number | null;
              }>;
            };
          };
          setLiveResults(json.data?.results?.slice(0, 6) ?? []);
          setShowDropdown(true);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        setLiveSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = searchQuery.trim();
    if (!cleaned) return;
    if (/^\d{4,14}$/.test(cleaned)) {
      router.push(`/product/${encodeURIComponent(cleaned)}`);
    } else {
      router.push(`/scan?q=${encodeURIComponent(cleaned)}`);
    }
  }

  return (
    <div className="vida-app-wrapper" style={shellStyles.wrapper}>
      <div className="vida-app-frame" style={shellStyles.frame}>
        {/* Dark Forest-Green Sidebar */}
        <aside className="vida-desktop-only" style={shellStyles.sidebar}>
          <div>
            <Link href="/" style={shellStyles.brand}>
              <div style={shellStyles.logoIcon}>
                <Leaf size={19} color="#8CE05A" fill="#8CE05A" />
              </div>
              <div>
                <div style={shellStyles.brandText}>Vida AI</div>
                <div style={shellStyles.brandSub}>Your AI Nutritionist</div>
              </div>
            </Link>

            <nav style={shellStyles.nav}>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);

                return (
                  <Link key={item.href} href={item.href} style={shellStyles.navLink}>
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        style={shellStyles.activePill}
                      />
                    )}
                    <span
                      style={{
                        ...shellStyles.navInner,
                        color: isActive ? '#FFFFFF' : '#C6D8CC',
                        fontWeight: isActive ? 600 : 500,
                      }}
                    >
                      <Icon
                        size={17}
                        strokeWidth={isActive ? 2.2 : 1.8}
                        color={isActive ? '#FFFFFF' : '#9EB8A7'}
                      />
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {isActive && <ChevronRight size={14} color="#D4E8DA" />}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Go Premium Card */}
          <div style={{ position: 'relative', zIndex: 1 }}>
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ type: 'spring', stiffness: 350, damping: 25 }}
              style={shellStyles.premiumCard}
            >
              <div style={shellStyles.premiumHeader}>
                <Crown size={15} color="#F5B942" fill="#F5B942" />
                <span style={{ fontWeight: 700, fontSize: 13.5, color: '#FFFFFF' }}>
                  Go Premium
                </span>
              </div>
              <p style={shellStyles.premiumDesc}>
                Unlock personalized AI insights, weekly reports and more.
              </p>
              <Link href="/reports" style={shellStyles.premiumBtn}>
                <span>Upgrade</span>
                <ArrowRight size={13} />
              </Link>
            </motion.div>
          </div>

          {/* Botanical Leaves framing Sidebar bottom-left */}
          <svg
            style={shellStyles.sidebarLeaves}
            width="180"
            height="190"
            viewBox="0 0 180 190"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M140 190C132 140 144 95 176 58C152 92 148 138 156 190H140Z"
              fill="#3A6E47"
              fillOpacity="0.55"
            />
            <path
              d="M105 190C96 150 116 110 156 88C134 115 118 148 122 190H105Z"
              fill="#4E8A57"
              fillOpacity="0.5"
            />
            <path
              d="M42 190C46 145 78 120 120 122C90 135 66 156 62 190H42Z"
              fill="#2E5B3B"
              fillOpacity="0.7"
            />
            <path
              d="M12 190C18 152 50 138 86 150C56 154 34 168 30 190H12Z"
              fill="#5D9B5E"
              fillOpacity="0.45"
            />
          </svg>
        </aside>

        {/* Main Content */}
        <div style={shellStyles.mainCol}>
          {/* Top Header */}
          <header style={shellStyles.header}>
            <div>
              <h1 style={shellStyles.greeting}>
                {title ?? (user ? `Hi, ${firstName} 👋` : 'Welcome to Vida AI 👋')}
              </h1>
              <p style={shellStyles.tagline}>
                {subtitle ?? 'Know what you eat. Understand what it does.'}
              </p>
            </div>

            <div style={shellStyles.headerRight}>
              <div style={{ position: 'relative' }}>
                <form onSubmit={handleSearchSubmit} style={shellStyles.searchWrap}>
                  <Search size={15} color="#9CA3AF" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => {
                      if (liveResults.length > 0) setShowDropdown(true);
                    }}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim().length >= 2) setShowDropdown(true);
                    }}
                    placeholder="Search product name or barcode..."
                    style={shellStyles.searchInput}
                  />
                  <span style={shellStyles.kbd}>Ctrl K</span>
                </form>

                {showDropdown && searchQuery.trim().length >= 2 && (
                  <div style={shellStyles.dropdown}>
                    {liveSearching ? (
                      <div style={shellStyles.dropdownEmpty}>Searching...</div>
                    ) : liveResults.length === 0 ? (
                      <div style={shellStyles.dropdownEmpty}>No matches found</div>
                    ) : (
                      liveResults.map((item) => (
                        <Link
                          key={item.barcode}
                          href={`/product/${encodeURIComponent(item.barcode)}`}
                          onClick={() => setShowDropdown(false)}
                          style={shellStyles.dropdownItem}
                        >
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{item.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                            {item.brand}
                            {item.caloriesPer100g !== null
                              ? ` · ${item.caloriesPer100g} kcal/100g`
                              : ''}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                )}
              </div>

              <Link href="/reports" style={shellStyles.bellBtn} aria-label="Reports">
                <Bell size={17} color="#3F3F46" />
                <span style={shellStyles.bellDot} />
              </Link>

              {!loading && user ? (
                <Link href="/profile" style={shellStyles.avatarBtn} title={user.name}>
                  <span>{user.name.slice(0, 1).toUpperCase()}</span>
                </Link>
              ) : (
                <Link href="/login" style={shellStyles.loginPill}>
                  <LogIn size={15} />
                  <span>Sign In</span>
                </Link>
              )}
            </div>
          </header>

          {/* Page Body */}
          <main style={shellStyles.content}>{children}</main>

          {/* Subtle Botanical Hills & Leaves on Main Canvas */}
          <svg
            style={shellStyles.canvasHills}
            viewBox="0 0 1100 110"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,110 L0,78 Q220,34 460,72 T900,52 L1100,66 L1100,110 Z"
              fill="#DCE8D4"
              fillOpacity="0.45"
            />
            <path
              d="M320,110 Q560,48 820,76 T1100,40 L1100,110 Z"
              fill="#CFE0C6"
              fillOpacity="0.4"
            />
          </svg>
          <svg
            className="vida-desktop-only"
            style={shellStyles.canvasLeaves}
            width="150"
            height="150"
            viewBox="0 0 150 150"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M148 148C136 105 112 72 74 52C102 78 122 108 130 148H148Z"
              fill="#5A8F56"
              fillOpacity="0.45"
            />
            <path
              d="M126 148C124 102 132 60 150 28C138 64 134 106 140 148H126Z"
              fill="#3F7045"
              fillOpacity="0.5"
            />
            <path
              d="M108 148C94 118 68 102 36 102C68 112 88 126 94 148H108Z"
              fill="#78AA6D"
              fillOpacity="0.4"
            />
          </svg>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="vida-mobile-only" style={shellStyles.mobileNav}>
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} style={shellStyles.mobileNavItem}>
              <div
                style={{
                  ...shellStyles.mobileIconWrap,
                  background: isActive ? '#E7F3E2' : 'transparent',
                }}
              >
                <Icon
                  size={19}
                  color={isActive ? '#1B3A29' : '#71717A'}
                  strokeWidth={isActive ? 2.3 : 1.8}
                />
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#1B3A29' : '#71717A',
                }}
              >
                {item.label.replace(' Product', '').replace('My ', '')}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

const shellStyles: Record<string, React.CSSProperties> = {
  wrapper: {
    background: 'var(--bg-canvas)',
  },
  frame: {
    maxWidth: 1320,
    margin: '0 auto',
    background: '#FAF9F5',
    border: '1px solid var(--border-warm)',
    borderRadius: 28,
    boxShadow: '0 20px 60px -24px rgba(24, 24, 27, 0.1)',
    display: 'flex',
    overflow: 'hidden',
  },
  sidebar: {
    position: 'relative',
    overflow: 'hidden',
    width: 226,
    flexShrink: 0,
    padding: '24px 14px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    background: 'linear-gradient(180deg, #173424 0%, #1F412D 65%, #163022 100%)',
    color: '#FFFFFF',
  },
  sidebarLeaves: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    pointerEvents: 'none',
    zIndex: 0,
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '2px 8px 24px',
  },
  logoIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: '-0.02em',
    color: '#FFFFFF',
    lineHeight: 1.1,
  },
  brandSub: {
    fontSize: 11,
    color: '#9CB8A6',
    marginTop: 2,
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  navLink: {
    position: 'relative',
    display: 'block',
    borderRadius: 12,
    padding: '10px 12px',
  },
  activePill: {
    position: 'absolute',
    inset: 0,
    borderRadius: 12,
    background: 'rgba(138, 179, 146, 0.28)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    zIndex: 0,
  },
  navInner: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    fontSize: 13.5,
  },
  premiumCard: {
    background: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    padding: 15,
    border: '1px solid rgba(255, 255, 255, 0.12)',
  },
  premiumHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    marginBottom: 6,
  },
  premiumDesc: {
    margin: '0 0 12px',
    fontSize: 11.5,
    lineHeight: 1.45,
    color: '#C6D8CC',
  },
  premiumBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    background: '#FFFFFF',
    color: '#173424',
    fontSize: 12.5,
    fontWeight: 700,
    padding: '8px 14px',
    borderRadius: 999,
  },
  mainCol: {
    position: 'relative',
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    height: '100%',
    overflow: 'hidden',
  },
  canvasHills: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    width: '100%',
    height: 90,
    pointerEvents: 'none',
    zIndex: 0,
  },
  canvasLeaves: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    pointerEvents: 'none',
    zIndex: 0,
  },
  header: {
    padding: '22px 26px 14px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  greeting: {
    margin: 0,
    fontSize: 23,
    fontWeight: 700,
    letterSpacing: '-0.025em',
    color: '#18181B',
  },
  tagline: {
    margin: '3px 0 0',
    fontSize: 12.5,
    color: 'var(--text-secondary)',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  searchWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 999,
    padding: '8px 10px 8px 14px',
    minWidth: 270,
    boxShadow: '0 2px 10px -4px rgba(0,0,0,0.04)',
  },
  searchInput: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontSize: 12.5,
    width: '100%',
    color: '#18181B',
  },
  kbd: {
    fontSize: 10.5,
    fontWeight: 600,
    color: '#6B7280',
    background: '#F4F1E8',
    border: '1px solid #E5E0D3',
    borderRadius: 6,
    padding: '2px 6px',
    whiteSpace: 'nowrap',
  },
  dropdown: {
    position: 'absolute',
    top: 'calc(100% + 8px)',
    left: 0,
    right: 0,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    borderRadius: 16,
    boxShadow: '0 18px 40px -12px rgba(24, 24, 27, 0.16)',
    padding: 6,
    zIndex: 60,
    maxHeight: 320,
    overflowY: 'auto',
  },
  dropdownItem: {
    display: 'block',
    padding: '9px 12px',
    borderRadius: 10,
  },
  dropdownEmpty: {
    padding: '10px 12px',
    fontSize: 12.5,
    color: 'var(--text-secondary)',
  },
  bellBtn: {
    position: 'relative',
    width: 38,
    height: 38,
    borderRadius: 999,
    background: '#FFFFFF',
    border: '1px solid var(--border-warm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 999,
    background: '#EF4444',
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    background: '#1E462B',
    color: '#FFFFFF',
    fontWeight: 700,
    fontSize: 14,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid #FFFFFF',
    boxShadow: '0 4px 12px rgba(27, 58, 41, 0.25)',
  },
  loginPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#1B3A29',
    color: '#FFFFFF',
    padding: '9px 16px',
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
  },
  content: {
    position: 'relative',
    zIndex: 1,
    padding: '4px 26px 26px',
    flex: 1,
    overflowY: 'auto',
  },
  mobileNav: {
    position: 'fixed',
    bottom: 12,
    left: 14,
    right: 14,
    background: 'rgba(255,255,255,0.95)',
    backdropFilter: 'blur(14px)',
    border: '1px solid var(--border-warm)',
    borderRadius: 22,
    padding: '8px 10px',
    display: 'flex',
    justifyContent: 'space-around',
    boxShadow: '0 12px 32px rgba(24, 24, 27, 0.12)',
    zIndex: 50,
  },
  mobileNavItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
  },
  mobileIconWrap: {
    padding: '6px 12px',
    borderRadius: 12,
  },
};
