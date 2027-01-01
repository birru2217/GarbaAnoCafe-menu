import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Clock,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';

const STEPS = ['pending', 'preparing', 'ready', 'served'];

export default function OrderTrackerBanner({
  usdRate = 125,
  onOpenCart,
  trackerOpen,
  setTrackerOpen,
}) {
  const {
    cartCount,
    cartTotalETB,
    activeOrderCode,
    setActiveOrderCode,
    formatPrice,
    getLocalizedText,
    t,
  } = useApp();

  const [lookupInput, setLookupInput] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['order-status', activeOrderCode],
    queryFn: async () => {
      const { data: res } = await apiClient.get(`/api/orders/${activeOrderCode}`);
      return res;
    },
    enabled: Boolean(activeOrderCode),
    refetchInterval: (query) => {
      const status = query.state.data?.order?.status;
      if (status === 'served' || status === 'cancelled') return false;
      return 3000;
    },
  });

  const order = data?.order;

  useEffect(() => {
    if (!order || order.status === 'served' || order.status === 'cancelled') {
      return undefined;
    }
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [order?.status, order?.acceptedAt, order?.readyAt]);

  const acceptedMs = order?.acceptedAt ? new Date(order.acceptedAt).getTime() : 0;
  const readyMs = order?.readyAt ? new Date(order.readyAt).getTime() : 0;
  const totalMs = Math.max(1000, readyMs - acceptedMs);
  const elapsedMs = Math.max(0, nowMs - acceptedMs);
  const progress =
    acceptedMs && readyMs > acceptedMs
      ? Math.min(100, (elapsedMs / totalMs) * 100)
      : 0;

  let effectiveStatus = order?.status;
  if (order?.status === 'preparing' || order?.status === 'ready') {
    if (acceptedMs && readyMs && progress >= 100) {
      effectiveStatus = 'served';
    } else if (order.status === 'preparing' && acceptedMs && readyMs && progress >= 50) {
      effectiveStatus = 'ready';
    }
  }

  const currentStepIndex = effectiveStatus ? STEPS.indexOf(effectiveStatus) : 0;

  const getStatusLabel = (status) => {
    switch (status) {
      case 'pending':
        return t.orderStatus.pending;
      case 'preparing':
        return t.orderStatus.preparing;
      case 'ready':
        return t.orderStatus.ready;
      case 'served':
        return t.orderStatus.served;
      case 'cancelled':
        return t.orderStatus.cancelled;
      default:
        return status;
    }
  };

  const handleLookup = (e) => {
    e.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (cleaned) {
      setActiveOrderCode(cleaned);
      setLookupInput('');
    }
  };

  // Floating Pill above bottom nav
  const pill =
    cartCount > 0 ? (
      <button
        type="button"
        onClick={onOpenCart}
        className="group relative w-full overflow-hidden rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#E6C665] to-[#B38F28] p-[1.5px] shadow-[0_12px_32px_rgba(212,175,55,0.42)] transition-transform active:scale-[0.98]"
      >
        <div className="relative flex items-center justify-between overflow-hidden rounded-[15px] bg-[#18130E]/90 px-4 py-3 backdrop-blur-md">
          {/* 3D Diagonal Light Shimmer Sweep */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer_3s_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent"
          />

          <div className="relative z-10 flex items-center gap-3">
            {/* 3D Floating Golden Coin Count Badge */}
            <span className="flex h-9 w-9 shrink-0 animate-[floatY_2.4s_ease-in-out_infinite] items-center justify-center rounded-full border-2 border-[#FFF8DC] bg-gradient-to-b from-[#FFF0B8] via-[#D4AF37] to-[#7A5A10] text-sm font-black text-[#1A1208] shadow-[0_4px_12px_rgba(0,0,0,0.45),inset_0_2px_4px_rgba(255,255,255,0.6)]">
              {cartCount}
            </span>

            <div className="flex items-center gap-1.5 text-[#F5E6C8]">
              <UtensilsCrossed className="h-4 w-4 text-[#D4AF37]" />
              <span className="text-sm font-bold tracking-wide">
                {t.cart.title}
              </span>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-2">
            <span className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 text-xs font-extrabold text-[#F3DC8A] shadow-inner">
              {formatPrice(cartTotalETB, usdRate)}
            </span>
            <ArrowRight className="h-4 w-4 text-[#F3DC8A] transition-transform duration-300 group-hover:translate-x-0.5" />
          </div>
        </div>
      </button>
    ) : activeOrderCode ? (
      <button
        type="button"
        onClick={() => setTrackerOpen(true)}
        className="flex w-full items-center justify-between rounded-2xl border border-garba-lightGold/40 bg-garba-lightCard/95 px-4 py-2.5 shadow-luxury backdrop-blur-md transition active:scale-[0.99] dark:border-garba-darkGold/40 dark:bg-garba-darkCard/95 dark:shadow-luxury-dark"
      >
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            {effectiveStatus !== 'served' && effectiveStatus !== 'cancelled' && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-garba-lightGold opacity-75" />
            )}
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-garba-lightGold dark:bg-garba-darkGold" />
          </span>
          <div className="text-left">
            <p className="text-xs font-bold text-garba-lightGold dark:text-garba-darkGold">
              {activeOrderCode}
            </p>
            <p className="text-[11px] opacity-80">
              {order ? getStatusLabel(effectiveStatus) : t.orderStatus.title}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-garba-lightGold/15 px-2.5 py-1 text-[11px] font-semibold text-garba-lightGold dark:bg-garba-darkGold/15 dark:text-garba-darkGold">
          {t.nav.orders}
        </span>
      </button>
    ) : null;

  return (
    <>
      {pill}

      {/* Live Order Tracker Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {trackerOpen && (
              <div className="fixed inset-0 z-50 mx-auto flex max-w-[430px] items-end justify-center">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setTrackerOpen(false)}
                  className="fixed inset-0 bg-black/60 backdrop-blur-xs"
                />

                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="relative z-10 flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-[2rem] border-t border-garba-lightGold/25 bg-garba-lightBg text-garba-lightText shadow-2xl dark:border-garba-darkGold/25 dark:bg-garba-darkBg dark:text-garba-darkText"
                >
                  <div className="flex shrink-0 items-center justify-between border-b border-garba-lightGold/15 px-5 py-4 dark:border-garba-darkGold/15">
                    <div className="flex items-center gap-2">
                      <ChefHat className="h-5 w-5 text-garba-lightGold dark:text-garba-darkGold" />
                      <h2 className="font-serif text-lg font-bold">
                        {t.orderStatus.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTrackerOpen(false)}
                      className="rounded-full p-1.5 opacity-70 hover:opacity-100"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 pb-32">
                {order ? (
                  <>
                    <div className="flex items-center justify-between rounded-2xl border border-garba-lightGold/25 bg-garba-lightCard p-4 dark:border-garba-darkGold/25 dark:bg-garba-darkCard">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider opacity-60">
                          {t.orderStatus.code}
                        </p>
                        <p className="font-serif text-2xl font-bold text-garba-lightGold dark:text-garba-darkGold">
                          {order.orderCode}
                        </p>
                        <p className="mt-0.5 text-xs opacity-70">
                          {t.tableLabel}: {order.tableNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => refetch()}
                        className="flex items-center gap-1.5 rounded-xl border border-garba-lightGold/30 px-3 py-1.5 text-xs font-semibold"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
                        />
                        {t.orderStatus.refresh}
                      </button>
                    </div>

                    {/* Calm Luxury Reassurance Header */}
                    {effectiveStatus !== 'cancelled' && effectiveStatus !== 'served' && (
                      <div className="rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#241A12]/90 via-[#1C140E]/85 to-[#14100D]/90 px-4 py-3.5 text-[#FAF8F5] shadow-[0_8px_24px_rgba(212,175,55,0.12)]">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 text-[11px] font-semibold text-[#F3DC8A]">
                          <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
                          {t.orderStatus.handcraftedBadge}
                        </span>
                        <p className="mt-2 text-xs leading-relaxed text-[#FAF8F5]/80">
                          {t.orderStatus.soothingSubtitle}
                        </p>
                      </div>
                    )}

                    {/* Progress Steps */}
                    {effectiveStatus === 'cancelled' ? (
                      <div className="rounded-2xl bg-rose-500/15 p-4 text-center text-sm font-bold text-rose-600 dark:text-rose-400">
                        {t.orderStatus.cancelled}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {STEPS.map((step, idx) => {
                          const isCompleted =
                            effectiveStatus === 'served' || idx < currentStepIndex;
                          const isCurrent =
                            effectiveStatus !== 'served' && idx === currentStepIndex;
                          const Icon =
                            step === 'pending'
                              ? isCompleted
                                ? CheckCircle2
                                : Clock
                              : step === 'preparing'
                              ? ChefHat
                              : step === 'ready'
                              ? Sparkles
                              : CheckCircle2;

                          const label =
                            step === 'pending' && isCompleted
                              ? t.orderStatus.confirmed
                              : getStatusLabel(step);

                          if (isCurrent) {
                            return (
                              <div
                                key={step}
                                className="relative overflow-hidden rounded-2xl p-[1.5px] shadow-[0_0_22px_rgba(212,175,55,0.28)]"
                              >
                                {/* 3D Orbiting Golden Perimeter Beam */}
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-[-150%] animate-[spin_3.2s_linear_infinite]"
                                  style={{
                                    background:
                                      'conic-gradient(from 0deg, transparent 0deg 260deg, rgba(212,175,55,0.45) 290deg, #FDE68A 325deg, #D4AF37 348deg, transparent 360deg)',
                                  }}
                                />

                                {/* Inner Active Step Card */}
                                <div className="relative flex items-center justify-between gap-3 rounded-[15px] bg-[#1D150F] px-4 py-3.5 text-[#F5E6C8] shadow-[inset_0_0_20px_rgba(212,175,55,0.14)]">
                                  <div className="flex items-center gap-3">
                                    <Icon className="h-5 w-5 animate-pulse text-[#F3DC8A]" />
                                    <span className="text-sm font-semibold tracking-wide text-[#F3DC8A]">
                                      {label}
                                    </span>
                                  </div>
                                  <Sparkles className="h-4 w-4 animate-pulse text-[#D4AF37]/80" />
                                </div>
                              </div>
                            );
                          }

                          if (isCompleted) {
                            return (
                              <div
                                key={step}
                                className="flex items-center gap-3 rounded-2xl border border-emerald-500/50 bg-emerald-950/85 px-4 py-3 text-emerald-400 dark:bg-emerald-950/60"
                              >
                                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                                <span className="text-sm font-semibold">{label}</span>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={step}
                              className="flex items-center gap-3 rounded-2xl border border-garba-lightGold/15 px-4 py-3 opacity-50"
                            >
                              <Icon className="h-5 w-5 shrink-0" />
                              <span className="text-sm font-semibold">{label}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Items Summary */}
                    <div className="rounded-2xl border border-garba-lightGold/20 bg-garba-lightCard p-4 dark:border-garba-darkGold/20 dark:bg-garba-darkCard">
                      <div className="space-y-2">
                        {order.items.map((it, i) => (
                          <div key={i} className="flex justify-between text-xs">
                            <span>
                              {it.quantity}x {getLocalizedText(it.nameSnapshot)}
                            </span>
                            <span className="font-semibold">
                              {formatPrice(it.subtotalETB, usdRate)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex justify-between border-t border-garba-lightGold/15 pt-2 text-sm font-bold">
                        <span>{t.cart.total}</span>
                        <span className="text-garba-lightGold dark:text-garba-darkGold">
                          {formatPrice(order.totalETB, usdRate)}
                        </span>
                      </div>
                    </div>

                    {(effectiveStatus === 'served' || effectiveStatus === 'cancelled') && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveOrderCode('');
                          setTrackerOpen(false);
                        }}
                        className="w-full rounded-2xl border border-garba-lightGold/30 py-2.5 text-xs font-semibold opacity-80 hover:opacity-100"
                      >
                        {t.cart.clear}
                      </button>
                    )}
                  </>
                ) : (
                  <div className="space-y-3 py-4 text-center">
                    <ShoppingBag className="mx-auto h-10 w-10 text-garba-lightGold/60" />
                    <p className="text-sm opacity-75">{t.orderStatus.noActiveOrder}</p>
                    <form onSubmit={handleLookup} className="flex gap-2 pt-2">
                      <input
                        type="text"
                        value={lookupInput}
                        onChange={(e) => setLookupInput(e.target.value)}
                        placeholder={t.orderStatus.lookupPlaceholder}
                        className="flex-1 rounded-xl border border-garba-lightGold/25 bg-garba-lightCard px-3 py-2 text-sm outline-none dark:border-garba-darkGold/25 dark:bg-garba-darkCard"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-garba-lightGold px-4 py-2 text-xs font-bold text-white dark:bg-garba-darkGold dark:text-garba-darkBg"
                      >
                        {t.orderStatus.lookupBtn}
                      </button>
                    </form>
                  </div>
                )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
