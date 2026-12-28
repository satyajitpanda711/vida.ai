'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Home,
  LogIn,
  PanelLeftClose,
  PanelLeftOpen,
  ScanBarcode,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

const PRIMARY_NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home, showOnMobile: true },
  { href: '/tracker', label: 'Journal', icon: BookOpen, showOnMobile: true },
  { href: '/scan', label: 'Analyze', icon: Sparkles, isPrimaryAction: true, showOnMobile: true },
  { href: '/recipes', label: 'Recipes', icon: ChefHat, showOnMobile: false },
  { href: '/reports', label: 'Insights', icon: BarChart3, showOnMobile: true },
  { href: '/profile', label: 'Profile', icon: User, showOnMobile: true },
];

const SECONDARY_NAV_ITEMS = [
  { href: '/planner', label: 'Meal Planner', icon: CalendarDays },
  { href: '/assistant', label: 'AI Companion', icon: Bot },
  { href: '/compare', label: 'Compare', icon: ArrowLeftRight },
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
  const { user, loading, sidebarCollapsed, toggleSidebar } = useAuth();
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
  const isSecondaryRouteActive = SECONDARY_NAV_ITEMS.some((item) =>
    pathname.startsWith(item.href)
  );
  const [moreOpen, setMoreOpen] = useState(isSecondaryRouteActive);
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
    setShowDropdown(false);
    if (/^\d{4,14}$/.test(cleaned)) {
      router.push(`/product/${encodeURIComponent(cleaned)}`);
    } else {
      router.push(`/scan?q=${encodeURIComponent(cleaned)}`);
    }
  }

  return (
    <div className="vida-app-wrapper" style={shellStyles.wrapper}>
      <div className="vida-app-frame" style={shellStyles.frame}>
        {/* Editorial Left Sidebar (Desktop) */}
        <aside
          className="vida-desktop-only"
          style={{
            ...shellStyles.sidebar,
            width: sidebarCollapsed ? 68 : 236,
            padding: sidebarCollapsed ? '20px 10px' : '24px 16px',
          }}
        >
          <div>
            <div
              style={{
                ...shellStyles.brandRow,
                justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                flexDirection: sidebarCollapsed ? 'column' : 'row',
                gap: sidebarCollapsed ? 10 : 8,
              }}
            >
              <Link href="/" style={shellStyles.brand} title="Vida.ai">
                <span style={shellStyles.brandMark} aria-hidden="true">
                  V
                </span>
                {!sidebarCollapsed && (
                  <div>
                    <div style={shellStyles.brandText}>Vida.ai</div>
                    <div style={shellStyles.brandSub}>Food Intelligence</div>
                  </div>
                )}
              </Link>
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                style={shellStyles.collapseBtn}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
              </button>
            </div>

            {/* Central Analyze Action */}
            <Link
              href="/scan"
              title="Analyze Food"
              style={{
                ...shellStyles.analyzeCta,
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                padding: sidebarCollapsed ? '12px 0' : '12px 14px',
              }}
            >
              <ScanBarcode size={16} />
              {!sidebarCollapsed && <span style={{ flex: 1 }}>Analyze Food</span>}
              {!sidebarCollapsed && <ArrowUpRight size={15} />}
            </Link>

            {!sidebarCollapsed && <div style={shellStyles.sectionDivider}>NAVIGATION</div>}
            <nav style={shellStyles.nav} aria-label="Primary navigation">
              {PRIMARY_NAV_ITEMS.filter((i) => !i.isPrimaryAction).map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    style={{
                      ...shellStyles.navLink,
                      justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                      padding: sidebarCollapsed ? '10px 0' : '10px 12px',
                      background: isActive ? '#111111' : 'transparent',
                      color: isActive ? '#FFFFFF' : '#111111',
                      borderColor: isActive ? '#111111' : 'transparent',
                    }}
                  >
                    <Icon
                      size={17}
                      strokeWidth={1.75}
                      color={isActive ? '#FFFFFF' : '#6E6E6B'}
                    />
                    {!sidebarCollapsed && <span style={{ flex: 1 }}>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>

            {!sidebarCollapsed ? (
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                style={{
                  ...shellStyles.sectionDivider,
                  background: 'transparent',
                  border: 'none',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  paddingRight: 4,
                }}
                aria-expanded={moreOpen}
              >
                <span>MORE TOOLS</span>
                {moreOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>
            ) : (
              <div style={shellStyles.collapsedDivider} />
            )}
            {(moreOpen || isSecondaryRouteActive || sidebarCollapsed) && (
              <nav style={shellStyles.nav} aria-label="Secondary tools">
                {SECONDARY_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.label}
                      style={{
                        ...shellStyles.navLink,
                        justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                        padding: sidebarCollapsed ? '10px 0' : '10px 12px',
                        background: isActive ? '#F5F5F3' : 'transparent',
                        color: isActive ? '#111111' : '#6E6E6B',
                        borderColor: isActive ? '#D4D4D0' : 'transparent',
                        fontSize: 13,
                      }}
                    >
                      <Icon
                        size={16}
                        strokeWidth={1.75}
                        color={isActive ? '#111111' : '#6E6E6B'}
                      />
                      {!sidebarCollapsed && <span style={{ flex: 1 }}>{item.label}</span>}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Editorial Olive Footnote */}
          {!sidebarCollapsed && (
            <div style={shellStyles.sidebarNote}>
              <div style={shellStyles.sidebarNoteLabel}>EVIDENCE-BACKED</div>
              <p style={shellStyles.sidebarNoteText}>
                Nutritional estimates pair serving assumptions with deterministic ingredient checks.
              </p>
            </div>
          )}
        </aside>

        {/* Main Content Column */}
        <div style={shellStyles.mainCol}>
          {/* Sticky Mobile Header */}
          <header className="vida-mobile-only" style={shellStyles.mobileHeader}>
            <Link href="/scan" aria-label="Analyze food" style={{ color: '#111111' }}>
              <ScanBarcode size={20} strokeWidth={1.75} />
            </Link>
            <Link href="/" style={shellStyles.mobileBrand}>
              Vida.ai
            </Link>
            {!loading && user ? (
              <Link href="/profile" style={shellStyles.mobileAvatar} title={user.name}>
                {user.name.slice(0, 1).toUpperCase()}
              </Link>
            ) : (
              <Link href="/login" style={shellStyles.mobileSignIn}>
                Sign in
              </Link>
            )}
          </header>

          {/* Desktop Editorial Header */}
          <header className="vida-desktop-only" style={shellStyles.header}>
            <div>
              <h1 style={shellStyles.greeting}>
                {title ?? (user ? `Daily Food Intelligence — ${firstName}` : 'Daily Food Intelligence')}
              </h1>
              <p style={shellStyles.tagline}>
                {subtitle ?? 'Analyze what you eat, understand ingredients, and make better food choices.'}
              </p>
            </div>

            <div style={shellStyles.headerRight}>
              <div style={{ position: 'relative' }}>
                <form onSubmit={handleSearchSubmit} style={shellStyles.searchWrap}>
                  <Search size={15} color="#6E6E6B" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => {
                      if (liveResults.length > 0) setShowDropdown(true);
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchQuery(val);
                      const cleaned = val.trim();
                      if (cleaned.length < 2 || /^\d{4,14}$/.test(cleaned)) {
                        setLiveResults([]);
                        setLiveSearching(false);
                        setShowDropdown(false);
                      } else {
                        setShowDropdown(true);
                      }
                    }}
                    placeholder="Search food or barcode..."
                    style={shellStyles.searchInput}
                  />
                  <span className="font-mono-tabular" style={shellStyles.kbd}>
                    Ctrl K
                  </span>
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
                          <div style={{ fontWeight: 600, fontSize: 13, color: '#111111' }}>
                            {item.name}
                          </div>
                          <div style={{ fontSize: 12, color: '#6E6E6B' }}>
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

              {!loading && user ? (
                <Link href="/profile" style={shellStyles.avatarBtn} title={user.name}>
                  <span>{user.name.slice(0, 1).toUpperCase()}</span>
                </Link>
              ) : (
                <Link href="/login" style={shellStyles.loginPill}>
                  <LogIn size={14} />
                  <span>Sign In</span>
                </Link>
              )}
            </div>
          </header>

          {/* Page Body */}
          <main style={shellStyles.content}>{children}</main>
        </div>
      </div>

      {/* Fixed 5-Destination Mobile Bottom Nav */}
      <nav className="vida-mobile-only" aria-label="Primary navigation" style={shellStyles.mobileNav}>
        {PRIMARY_NAV_ITEMS.filter((item) => item.showOnMobile).map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

          if (item.isPrimaryAction) {
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                style={{
                  ...shellStyles.mobileNavItem,
                  background: isActive ? '#283D16' : '#66752A',
                  color: '#FFFFFF',
                }}
              >
                <ScanBarcode size={19} strokeWidth={1.75} color="#FFFFFF" />
                <span style={{ fontSize: 11, fontWeight: 600, color: '#FFFFFF' }}>
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              style={{
                ...shellStyles.mobileNavItem,
                color: isActive ? '#111111' : '#6E6E6B',
                borderTop: isActive ? '2px solid #111111' : '2px solid transparent',
              }}
            >
              <Icon
                size={19}
                strokeWidth={isActive ? 2 : 1.6}
                color={isActive ? '#111111' : '#6E6E6B'}
              />
              <span style={{ fontSize: 11, fontWeight: isActive ? 600 : 500 }}>
                {item.label}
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
    background: '#FFFFFF',
  },
  frame: {
    width: '100%',
    maxWidth: '100%',
    margin: 0,
    background: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    display: 'flex',
  },
  sidebar: {
    flexShrink: 0,
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    background: '#FFFFFF',
    borderRight: '1px solid #D4D4D0',
    transition: 'width 180ms cubic-bezier(0.2, 0, 0, 1), padding 180ms cubic-bezier(0.2, 0, 0, 1)',
    overflowY: 'auto',
    overflowX: 'hidden',
  },
  brandRow: {
    display: 'flex',
    alignItems: 'center',
    paddingBottom: 16,
    marginBottom: 16,
    borderBottom: '1px solid #D4D4D0',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  collapseBtn: {
    width: 30,
    height: 30,
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    color: '#111111',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    flexShrink: 0,
  },
  collapsedDivider: {
    height: 1,
    background: '#E8E8E5',
    margin: '10px 4px',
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
    borderRadius: 0,
  },
  brandText: {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: '-0.01em',
    color: '#111111',
    lineHeight: 1.1,
  },
  brandSub: {
    fontSize: 11,
    color: '#6E6E6B',
    marginTop: 2,
  },
  analyzeCta: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 14px',
    marginBottom: 16,
    borderRadius: 0,
    background: '#66752A',
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: 500,
    border: '1px solid #283D16',
    transition: 'background-color 120ms ease-out',
  },
  sectionDivider: {
    fontSize: 11,
    fontWeight: 500,
    letterSpacing: '0.06em',
    color: '#6E6E6B',
    padding: '12px 8px 6px',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  navLink: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    borderRadius: 0,
    border: '1px solid transparent',
    fontSize: 13.5,
    fontWeight: 500,
    transition: 'background-color 120ms ease-out, color 120ms ease-out',
  },
  sidebarNote: {
    background: '#F5F5F3',
    border: '1px solid #D4D4D0',
    padding: 14,
    marginTop: 24,
  },
  sidebarNoteLabel: {
    fontSize: 10.5,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#283D16',
    marginBottom: 4,
  },
  sidebarNoteText: {
    margin: 0,
    fontSize: 12,
    lineHeight: 1.45,
    color: '#6E6E6B',
  },
  mainCol: {
    flex: 1,
    minWidth: 0,
    height: '100vh',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    background: '#FFFFFF',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    padding: '20px 32px',
    borderBottom: '1px solid #D4D4D0',
    background: '#FFFFFF',
  },
  greeting: {
    margin: 0,
    fontSize: 24,
    fontWeight: 400,
    letterSpacing: '-0.02em',
    color: '#111111',
  },
  tagline: {
    margin: '4px 0 0',
    fontSize: 13.5,
    color: '#6E6E6B',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  searchWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    border: '1px solid #D4D4D0',
    background: '#F5F5F3',
    padding: '8px 12px',
    width: 280,
    borderRadius: 0,
  },
  searchInput: {
    flex: 1,
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontSize: 13,
    color: '#111111',
    minWidth: 0,
  },
  kbd: {
    fontSize: 11,
    color: '#6E6E6B',
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    padding: '2px 6px',
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 4,
    background: '#FFFFFF',
    border: '1px solid #111111',
    zIndex: 40,
  },
  dropdownEmpty: {
    padding: '12px 14px',
    fontSize: 13,
    color: '#6E6E6B',
  },
  dropdownItem: {
    display: 'block',
    padding: '10px 14px',
    borderBottom: '1px solid #E8E8E5',
  },
  avatarBtn: {
    width: 36,
    height: 36,
    background: '#111111',
    color: '#FFFFFF',
    display: 'grid',
    placeItems: 'center',
    fontSize: 14,
    fontWeight: 600,
    borderRadius: 0,
  },
  loginPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#111111',
    color: '#FFFFFF',
    padding: '9px 16px',
    fontSize: 13,
    fontWeight: 500,
    borderRadius: 0,
  },
  content: {
    flex: 1,
    padding: '24px 32px 32px',
  },
  mobileHeader: {
    position: 'sticky',
    top: 0,
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    background: '#FFFFFF',
    borderBottom: '1px solid #D4D4D0',
  },
  mobileBrand: {
    fontSize: 16,
    fontWeight: 600,
    color: '#111111',
    letterSpacing: '-0.01em',
  },
  mobileAvatar: {
    width: 30,
    height: 30,
    background: '#111111',
    color: '#FFFFFF',
    display: 'grid',
    placeItems: 'center',
    fontSize: 12.5,
    fontWeight: 600,
  },
  mobileSignIn: {
    fontSize: 12.5,
    fontWeight: 600,
    color: '#111111',
  },
  mobileNav: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 40,
    height: 64,
    background: '#FFFFFF',
    borderTop: '1px solid #D4D4D0',
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  },
  mobileNavItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    textDecoration: 'none',
  },
};
