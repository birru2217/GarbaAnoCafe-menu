import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  ExternalLink,
  LogOut,
  MessageSquare,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import { playAdminAlertSound } from '../../utils/soundStorage.js';
import BrandLogo from '../common/BrandLogo.jsx';
import OfflineScreen from '../common/OfflineScreen.jsx';

const NAV_SECTIONS = [
  { id: 'orders', labelKey: 'orders', mobileKey: 'ordersShort', icon: Bell },
  { id: 'menu', labelKey: 'menuNav', mobileKey: 'menuShort', icon: UtensilsCrossed },
  { id: 'analytics', labelKey: 'analytics', mobileKey: 'analyticsShort', icon: BarChart3 },
  { id: 'feedback', labelKey: 'feedback', mobileKey: 'feedbackShort', icon: MessageSquare },
  { id: 'qr_settings', labelKey: 'settings', mobileKey: 'settingsShort', icon: Settings },
];

export default function AdminLayout({
  admin,
  logoUrl = '',
  activeSection,
  onSectionChange,
  onLogout,
  onOpenCustomerMenu,
  children,
}) {
  const { theme, toggleTheme, lang, setLang, isOnline, deviceId, t } = useApp();
  const tn = t.adminNav || {};
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [toastOrder, setToastOrder] = useState(null);
  const [quickToast, setQuickToast] = useState(null);

  const audioCtxRef = useRef(null);
  const seenPendingIdsRef = useRef(null);
  const toastTimerRef = useRef(null);
  const quickToastTimerRef = useRef(null);

  const showQuickToast = useCallback((message) => {
    setQuickToast({ id: Date.now(), message });
    if (quickToastTimerRef.current) clearTimeout(quickToastTimerRef.current);
    quickToastTimerRef.current = setTimeout(() => {
      setQuickToast(null);
    }, 2600);
  }, []);

  const ensureAudioContext = useCallback(async () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      try {
        await audioCtxRef.current.resume();
      } catch {
        // Will retry on next user gesture
      }
    }
    if (audioCtxRef.current.state === 'running') {
      setAudioUnlocked(true);
    }
    return audioCtxRef.current;
  }, []);

  // Auto-unlock Web Audio AudioContext on ANY first click/pointerdown/keydown in /admin
  useEffect(() => {
    const handleFirstGesture = () => {
      ensureAudioContext();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [ensureAudioContext]);

  const handleTestSound = useCallback(async () => {
    const ctx = await ensureAudioContext();
    setMuted(false);
    await playAdminAlertSound(ctx);
  }, [ensureAudioContext]);

  const handleManualRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update?.();
      }
    } catch {
      // Ignore SW update errors
    }
    try {
      await queryClient.invalidateQueries();
    } catch {
      // Ignore query invalidation errors
    }
    window.location.reload();
  }, [queryClient, refreshing]);

  const handleMainScroll = useCallback((e) => {
    const isAtTop = e.currentTarget.scrollTop <= 2;
    try {
      window.AndroidBridge?.setCanPullRefresh?.(isAtTop);
    } catch {
      // Ignore bridge errors outside Android APK
    }
  }, []);

  useEffect(() => {
    try {
      window.AndroidBridge?.setCanPullRefresh?.(true);
    } catch {
      // Ignore bridge errors
    }
  }, [activeSection]);

  // Fetch settings so Admin header always has the latest logoUrl
  const { data: settingsData } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await apiClient.get('/api/admin/settings')).data,
    staleTime: 60000,
  });

  const resolvedLogoUrl = settingsData?.settings?.logoUrl || logoUrl;

  // Global live order poller across all Admin tabs
  const { data: ordersData } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/admin/orders');
      return data;
    },
    refetchInterval: 2000,
    refetchIntervalInBackground: true,
    staleTime: 0,
  });

  const orders = ordersData?.orders || [];
  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'pending'),
    [orders]
  );
  const pendingCount = pendingOrders.length;

  // Sync launcher app icon badge count (Android APK ShortcutBadger + PWA Badging API)
  useEffect(() => {
    try {
      window.AndroidBridge?.updateAppBadge?.(pendingCount);
    } catch {
      // Ignore bridge errors
    }
    try {
      if (typeof navigator !== 'undefined') {
        if (pendingCount > 0 && typeof navigator.setAppBadge === 'function') {
          navigator.setAppBadge(pendingCount).catch(() => {});
        } else if (pendingCount === 0 && typeof navigator.clearAppBadge === 'function') {
          navigator.clearAppBadge().catch(() => {});
        }
      }
    } catch {
      // Ignore unsupported Badging API
    }
  }, [pendingCount]);

  // Expose FCM token sync bridge for Android APK WebView
  useEffect(() => {
    const syncFcmToken = async (token) => {
      const cleanToken = String(token || '').trim();
      if (!cleanToken) return;
      try {
        await apiClient.post('/api/admin/push/sync-token', {
          deviceId: deviceId || 'android-admin',
          platform: 'android',
          fcmToken: cleanToken,
        });
      } catch {
        // Will retry on next app launch / token refresh
      }
    };

    window.__garbaSyncFcmToken = syncFcmToken;

    try {
      const existingToken = window.AndroidBridge?.getFcmToken?.();
      if (existingToken) {
        syncFcmToken(existingToken);
      }
    } catch {
      // Ignore if not running inside Android WebView
    }

    return () => {
      if (window.__garbaSyncFcmToken === syncFcmToken) {
        delete window.__garbaSyncFcmToken;
      }
    };
  }, [deviceId]);

  // Detect newly arrived pending orders, show toast, and play chime
  useEffect(() => {
    const pendingIds = pendingOrders.map((o) => o._id);

    if (seenPendingIdsRef.current === null) {
      seenPendingIdsRef.current = new Set(pendingIds);
      return;
    }

    const newlyArrived = pendingOrders.filter(
      (o) => !seenPendingIdsRef.current.has(o._id)
    );

    seenPendingIdsRef.current = new Set(pendingIds);

    if (newlyArrived.length > 0) {
      const latest = newlyArrived[0];
      setToastOrder(latest);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToastOrder(null);
      }, 8000);

      if (!muted) {
        ensureAudioContext().then((ctx) => {
          playAdminAlertSound(ctx);
        });
      }
    }
  }, [pendingOrders, muted, ensureAudioContext]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (quickToastTimerRef.current) clearTimeout(quickToastTimerRef.current);
    };
  }, []);

  const soundProps = {
    muted,
    audioUnlocked,
    onToggleMute: () => setMuted((m) => !m),
    onTestSound: handleTestSound,
  };

  const renderedChildren =
    typeof children === 'function'
      ? children({ soundProps, onNotify: showQuickToast })
      : children;

  const toastTableLabel = toastOrder
    ? toastOrder.tableNumber?.toLowerCase() === 'takeaway'
      ? tn.takeaway || 'Takeaway'
      : `${tn.tablePrefix || 'Table #'}${toastOrder.tableNumber}`
    : '';

  return (
    <div
      className={`relative flex h-[100dvh] w-full flex-col overflow-hidden transition-colors duration-300 ${
        theme === 'dark'
          ? 'bg-[#12100E] bg-hexagon-dark text-[#FAF8F5]'
          : 'bg-[#FAF8F5] bg-hexagon-light text-[#1E1612]'
      }`}
    >
      <AnimatePresence>
        {!isOnline && <OfflineScreen />}
      </AnimatePresence>
      {/* USSD-Style Quick Processing Feedback Toast */}
      {quickToast && (
        <div
          key={quickToast.id}
          className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 md:bottom-5"
        >
          <div className="relative flex items-center gap-2 overflow-hidden rounded-full border border-[#D4AF37]/60 bg-[#1A140E]/95 px-4 py-2 text-xs font-bold text-[#F3DC8A] shadow-[0_8px_28px_rgba(0,0,0,0.65),0_0_16px_rgba(212,175,55,0.25)] backdrop-blur-md">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-[#D4AF37]/20 to-transparent"
            />
            <CheckCircle2 className="relative h-4 w-4 shrink-0 text-emerald-400" />
            <span className="relative whitespace-nowrap">{quickToast.message}</span>
          </div>
        </div>
      )}

      {/* Floating New Order Toast (visible on every Admin tab) */}
      {toastOrder && (
        <div className="fixed right-4 top-4 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-[#D4AF37]/50 bg-[#1A140E]/95 px-4 py-3 text-[#FAF8F5] shadow-2xl backdrop-blur-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-garba-lightGold text-white dark:bg-garba-darkGold dark:text-garba-darkBg">
            <Bell className="h-5 w-5 animate-bounce" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight">
              {tn.newOrderFrom || 'New Order from'} {toastTableLabel}!
            </p>
            <p className="mt-0.5 text-xs opacity-75">
              {toastOrder.orderCode} • {Math.round(toastOrder.totalETB)} ETB
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onSectionChange('orders');
              setToastOrder(null);
            }}
            className="shrink-0 whitespace-nowrap rounded-xl bg-garba-lightGold px-3 py-1.5 text-xs font-bold text-white hover:brightness-105 dark:bg-garba-darkGold dark:text-garba-darkBg"
          >
            {tn.view || 'View'}
          </button>
          <button
            type="button"
            onClick={() => setToastOrder(null)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded-lg p-1 opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col md:flex-row">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden w-64 shrink-0 flex-col border-r p-5 backdrop-blur-md transition-colors duration-300 md:flex ${
            theme === 'dark'
              ? 'border-[#D4AF37]/20 bg-[#16110B]/95 text-[#FAF8F5]'
              : 'border-[#D4AF37]/30 bg-[#FFFFFF]/95 text-[#1E1612]'
          }`}
        >
          <div className="flex items-center gap-3">
            <BrandLogo logoUrl={resolvedLogoUrl} size="md" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-lg font-bold leading-tight">
                  {tn.garbaAdmin || 'Garba Admin'}
                </h1>
                <span className="relative flex h-2 w-2" title="Live connection active">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              </div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-garba-lightGold dark:text-garba-darkGold">
                {tn.adminPortal || 'Admin Portal'}
              </p>
            </div>
          </div>

          <nav className="mt-8 flex-1 space-y-1.5">
            {NAV_SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.id;
              const showBadge = sec.id === 'orders' && pendingCount > 0;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onSectionChange(sec.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-garba-lightGold text-white shadow-sm dark:bg-garba-darkGold dark:text-garba-darkBg'
                      : 'opacity-75 hover:bg-garba-lightGold/10 hover:opacity-100'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{tn[sec.labelKey] || sec.labelKey}</span>
                  </span>
                  {showBadge && (
                    <span
                      className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                        active
                          ? 'bg-white text-garba-lightGold dark:bg-garba-darkBg dark:text-garba-darkGold'
                          : 'bg-garba-lightGold text-white dark:bg-garba-darkGold dark:text-garba-darkBg'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="space-y-2 border-t border-garba-lightGold/15 pt-4 dark:border-garba-darkGold/15">
            <div className="truncate px-2 text-xs opacity-70">
              {tn.signedInAs || 'Signed in as'}{' '}
              <span className="font-bold">{admin?.username || admin?.email}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  muted
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {muted ? tn.muted || 'Muted' : tn.soundOn || 'Sound On'}
              </button>
              <button
                type="button"
                onClick={handleTestSound}
                title="Test order bell chime"
                className="rounded-xl border border-garba-lightGold/25 px-2.5 py-2 text-xs font-semibold hover:bg-garba-lightGold/10"
              >
                {tn.test || 'Test'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenCustomerMenu}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-garba-lightGold/25 py-2 text-xs font-semibold hover:bg-garba-lightGold/10"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {tn.menu || 'Menu'}
              </button>
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing}
                aria-label="Refresh App"
                title="Refresh App & Live Orders"
                className="rounded-xl border border-garba-lightGold/25 p-2 transition active:scale-90 hover:bg-garba-lightGold/10 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="rounded-xl border border-garba-lightGold/25 p-2 hover:bg-garba-lightGold/10"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/10 py-2 text-xs font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              {tn.logout || 'Logout'}
            </button>
          </div>
        </aside>

        {/* Truly Fixed Mobile App Shell Header */}
        <header
          className={`z-30 flex h-14 shrink-0 items-center justify-between border-b px-3 backdrop-blur-md transition-colors duration-300 md:hidden ${
            theme === 'dark'
              ? 'border-[#D4AF37]/20 bg-[#140E0A]/95 text-[#FAF8F5]'
              : 'border-[#D4AF37]/30 bg-[#FFFFFF]/95 text-[#1E1612]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <BrandLogo logoUrl={resolvedLogoUrl} size="xs" />
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-serif text-sm font-bold sm:text-base">
                {tn.garbaAdmin || 'Garba Admin'}
              </span>
              <span className="relative flex h-2 w-2 shrink-0" title="Live connection active">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Compact Language Switcher Pill */}
            <div
              className={`flex items-center rounded-full border p-0.5 ${
                theme === 'dark'
                  ? 'border-[#D4AF37]/30 bg-[#1C140E]/90'
                  : 'border-[#D4AF37]/35 bg-[#FAF8F5]'
              }`}
            >
              {[
                { code: 'en', label: 'EN' },
                { code: 'om', label: 'OM' },
                { code: 'am', label: 'አማ' },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLang(opt.code)}
                  className={`rounded-full px-2 py-1 text-[10px] font-bold transition ${
                    lang === opt.code
                      ? 'bg-gradient-to-r from-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-sm'
                      : theme === 'dark'
                      ? 'text-[#CDB085] hover:text-[#FAF8F5]'
                      : 'text-[#6E5A47] hover:text-[#1E1612]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Instant Refresh Button */}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              aria-label="Refresh App"
              className={`flex items-center justify-center rounded-xl border border-[#D4AF37]/30 p-2 transition-all hover:border-[#D4AF37] active:scale-90 disabled:opacity-60 ${
                theme === 'dark'
                  ? 'bg-[#22170F]/60 text-[#FDE68A]'
                  : 'bg-[#FAF8F5] text-[#8C6818]'
              }`}
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className={`flex items-center justify-center rounded-xl border border-[#D4AF37]/30 p-2 transition-all hover:border-[#D4AF37] active:scale-90 ${
                theme === 'dark'
                  ? 'bg-[#22170F]/60 text-amber-300'
                  : 'bg-[#FAF8F5] text-amber-700'
              }`}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FDE68A]" />
              ) : (
                <Moon className="h-4 w-4 text-amber-700" />
              )}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main
          onScroll={handleMainScroll}
          className="relative z-10 flex-1 overflow-y-auto overscroll-y-auto bg-transparent px-3 py-3 pb-28 md:p-6 md:pb-8 lg:p-8"
        >
          {renderedChildren}
        </main>

        {/* Ultra-Compact Floating Glassmorphic Bottom Nav Pill (Mobile < md) */}
        <nav
          aria-label="Admin Mobile Navigation"
          className={`fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-[430px] items-center justify-around rounded-2xl border p-1.5 backdrop-blur-xl transition-colors duration-300 md:hidden ${
            theme === 'dark'
              ? 'border-[#D4AF37]/35 bg-[#18120C]/90 text-[#FAF8F5] shadow-[0_12px_36px_rgba(0,0,0,0.7),0_0_20px_rgba(212,175,55,0.2)]'
              : 'border-[#D4AF37]/30 bg-[#FFFFFF]/95 text-[#1E1612] shadow-[0_10px_30px_rgba(30,22,18,0.12),0_0_16px_rgba(212,175,55,0.15)]'
          }`}
        >
          {NAV_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            const showBadge = sec.id === 'orders' && pendingCount > 0;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSectionChange(sec.id)}
                className={
                  active
                    ? 'relative flex scale-105 flex-col items-center justify-center rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F28] px-2.5 py-1.5 font-bold text-[#12100E] shadow-md shadow-[#D4AF37]/30 transition-all'
                    : `relative flex flex-col items-center justify-center px-2 py-1 text-[10px] font-medium transition-colors ${
                        theme === 'dark'
                          ? 'text-[#A89880] hover:text-[#FAF8F5]'
                          : 'text-[#786552] hover:text-[#1E1612]'
                      }`
                }
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {showBadge && (
                    <span
                      className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-extrabold shadow-sm ${
                        active
                          ? 'bg-[#12100E] text-[#F3DC8A]'
                          : 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </div>
                <span className="mt-0.5 whitespace-nowrap text-[9.5px] leading-tight sm:text-[10px]">
                  {tn[sec.mobileKey] || sec.mobileKey}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
