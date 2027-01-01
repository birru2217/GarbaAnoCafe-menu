import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Coins,
  Eye,
  Flame,
  Loader2,
  ShoppingBag,
  Star,
  TrendingUp,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import { getTranslation } from '../../i18n/translations.js';

export default function AdminAnalytics({ onNotify }) {
  const { lang } = useApp();
  const t = getTranslation(lang).adminStats;
  const queryClient = useQueryClient();

  const [period, setPeriod] = useState('weekly'); // 'daily' | 'weekly' | 'monthly'
  const [activeCard, setActiveCard] = useState(null); // 'revenue' | 'profit' | 'orders' | 'qr' | 'stock' | 'rating' | null
  const [selectedBarIdx, setSelectedBarIdx] = useState(null);
  const [expenseInput, setExpenseInput] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-analytics', period],
    queryFn: async () => {
      const { data: res } = await apiClient.get(
        `/api/admin/analytics?period=${period}`
      );
      return res;
    },
    refetchInterval: 15000,
  });

  useEffect(() => {
    setSelectedBarIdx(null);
  }, [period]);

  useEffect(() => {
    if (activeCard === 'profit' && data) {
      setExpenseInput(String(data.todayExpenseETB ?? 0));
    }
  }, [activeCard, data]);

  const saveExpenseMutation = useMutation({
    mutationFn: async ({ date, expenseETB }) =>
      (await apiClient.put('/api/admin/analytics/expense', { date, expenseETB }))
        .data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      onNotify?.(t.modals.expenseSaved);
      setActiveCard(null);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-[#D4AF37]/20 bg-white/80 dark:bg-[#1A140E]/80"
            />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-3xl border border-[#D4AF37]/20 bg-white/80 dark:bg-[#1A140E]/80" />
      </div>
    );
  }

  const grossRevenue = Math.round(data?.grossRevenueETB || 0);
  const expense = Math.round(data?.expenseETB || 0);
  const netProfit = Math.round(data?.netProfitETB || 0);
  const activeOrders =
    (data?.pendingOrders || 0) +
    (data?.preparingOrders || 0) +
    (data?.readyOrders || 0);

  const kpiCards = [
    {
      id: 'revenue',
      label: t.kpis.grossRevenue,
      value: `${grossRevenue.toLocaleString()} ETB`,
      sub: `${data?.totalOrders || 0} ${t.ordersLabel}`,
      icon: Coins,
      accent: 'text-[#1A120B] dark:text-[#FAF8F5]',
    },
    {
      id: 'profit',
      label: t.kpis.netProfit,
      value: `${netProfit.toLocaleString()} ETB`,
      sub: `${t.subLabels.expenses}: ${expense.toLocaleString()} ETB`,
      icon: TrendingUp,
      accent: netProfit >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300',
    },
    {
      id: 'orders',
      label: t.kpis.orders,
      value: `${data?.totalOrders || 0}`,
      sub: `${activeOrders} ${t.subLabels.active}`,
      icon: ShoppingBag,
      accent: 'text-[#1A120B] dark:text-[#FAF8F5]',
    },
    {
      id: 'qr',
      label: t.kpis.qrScans,
      value: (data?.qrViews || 0).toLocaleString(),
      sub: t.subLabels.scans,
      icon: Eye,
      accent: 'text-[#1A120B] dark:text-[#FAF8F5]',
    },
    {
      id: 'stock',
      label: t.kpis.menuStock,
      value: `${data?.inStockCount || 0} / ${data?.outOfStockCount || 0}`,
      sub: `${t.subLabels.inStock} · ${t.subLabels.out}`,
      icon: UtensilsCrossed,
      accent:
        (data?.outOfStockCount || 0) > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300',
    },
    {
      id: 'rating',
      label: t.kpis.guestRating,
      value: data?.avgRating ? `${data.avgRating} ★` : '—',
      sub: `${data?.totalFeedbacks || 0} ${t.subLabels.reviews}`,
      icon: Star,
      accent: 'text-[#1A120B] dark:text-[#FAF8F5]',
    },
  ];

  const chartSeries = data?.chartSeries || [];
  const maxRevenue = Math.max(
    1,
    ...chartSeries.map((pt) => Math.max(pt.revenueETB || 0, pt.profitETB || 0))
  );
  const activeBar =
    selectedBarIdx !== null && chartSeries[selectedBarIdx]
      ? chartSeries[selectedBarIdx]
      : chartSeries[chartSeries.length - 1] || null;

  const topItems = data?.topItems || [];
  const topTables = data?.topTables || [];

  return (
    <div className="space-y-4">
      {/* Header + Period Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-serif text-xl font-black tracking-tight text-[#1A120B] dark:text-[#FAF8F5] drop-shadow-none dark:drop-shadow-[0_2px_10px_rgba(212,175,55,0.2)] sm:text-2xl">
            {t.title}
          </h2>
          <p className="text-xs text-[#5C4530] dark:text-[#C5A880]">{t.subtitle}</p>
        </div>

        <div className="inline-flex rounded-2xl border border-[#D4AF37]/30 bg-white/80 p-1 dark:bg-[#1C140E]/85">
          {['daily', 'weekly', 'monthly'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-xl px-3 py-1.5 text-xs transition ${
                period === p
                  ? 'bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] font-bold text-[#12100E] shadow-sm'
                  : 'font-semibold text-[#4A3525] hover:text-[#1A120B] dark:text-[#DBC4A1] dark:hover:text-[#FAF8F5]'
              }`}
            >
              {t.periods[p]}
            </button>
          ))}
        </div>
      </div>

      {/* Compact 2-Column Interactive KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveCard(card.id)}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#D4AF37]/35 bg-[#FFFFFF] p-3.5 text-left shadow-md transition hover:border-[#D4AF37]/60 active:scale-95 dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E553D] dark:text-[#D4AF37]">
                  {card.label}
                </span>
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#FDE68A]">
                  <Icon className="h-3.5 w-3.5" />
                </div>
              </div>

              <p
                className={`mt-2 truncate font-serif text-2xl font-black tracking-tight sm:text-3xl ${card.accent}`}
              >
                {card.value}
              </p>

              <div className="mt-1.5 flex items-center justify-between gap-1">
                <span className="truncate text-[11px] font-medium text-[#5C4530] dark:text-[#C5A880]">
                  {card.sub}
                </span>
                <span className="shrink-0 text-xs font-semibold text-[#8C6B16] group-hover:text-[#1A120B] dark:text-[#FDE68A] dark:group-hover:text-[#FAF8F5]">
                  {t.tapDetails}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Luxury Custom SVG Revenue & Profit Chart */}
      <div className="rounded-3xl border border-[#D4AF37]/35 bg-[#FFFFFF] p-4 text-[#1A120B] shadow-md dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:text-[#FAF8F5] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-sm font-bold text-[#1A120B] dark:text-[#FAF8F5]">
            {t.chartTitle}
          </h3>
          {activeBar && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#FAF5EB] px-2.5 py-1 text-[11px] dark:bg-[#120D08]">
              <span className="font-extrabold text-[#8C6818] dark:text-[#F3DC8A]">
                {activeBar.label}
              </span>
              <span className="text-[#1A120B] dark:text-[#FAF8F5]">
                {t.chartRevenue}:{' '}
                <strong className="text-[#8C6818] dark:text-[#D4AF37]">
                  {Math.round(activeBar.revenueETB || 0).toLocaleString()}
                </strong>
              </span>
              <span className="text-emerald-700 dark:text-emerald-300">
                {t.chartProfit}:{' '}
                <strong>
                  {Math.round(activeBar.profitETB || 0).toLocaleString()}
                </strong>
              </span>
              <span className="text-[#5C4530] dark:text-[#CDB085]">
                ({activeBar.ordersCount || 0} {t.chartOrders})
              </span>
            </div>
          )}
        </div>

        {chartSeries.length > 0 && (
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${Math.max(300, chartSeries.length * 48)} 155`}
              className="h-44 w-full select-none"
              role="img"
              aria-label={t.chartTitle}
            >
              <defs>
                <linearGradient id="goldBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F3DC8A" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#D4AF37" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#8C6B16" stopOpacity="0.45" />
                </linearGradient>
                <linearGradient id="goldBarActive" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFF0B8" stopOpacity="1" />
                  <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.95" />
                </linearGradient>
                <linearGradient id="profitLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#6EE7B7" />
                </linearGradient>
              </defs>

              {/* Subtle Horizontal Grid Lines */}
              {[25, 60, 95, 130].map((y) => (
                <line
                  key={y}
                  x1="8"
                  y1={y}
                  x2={Math.max(300, chartSeries.length * 48) - 8}
                  y2={y}
                  stroke="#D4AF37"
                  strokeOpacity="0.12"
                  strokeDasharray="3 3"
                />
              ))}

              {/* Bars */}
              {chartSeries.map((pt, idx) => {
                const svgWidth = Math.max(300, chartSeries.length * 48);
                const slotW = (svgWidth - 16) / chartSeries.length;
                const barW = Math.min(26, slotW * 0.54);
                const x = 8 + idx * slotW + (slotW - barW) / 2;
                const chartHeight = 105;
                const val = pt.revenueETB || 0;
                const barH = val > 0 ? Math.max(6, (val / maxRevenue) * chartHeight) : 3;
                const y = 130 - barH;
                const isSelected =
                  selectedBarIdx === idx ||
                  (selectedBarIdx === null && idx === chartSeries.length - 1);

                return (
                  <g
                    key={`${pt.label}-${idx}`}
                    onClick={() => setSelectedBarIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={8 + idx * slotW}
                      y={10}
                      width={slotW}
                      height={140}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="6"
                      fill={
                        isSelected ? 'url(#goldBarActive)' : 'url(#goldBarGrad)'
                      }
                      opacity={isSelected ? 1 : 0.72}
                    />
                    <text
                      x={x + barW / 2}
                      y="147"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isSelected ? '#F3DC8A' : '#9E8B75'}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}

              {/* Profit Trend Polyline */}
              {chartSeries.length > 1 && (
                <polyline
                  fill="none"
                  stroke="url(#profitLineGrad)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chartSeries
                    .map((pt, idx) => {
                      const svgWidth = Math.max(300, chartSeries.length * 48);
                      const slotW = (svgWidth - 16) / chartSeries.length;
                      const cx = 8 + idx * slotW + slotW / 2;
                      const val = Math.max(0, pt.profitETB || 0);
                      const cy = 130 - (val / maxRevenue) * 105;
                      return `${cx},${cy}`;
                    })
                    .join(' ')}
                />
              )}
            </svg>
          </div>
        )}
      </div>

      {/* Top 5 Best Sellers & Busiest Tables */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-3xl border border-[#D4AF37]/35 bg-[#FFFFFF] p-4 text-[#1A120B] shadow-md dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:text-[#FAF8F5] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)]">
          <div className="mb-3 flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#D4AF37]" />
            <h3 className="font-serif text-sm font-bold text-[#1A120B] dark:text-[#FAF8F5]">
              {t.topSellers}
            </h3>
          </div>
          {topItems.length === 0 ? (
            <p className="text-xs text-[#5C4530] dark:text-[#9E8B75]">{t.noSalesYet}</p>
          ) : (
            <div className="space-y-2">
              {topItems.map((item, idx) => {
                const dishName =
                  item.name?.[lang] || item.name?.en || 'Dish';
                return (
                  <div
                    key={`${dishName}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/20 bg-[#FAF5EB]/80 px-3 py-2 dark:border-[#D4AF37]/15 dark:bg-[#120D08]/75"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37]/15 text-[11px] font-black text-[#8C6818] dark:text-[#F3DC8A]">
                        #{idx + 1}
                      </span>
                      <span className="truncate text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                        {dishName}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs">
                      <span className="rounded-full bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                        {item.quantity} {t.sold}
                      </span>
                      <span className="font-extrabold text-[#8C6818] dark:text-[#D4AF37]">
                        {Math.round(item.revenueETB || 0).toLocaleString()} ETB
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-[#D4AF37]/35 bg-[#FFFFFF] p-4 text-[#1A120B] shadow-md dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:text-[#FAF8F5] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)]">
          <div className="mb-3 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#D4AF37]" />
            <h3 className="font-serif text-sm font-bold text-[#1A120B] dark:text-[#FAF8F5]">
              {t.busiestTables}
            </h3>
          </div>
          {topTables.length === 0 ? (
            <p className="text-xs text-[#5C4530] dark:text-[#9E8B75]">{t.noTablesYet}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {topTables.map((tbl) => (
                <div
                  key={tbl.tableNumber}
                  className="flex items-center gap-2 rounded-2xl border border-[#D4AF37]/30 bg-[#FAF5EB]/80 px-3 py-2 dark:bg-[#120D08]/80"
                >
                  <span className="text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                    {tbl.tableNumber}
                  </span>
                  <span className="rounded-full bg-[#D4AF37]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#8C6818] dark:text-[#F3DC8A]">
                    {tbl.count} {t.ordersLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tap-to-Inspect Detail Modal */}
      {activeCard &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4">
            <div className="flex max-h-[88dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border border-[#D4AF37]/40 bg-[#16100B] text-[#FAF8F5] shadow-2xl sm:rounded-3xl">
              <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/20 px-4 py-3.5">
                <h3 className="font-serif text-base font-bold text-[#F3DC8A]">
                  {kpiCards.find((c) => c.id === activeCard)?.label}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveCard(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4AF37]/25 bg-[#201710] text-[#CDB085] hover:text-[#FAF8F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
                {activeCard === 'revenue' && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#120D08] p-3.5 space-y-2">
                      <p className="font-bold text-[#CDB085]">
                        {t.modals.revenueBreakdown} ({t.periods[period]})
                      </p>
                      <div className="flex justify-between">
                        <span>{t.kpis.grossRevenue}</span>
                        <strong className="text-[#D4AF37]">
                          {grossRevenue.toLocaleString()} ETB
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>{t.subLabels.expenses}</span>
                        <strong className="text-rose-300">
                          -{expense.toLocaleString()} ETB
                        </strong>
                      </div>
                      <div className="flex justify-between border-t border-[#D4AF37]/15 pt-2">
                        <span>{t.kpis.netProfit}</span>
                        <strong className="text-emerald-300">
                          {netProfit.toLocaleString()} ETB
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {activeCard === 'profit' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveExpenseMutation.mutate({
                        date: data?.todayDate,
                        expenseETB: Number(expenseInput || 0),
                      });
                    }}
                    className="space-y-3"
                  >
                    <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#120D08] p-3.5 space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[#CDB085]">{t.kpis.grossRevenue}</span>
                        <strong className="text-[#D4AF37]">
                          {grossRevenue.toLocaleString()} ETB
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#CDB085]">{t.subLabels.expenses}</span>
                        <strong className="text-rose-300">
                          {expense.toLocaleString()} ETB
                        </strong>
                      </div>
                      <div className="flex justify-between border-t border-[#D4AF37]/15 pt-1.5">
                        <span className="font-bold">{t.kpis.netProfit}</span>
                        <strong className="text-emerald-300">
                          {netProfit.toLocaleString()} ETB
                        </strong>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#120D08] p-3.5 space-y-2.5">
                      <label className="block font-bold text-[#F3DC8A]">
                        {t.modals.logExpenseTitle} ({data?.todayDate})
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={expenseInput}
                        onChange={(e) => setExpenseInput(e.target.value)}
                        placeholder={t.modals.expenseAmount}
                        className="w-full rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-sm text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                      />
                      <button
                        type="submit"
                        disabled={saveExpenseMutation.isPending}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm active:scale-[0.99] disabled:opacity-70"
                      >
                        {saveExpenseMutation.isPending && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        {saveExpenseMutation.isPending
                          ? t.modals.saving
                          : t.modals.saveExpense}
                      </button>
                    </div>
                  </form>
                )}

                {activeCard === 'orders' && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#120D08] p-3.5 space-y-2">
                      <p className="font-bold text-[#F3DC8A]">
                        {t.modals.statusSplit}
                      </p>
                      {[
                        { key: 'pending', label: t.modals.pending, color: 'text-amber-300' },
                        { key: 'preparing', label: t.modals.preparing, color: 'text-sky-300' },
                        { key: 'ready', label: t.modals.ready, color: 'text-emerald-300' },
                        { key: 'served', label: t.modals.served, color: 'text-[#F3DC8A]' },
                        { key: 'cancelled', label: t.modals.cancelled, color: 'text-rose-300' },
                      ].map((row) => (
                        <div key={row.key} className="flex justify-between">
                          <span className="text-[#CDB085]">{row.label}</span>
                          <strong className={row.color}>
                            {data?.ordersByStatus?.[row.key] || 0}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeCard === 'qr' && (
                  <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#120D08] p-4 text-center space-y-2">
                    <Eye className="mx-auto h-8 w-8 text-[#D4AF37]" />
                    <p className="font-serif text-3xl font-black text-[#FAF8F5]">
                      {(data?.qrViews || 0).toLocaleString()}
                    </p>
                    <p className="text-[#CDB085]">{t.subLabels.scans}</p>
                  </div>
                )}

                {activeCard === 'stock' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-2xl border border-[#D4AF37]/25 bg-[#120D08] p-3">
                      <span className="text-emerald-300 font-bold">
                        🟢 {data?.inStockCount || 0} {t.subLabels.inStock}
                      </span>
                      <span className="text-rose-300 font-bold">
                        🔴 {data?.outOfStockCount || 0} {t.subLabels.out}
                      </span>
                    </div>

                    {(data?.outOfStockItems || []).length === 0 ? (
                      <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-3.5 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{t.modals.allInStock}</span>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <p className="font-bold text-[#F3DC8A]">
                          {t.modals.outOfStockList}
                        </p>
                        {data.outOfStockItems.map((item) => (
                          <div
                            key={item._id}
                            className="flex items-center justify-between rounded-xl border border-rose-500/25 bg-rose-950/20 px-3 py-2"
                          >
                            <span className="font-semibold text-[#FAF8F5]">
                              {item.name?.[lang] || item.name?.en}
                            </span>
                            <span className="font-bold text-[#D4AF37]">
                              {item.priceETB} ETB
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeCard === 'rating' && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#120D08] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#F3DC8A]">
                          {t.modals.ratingBreakdown}
                        </span>
                        <span className="text-[#CDB085]">
                          {data?.unresolvedFeedbackCount || 0} {t.modals.unresolved}
                        </span>
                      </div>
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = data?.ratingBreakdown?.[star] || 0;
                        const pct =
                          (data?.totalFeedbacks || 0) > 0
                            ? Math.round((count / data.totalFeedbacks) * 100)
                            : 0;
                        return (
                          <div key={star} className="flex items-center gap-2">
                            <span className="w-8 font-bold text-[#F3DC8A]">
                              {star} ★
                            </span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#201710]">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#E6C665] to-[#D4AF37]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-[#CDB085]">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="shrink-0 border-t border-[#D4AF37]/20 bg-[#140E0A] p-3">
                <button
                  type="button"
                  onClick={() => setActiveCard(null)}
                  className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#201710] py-2.5 text-xs font-bold text-[#FAF8F5] active:scale-[0.99]"
                >
                  {t.modals.close}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
