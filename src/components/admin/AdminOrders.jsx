import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  XCircle,
  Zap,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import BrandLogo from '../common/BrandLogo.jsx';

const PREP_PRESETS = [5, 10, 15, 20, 30];

function getDefaultPrepMinutes(order) {
  const maxDishPrep = (order?.items || []).reduce((max, it) => {
    const mins = Number(it?.menuItemId?.prepTimeMinutes || 0);
    return mins > max ? mins : max;
  }, 0);
  if (!maxDishPrep) return 15;
  return PREP_PRESETS.reduce((prev, curr) =>
    Math.abs(curr - maxDishPrep) < Math.abs(prev - maxDishPrep) ? curr : prev
  );
}

function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

const FILTER_PILLS = [
  { id: 'kitchen_active', labelKey: 'active' },
  { id: 'ready', labelKey: 'ready' },
  { id: 'history', labelKey: 'done' },
];

export default function AdminOrders({ logoUrl = '', onNotify }) {
  const { t, getLocalizedText } = useApp();
  const to = t.adminOrders || {};
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('kitchen_active');
  const [selectedPrepByOrder, setSelectedPrepByOrder] = useState({});
  const [customEditOpenByOrder, setCustomEditOpenByOrder] = useState({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: async () => {
      const { data: res } = await apiClient.get('/api/admin/orders');
      return res;
    },
    refetchInterval: 2000,
    refetchIntervalInBackground: true,
    staleTime: 0,
  });

  const orders = data?.orders || [];

  useEffect(() => {
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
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
  }, [orders]);

  const acceptMutation = useMutation({
    mutationFn: async ({ id, prepMinutes }) => {
      const { data: res } = await apiClient.patch(
        `/api/admin/orders/${id}/accept`,
        { prepMinutes }
      );
      return res;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      const code = res?.order?.orderCode || 'Order';
      const mins = res?.order?.estimatedPrepMinutes || 15;
      onNotify?.(`⚡ ${code} ${to.acceptedToast || 'accepted & cooking'} (${mins}${to.min || 'm'})`);
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }) => {
      const { data: res } = await apiClient.patch(
        `/api/admin/orders/${id}/status`,
        { status }
      );
      return res;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      const code = res?.order?.orderCode || 'Order';
      const rawStatus = res?.order?.status || 'updated';
      const st = to.statuses?.[rawStatus] || rawStatus;
      onNotify?.(`✅ ${code} ${to.markedToast || 'marked'} ${st}`);
    },
  });

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'kitchen_active') {
      return orders.filter(
        (o) => o.status === 'pending' || o.status === 'preparing'
      );
    }
    if (statusFilter === 'ready') {
      return orders.filter((o) => o.status === 'ready');
    }
    return orders.filter(
      (o) => o.status === 'served' || o.status === 'cancelled'
    );
  }, [orders, statusFilter]);

  const counts = useMemo(() => {
    let kitchen_active = 0;
    let ready = 0;
    let history = 0;
    for (const o of orders) {
      if (o.status === 'pending' || o.status === 'preparing') kitchen_active += 1;
      else if (o.status === 'ready') ready += 1;
      else if (o.status === 'served' || o.status === 'cancelled') history += 1;
    }
    return { kitchen_active, ready, history };
  }, [orders]);

  return (
    <div className="space-y-5">
      {/* Headline */}
      <div>
        <h2 className="font-serif text-2xl font-black tracking-tight text-[#1A120B] dark:text-[#FAF8F5] drop-shadow-none dark:drop-shadow-[0_2px_10px_rgba(212,175,55,0.2)] sm:text-3xl">
          {to.title || 'Live Table QR Orders'}
        </h2>
        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#5C4530] dark:text-[#C5A880]">
          {to.subtitle || '⚡ Live kitchen & bar sync • Every 2s'}
        </p>
      </div>

      {/* Zero-Scroll 3-Column Filter Grid */}
      <div className="my-3 grid grid-cols-3 gap-2">
        {FILTER_PILLS.map((pill) => {
          const active = statusFilter === pill.id;
          const count = counts[pill.id] ?? 0;

          let badgeClasses = 'bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#F3DC8A]';
          if (pill.id === 'kitchen_active') {
            badgeClasses = active
              ? 'bg-[#12100E]/20 text-[#12100E]'
              : 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300 border border-amber-500/35 dark:border-amber-400/40';
          } else if (pill.id === 'ready') {
            badgeClasses = active
              ? 'bg-[#12100E]/20 text-[#12100E]'
              : 'bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-500/35 dark:border-emerald-400/40';
          } else {
            badgeClasses = active
              ? 'bg-[#12100E]/20 text-[#12100E]'
              : 'bg-[#D4AF37]/15 text-[#4A3525] dark:bg-white/10 dark:text-[#DBC4A1]';
          }

          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs transition active:scale-95 ${
                active
                  ? 'border-[#FFF8DC]/40 bg-gradient-to-r from-[#D4AF37] to-[#B38F28] font-black text-[#12100E] shadow-md shadow-[#D4AF37]/25'
                  : 'bg-white/80 dark:bg-[#1C140E]/85 border-[#D4AF37]/30 text-[#4A3525] dark:text-[#DBC4A1] font-semibold hover:border-[#D4AF37]/60'
              }`}
            >
              <span className="truncate whitespace-nowrap">{to[pill.labelKey] || pill.labelKey}</span>
              <span
                className={`flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold ${badgeClasses}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-2xl border border-[#D4AF37]/20 bg-white/80 dark:bg-[#1A140E]/80"
            />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="relative my-4 overflow-hidden rounded-3xl p-[2px] shadow-[0_12px_35px_rgba(180,140,50,0.15)] dark:shadow-[0_18px_45px_rgba(0,0,0,0.85),0_0_28px_rgba(212,175,55,0.22)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[100%] animate-[spin_5s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0%,transparent_70%,#D4AF37_85%,#FFF0B8_95%,transparent_100%)]"
          />
          <motion.div
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="relative z-10 rounded-[22px] border border-[#D4AF37]/35 bg-[#FFFFFF] p-8 text-center shadow-md backdrop-blur-xl dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#D4AF37]/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-emerald-500/10 blur-2xl"
            />

            <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 animate-[spin_5s_linear_infinite] rounded-full border-2 border-dashed border-[#D4AF37]/65"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute h-[88px] w-[88px] animate-[spin_3s_linear_infinite_reverse] rounded-full border-2 border-t-[#FDE68A] border-r-transparent border-b-[#C89B3C] border-l-transparent"
              />
              <BrandLogo
                logoUrl={logoUrl}
                size="lg"
                className="h-16 w-16 shadow-[0_0_22px_rgba(212,175,55,0.35)]"
              />
              <span className="absolute bottom-3 right-3 flex h-6 w-6 items-center justify-center rounded-full border border-[#100C08] bg-emerald-500 text-[#12100E] shadow-md">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
            </div>

            <h3 className="mt-5 font-serif text-xl font-black text-[#1A120B] drop-shadow-none dark:text-[#FDE68A] dark:drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-2xl">
              {to.allCaughtUpTitle || 'All Caught Up! Kitchen is Ready'}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#5C4530] dark:text-[#E2C799] sm:text-sm">
              {to.allCaughtUpSub ||
                'Incoming table QR orders will chime with instant sound alerts every 2 seconds.'}
            </p>
          </motion.div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredOrders.map((order) => (
            <article
              key={order._id}
              className={`mb-3 flex flex-col justify-between rounded-2xl border bg-[#FFFFFF] p-3.5 text-[#1A120B] shadow-md transition-all dark:bg-[#19130D] dark:text-[#FAF8F5] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)] md:mb-0 ${
                order.status === 'pending'
                  ? 'border-[#D4AF37]/60 dark:border-[#D4AF37]/60'
                  : 'border-[#D4AF37]/35 dark:border-[#D4AF37]/35'
              }`}
            >
              <div>
                {/* Compact Header Row: Table Pill & Status Badge */}
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 text-xs font-bold text-[#1A120B] dark:bg-[#D4AF37]/20 dark:text-[#FAF8F5]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#8C6818] dark:text-[#D4AF37]" />
                    {order.tableNumber.toLowerCase() === 'takeaway'
                      ? to.takeaway || 'TAKEAWAY'
                      : `${to.tablePrefix || 'TABLE #'}${order.tableNumber}`}
                  </span>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      order.status === 'pending'
                        ? 'border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-300'
                        : order.status === 'preparing'
                        ? 'border border-blue-500/40 bg-blue-500/15 text-blue-800 dark:border-blue-400/40 dark:text-blue-300'
                        : order.status === 'ready'
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
                        : order.status === 'served'
                        ? 'border border-stone-300 bg-stone-100 text-stone-700 dark:border-[#D4AF37]/25 dark:bg-[#261D15] dark:text-[#E2C799]'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {to.statuses?.[order.status] || order.status}
                  </span>
                </div>

                {/* Sub-header: Order Code & Time */}
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#5C4530] dark:text-[#C5A880]">
                  <span className="font-mono font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                    {order.orderCode}
                  </span>
                  <span>•</span>
                  <span>
                    {new Date(order.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                {/* Compact Items List */}
                <ul className="mt-2 space-y-1 border-t border-[#D4AF37]/15 pt-2">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-2 text-xs leading-tight">
                      <div className="flex items-start gap-1.5">
                        <span className="inline-flex h-4 min-w-[20px] shrink-0 items-center justify-center rounded border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-1 text-[10px] font-extrabold text-[#8C6818] dark:text-[#D4AF37]">
                          {item.quantity}x
                        </span>
                        <div>
                          <span className="font-semibold text-[#1A120B] dark:text-[#FAF8F5]">
                            {getLocalizedText(item.nameSnapshot)}
                          </span>
                          {item.selectedAddOns?.length > 0 && (
                            <span className="ml-1 text-[11px] text-[#5C4530] dark:text-[#C5A880]">
                              (+{item.selectedAddOns.map((a) => getLocalizedText(a.name)).join(', ')})
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 whitespace-nowrap font-semibold text-[#8C6818] dark:text-[#F3DC8A]">
                        {Math.round(item.subtotalETB)} ETB
                      </span>
                    </li>
                  ))}
                </ul>

                {order.customerNote && (
                  <div className="mt-2 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-200">
                    {to.notePrefix || 'Note:'} {order.customerNote}
                  </div>
                )}

                {/* Compact Timer Bar with 50% Ready & 75% Urgent Red Alert */}
                {(order.status === 'preparing' || order.status === 'ready') &&
                  order.acceptedAt &&
                  order.readyAt && (() => {
                    const acceptedMs = new Date(order.acceptedAt).getTime();
                    const readyMs = new Date(order.readyAt).getTime();
                    const totalMs = Math.max(1000, readyMs - acceptedMs);
                    const elapsedMs = Math.max(0, nowMs - acceptedMs);
                    const remainingMs = Math.max(0, readyMs - nowMs);
                    const progress =
                      order.status === 'ready' && remainingMs === 0
                        ? 100
                        : Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100));
                    const pct = Math.round(progress);
                    const isUrgent = order.status === 'preparing' && progress >= 75;
                    const stageLabel =
                      order.status === 'ready'
                        ? to.readyForPickup || '✨ Ready for Pickup'
                        : isUrgent
                        ? to.deliverNow || '🔴 Deliver Now!'
                        : progress >= 50
                        ? to.customerSeesReady || 'Customer sees: Ready'
                        : to.cooking || 'Cooking';

                    return (
                      <div
                        className={`my-2 space-y-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                          isUrgent
                            ? 'animate-pulse border-2 border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/85 dark:text-rose-200 dark:shadow-[0_0_20px_rgba(244,63,94,0.4)]'
                            : 'border border-[#D4AF37]/25 bg-[#FAF5EB] text-[#8C6818] dark:bg-[#241A12]/80 dark:text-[#F3DC8A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="shrink-0 font-bold">
                            {order.status === 'ready'
                              ? `${to.readyShort || '✨ Ready'} • ${formatRemaining(remainingMs)}`
                              : `⏳ ${formatRemaining(remainingMs)} • ${pct}%`}
                          </span>
                          <span
                            className={`truncate text-[11px] font-extrabold ${
                              isUrgent
                                ? 'text-rose-600 dark:text-rose-300'
                                : order.status === 'ready'
                                ? 'text-emerald-600 dark:text-emerald-300'
                                : 'text-[#5C4530] dark:text-[#C5A880]'
                            }`}
                          >
                            {stageLabel}
                          </span>
                        </div>
                        <div
                          className={`h-1.5 w-full overflow-hidden rounded-full ${
                            isUrgent
                              ? 'bg-rose-500/25'
                              : 'bg-[#D4AF37]/20 dark:bg-white/10'
                          }`}
                        >
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full transition-all duration-500 ${
                              isUrgent
                                ? 'bg-rose-500'
                                : order.status === 'ready'
                                ? 'bg-emerald-500'
                                : 'bg-gradient-to-r from-[#D4AF37] to-[#F3DC8A]'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })()}
              </div>

              {/* Compact Footer: Total + Side-by-Side Actions */}
              <div className="mt-1.5 border-t border-[#D4AF37]/15 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4530] dark:text-[#C5A880]">
                    {to.total || 'Total'}
                  </span>
                  <span className="whitespace-nowrap font-serif text-base font-black tracking-tight text-[#B38515] dark:text-[#FDE68A]">
                    {Math.round(order.totalETB).toLocaleString()} ETB
                  </span>
                </div>

                {order.status === 'pending' && (() => {
                  const selectedMinutes =
                    selectedPrepByOrder[order._id] ?? getDefaultPrepMinutes(order);
                  const isCustomOpen = Boolean(customEditOpenByOrder[order._id]);

                  return (
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {PREP_PRESETS.map((mins) => {
                          const active = selectedMinutes === mins;
                          return (
                            <button
                              key={mins}
                              type="button"
                              onClick={() =>
                                setSelectedPrepByOrder((prev) => ({
                                  ...prev,
                                  [order._id]: mins,
                                }))
                              }
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                                active
                                  ? 'border-[#D4AF37] bg-[#D4AF37]/25 text-[#1A120B] dark:text-[#F3DC8A]'
                                  : 'border-[#D4AF37]/25 bg-white/80 text-[#4A3525] hover:border-[#D4AF37]/50 dark:border-[#D4AF37]/20 dark:bg-white/5 dark:text-[#FAF8F5]/75'
                              }`}
                            >
                              {mins}m
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() =>
                            setCustomEditOpenByOrder((prev) => ({
                              ...prev,
                              [order._id]: !prev[order._id],
                            }))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                            isCustomOpen || !PREP_PRESETS.includes(selectedMinutes)
                              ? 'border-[#D4AF37] bg-[#D4AF37]/25 text-[#1A120B] dark:text-[#F3DC8A]'
                              : 'border-[#D4AF37]/25 bg-white/80 text-[#4A3525] hover:border-[#D4AF37]/50 dark:border-[#D4AF37]/20 dark:bg-white/5 dark:text-[#FAF8F5]/75'
                          }`}
                        >
                          <Pencil className="h-3 w-3" />
                          <span>{to.edit || 'Edit'}</span>
                        </button>

                        {isCustomOpen && (
                          <div className="flex items-center gap-1 rounded-lg border border-[#D4AF37]/50 bg-[#FAF5EB] px-2 py-0.5 dark:bg-[#241A12]">
                            <input
                              type="number"
                              min={1}
                              max={120}
                              value={selectedMinutes}
                              onChange={(e) => {
                                const parsed = parseInt(e.target.value, 10);
                                if (!Number.isNaN(parsed)) {
                                  const clamped = Math.min(120, Math.max(1, parsed));
                                  setSelectedPrepByOrder((prev) => ({
                                    ...prev,
                                    [order._id]: clamped,
                                  }));
                                }
                              }}
                              aria-label="Custom preparation minutes"
                              className="w-12 bg-transparent text-center text-xs font-extrabold text-[#1A120B] outline-none dark:text-[#FDE68A]"
                            />
                            <span className="text-[10px] font-bold text-[#8C6818] dark:text-[#C5A880]">
                              {to.min || 'min'}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={acceptMutation.isPending}
                          onClick={() =>
                            acceptMutation.mutate({
                              id: order._id,
                              prepMinutes: selectedMinutes,
                            })
                          }
                          className="flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-2 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-95 disabled:opacity-60"
                        >
                          <Zap className="h-3.5 w-3.5 shrink-0" />
                          {to.accept || 'Accept'} ({selectedMinutes}m)
                        </button>
                        <button
                          type="button"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ id: order._id, status: 'cancelled' })
                          }
                          className="flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-rose-500/35 bg-rose-500/10 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20 active:scale-95 dark:text-rose-300"
                        >
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                          {to.cancel || 'Cancel'}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {order.status === 'preparing' && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({ id: order._id, status: 'served' })
                      }
                      className="flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 active:scale-95"
                    >
                      {to.markServed || 'Mark Served ✓'}
                    </button>
                    <button
                      type="button"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({ id: order._id, status: 'ready' })
                      }
                      className="flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#D4AF37]/35 bg-[#FAF5EB] py-2 text-xs font-semibold text-[#8C6818] transition hover:bg-[#F3E9D2] active:scale-95 dark:bg-[#261B12] dark:text-[#FDE68A] dark:hover:bg-[#332418]"
                    >
                      {to.readyNow || 'Ready Now ⚡'}
                    </button>
                  </div>
                )}

                {order.status === 'ready' && (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({ id: order._id, status: 'served' })
                    }
                    className="mt-2 flex w-full items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 active:scale-95"
                  >
                    {to.markServed || 'Mark Served ✓'}
                  </button>
                )}

                {(order.status === 'served' || order.status === 'cancelled') && (
                  <div className="mt-1.5 flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-[#5C4530] dark:text-[#C5A880]">
                    <Clock className="h-3 w-3" />
                    {to.completed || 'Completed'}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
