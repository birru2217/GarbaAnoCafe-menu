import { useEffect } from 'react';
import { Heart, Home, Loader2, MessageSquareHeart, Moon, Sun, User } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import apiClient from '../../api/client.js';
import BrandLogo from '../common/BrandLogo.jsx';

const LANG_OPTIONS = [
  { code: 'en', label: 'EN' },
  { code: 'om', label: 'OM' },
  { code: 'am', label: 'አማ' },
];

export default function CustomerLayout({
  activeTab,
  onTabChange,
  logoUrl = '',
  floatingBar,
  children,
}) {
  const {
    theme,
    toggleTheme,
    lang,
    setLang,
    favorites,
    tableNumber,
    unreadRepliesCount,
    isOnline,
    isCheckingNetwork,
    checkConnectivity,
    t,
  } = useApp();

  // Track menu view once per browser session (delayed so it never competes with GET /api/menu)
  useEffect(() => {
    let timerId;
    try {
      if (sessionStorage.getItem('garba_menu_viewed')) return undefined;
      timerId = window.setTimeout(() => {
        try {
          sessionStorage.setItem('garba_menu_viewed', '1');
        } catch {
          // Ignore storage errors
        }
        apiClient.post('/api/menu/view').catch(() => {});
      }, 800);
    } catch {
      // Ignore storage errors
    }
    return () => {
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  const navItems = [
    { id: 'home', label: t.nav.menu, icon: Home },
    {
      id: 'favorites',
      label: t.nav.favorites,
      icon: Heart,
      badge: favorites.length > 0 ? favorites.length : null,
    },
    {
      id: 'feedback',
      label: t.nav.feedback,
      icon: MessageSquareHeart,
      badge: unreadRepliesCount > 0 ? unreadRepliesCount : null,
    },
    { id: 'profile', label: t.nav.profile, icon: User },
  ];

  return (
    <div
      className={`min-h-[100dvh] w-full overflow-x-hidden transition-colors ${
        theme === 'dark' ? 'bg-hexagon-dark' : 'bg-hexagon-light'
      }`}
    >
      <div className="relative mx-auto flex h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden border-x border-garba-lightGold/10 bg-transparent shadow-2xl dark:border-garba-darkGold/10">
        {/* Top App Header */}
        <header className="z-30 shrink-0 border-b border-garba-lightGold/15 bg-garba-lightBg/95 px-4 py-3 backdrop-blur-md dark:border-garba-darkGold/15 dark:bg-garba-darkBg/95">
          <div className="flex items-center justify-between gap-2">
            {/* Brand Logo + Name */}
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandLogo logoUrl={logoUrl} size="sm" />
              <div className="min-w-0">
                <h1 className="truncate font-serif text-base font-bold leading-tight">
                  {t.brandName}
                </h1>
                <p className="truncate text-[10px] font-medium uppercase tracking-wider text-garba-lightGold dark:text-garba-darkGold">
                  {t.brandSub}
                </p>
              </div>
            </div>

            {/* Right Controls: Table Badge, Lang Switcher, Theme Toggle */}
            <div className="flex shrink-0 items-center gap-1.5">
              {tableNumber && tableNumber !== 'Takeaway' && (
                <span className="rounded-full bg-garba-lightGold/15 px-2.5 py-1 text-[11px] font-semibold text-garba-lightGold dark:bg-garba-darkGold/15 dark:text-garba-darkGold">
                  #{tableNumber}
                </span>
              )}

              <div className="flex items-center rounded-full border border-garba-lightGold/25 bg-garba-lightCard/80 p-0.5 dark:border-garba-darkGold/25 dark:bg-garba-darkCard/80">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                      lang === opt.code
                        ? 'bg-garba-lightGold text-white dark:bg-garba-darkGold dark:text-garba-darkBg'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-garba-lightGold/25 bg-garba-lightCard/80 text-garba-lightText transition hover:border-garba-lightGold dark:border-garba-darkGold/25 dark:bg-garba-darkCard/80 dark:text-garba-darkText"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-garba-darkGold" />
                ) : (
                  <Moon className="h-4 w-4 text-garba-lightGold" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Sleek Non-Blocking Offline Mode Pill */}
        {!isOnline && (
          <div className="z-20 shrink-0 px-4 pt-2.5">
            <button
              type="button"
              onClick={() => checkConnectivity()}
              disabled={isCheckingNetwork}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/12 px-3.5 py-1.5 text-xs font-bold text-rose-600 shadow-sm backdrop-blur-md transition hover:bg-rose-500/20 active:scale-[0.99] disabled:opacity-75 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300"
            >
              {isCheckingNetwork ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-500 dark:text-rose-400" />
              ) : (
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                </span>
              )}
              <span>
                {isCheckingNetwork
                  ? t.checkingNetwork || t.offlineReconnectPill
                  : t.offlineReconnectPill}
              </span>
            </button>
          </div>
        )}

        {/* Main Scrollable Content */}
        <main className="flex-1 overflow-y-auto overscroll-y-auto px-4 pt-4 pb-28">
          {children}
        </main>

        {/* Floating Order / Tracker Pill (above bottom nav) */}
        {floatingBar && (
          <div className="pointer-events-none absolute inset-x-3 bottom-[92px] z-30">
            <div className="pointer-events-auto">{floatingBar}</div>
          </div>
        )}

        {/* Floating Glassmorphic Bottom Navigation Pill */}
        <nav
          aria-label="Primary navigation"
          className="absolute inset-x-3 bottom-3 z-40"
        >
          <div className="grid grid-cols-4 items-center rounded-full border border-garba-lightGold/25 bg-garba-lightCard/85 p-1.5 shadow-luxury backdrop-blur-xl dark:border-garba-darkGold/25 dark:bg-garba-darkCard/85 dark:shadow-luxury-dark">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-semibold transition-all ${
                    isActive
                      ? 'bg-garba-lightGold text-white shadow-sm dark:bg-garba-darkGold dark:text-garba-darkBg'
                      : 'text-garba-lightText/70 hover:text-garba-lightText dark:text-garba-darkText/70 dark:hover:text-garba-darkText'
                  }`}
                >
                  <div className="relative">
                    <Icon className="h-4 w-4" />
                    {item.badge && (
                      <span
                        className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                          isActive
                            ? 'bg-white text-garba-lightGold dark:bg-garba-darkBg dark:text-garba-darkGold'
                            : 'bg-garba-lightGold text-white dark:bg-garba-darkGold dark:text-garba-darkBg'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
