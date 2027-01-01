import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import { getTranslation } from '../../i18n/translations.js';

function formatReviewTime(dateStr, todayLabel) {
  const d = new Date(dateStr);
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (isToday) return `${todayLabel}, ${time}`;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

export default function AdminFeedback() {
  const { lang } = useApp();
  const t = getTranslation(lang).adminFeedback;
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState('all'); // 'all' | 'unresolved' | 'resolved'
  const [lowOnly, setLowOnly] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-feedback'],
    queryFn: async () => (await apiClient.get('/api/admin/feedback')).data,
  });

  const invalidateFeedback = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-feedback'] });
    queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    queryClient.invalidateQueries({ queryKey: ['feedback-highlights'] });
  };

  const resolveMutation = useMutation({
    mutationFn: async ({ id, isResolved }) =>
      (await apiClient.patch(`/api/admin/feedback/${id}/resolve`, { isResolved })).data,
    onSuccess: invalidateFeedback,
  });

  const featureMutation = useMutation({
    mutationFn: async ({ id, isFeatured }) =>
      (await apiClient.patch(`/api/admin/feedback/${id}/feature`, { isFeatured })).data,
    onSuccess: invalidateFeedback,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) =>
      (await apiClient.delete(`/api/admin/feedback/${id}`)).data,
    onSuccess: () => {
      invalidateFeedback();
      setDeleteTarget(null);
    },
  });

  const replyMutation = useMutation({
    mutationFn: async ({ id, adminReply }) =>
      (await apiClient.patch(`/api/admin/feedback/${id}/reply`, { adminReply })).data,
    onSuccess: () => {
      invalidateFeedback();
      setReplyTarget(null);
      setReplyText('');
    },
  });

  const list = data?.feedback || [];
  const allCount = list.length;
  const unresolvedCount = useMemo(
    () => list.filter((f) => !f.isResolved).length,
    [list]
  );
  const resolvedCount = allCount - unresolvedCount;
  const avgRating = useMemo(() => {
    if (list.length === 0) return '0.0';
    const sum = list.reduce((acc, item) => acc + Number(item.rating || 0), 0);
    return (sum / list.length).toFixed(1);
  }, [list]);

  const filtered = useMemo(() => {
    return list.filter((f) => {
      if (filter === 'unresolved' && f.isResolved) return false;
      if (filter === 'resolved' && !f.isResolved) return false;
      if (lowOnly && Number(f.rating || 0) > 3) return false;
      return true;
    });
  }, [list, filter, lowOnly]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-serif text-xl font-black tracking-tight text-[#1A120B] dark:text-[#FAF8F5] drop-shadow-none dark:drop-shadow-[0_2px_10px_rgba(212,175,55,0.2)] sm:text-2xl">
          {t.customerFeedback}
        </h2>
        <p className="mt-0.5 text-xs text-[#5C4530] dark:text-[#C5A880]">{t.subtitle}</p>
      </div>

      {/* Top Compact Summary Strip */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/30 bg-white/90 px-3.5 py-2.5 text-[#1A120B] shadow-md dark:bg-[#18110A]/90 dark:text-[#FAF8F5]">
        <div className="flex items-center gap-2 text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
          <span className="text-[#8C6818] dark:text-[#D4AF37]">
            ★ {avgRating} {t.avg}
          </span>
          <span className="text-[#D4AF37]/40">•</span>
          <span className="text-[#5C4530] dark:text-[#CDB085]">
            {allCount} {t.reviews}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setLowOnly((v) => !v)}
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
            lowOnly
              ? 'border-amber-500 bg-amber-500/20 text-amber-900 shadow-[0_0_10px_rgba(245,158,11,0.25)] dark:border-amber-400 dark:text-amber-200'
              : 'border-[#D4AF37]/30 bg-white/80 text-[#4A3525] hover:border-amber-500/50 dark:bg-[#120D08] dark:text-[#CDB085]'
          }`}
        >
          {t.lowRatings}
        </button>
      </div>

      {/* Equal 3-Grid Filter Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'all', label: `${t.all} (${allCount})` },
          { id: 'unresolved', label: `${t.unresolved} (${unresolvedCount})` },
          { id: 'resolved', label: `${t.resolved} (${resolvedCount})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`truncate rounded-xl py-2 text-center text-xs transition ${
              filter === tab.id
                ? 'bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] font-bold text-[#12100E] shadow-sm'
                : 'border border-[#D4AF37]/30 bg-white/80 font-semibold text-[#4A3525] hover:border-[#D4AF37]/55 dark:bg-[#1C140E]/85 dark:text-[#DBC4A1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-[#5C4530] dark:text-[#CDB085]">{t.loading}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#D4AF37]/30 bg-white/95 p-8 text-center text-xs text-[#5C4530] shadow-md dark:bg-[#1A140E]/90 dark:text-[#CDB085]">
          {t.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((fb) => {
            const topicLabel =
              t.topics?.[fb.category] || fb.category?.replace('_', ' ');

            return (
              <article
                key={fb._id}
                className="mb-0 flex flex-col justify-between rounded-2xl border border-[#D4AF37]/35 bg-[#FFFFFF] p-3.5 text-[#1A120B] shadow-md dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:text-[#FAF8F5] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)]"
              >
                <div>
                  {/* Top Row: Stars + Table Badge + Topic Pill */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= fb.rating
                                ? 'fill-[#D4AF37] text-[#D4AF37]'
                                : 'text-[#1A120B]/15 dark:text-[#FAF8F5]/20'
                            }`}
                          />
                        ))}
                      </div>
                      {fb.tableNumber && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/30 bg-[#FAF5EB] px-2 py-0.5 text-[10px] font-bold text-[#5C4530] dark:border-[#D4AF37]/25 dark:bg-[#120D08] dark:text-[#CDB085]">
                          <MapPin className="h-2.5 w-2.5 text-[#8C6818] dark:text-[#D4AF37]" />
                          {t.tablePrefix} #{fb.tableNumber}
                        </span>
                      )}
                    </div>

                    <span className="rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                      {topicLabel}
                    </span>
                  </div>

                  {/* Body: Comment + Timestamp + Optional Admin Note */}
                  {fb.comment && (
                    <p className="my-2 text-sm font-medium leading-relaxed text-[#1A120B] dark:text-[#FAF8F5]">
                      "{fb.comment}"
                    </p>
                  )}

                  <p className="text-[11px] text-[#6B523D] dark:text-[#C5A880]">
                    {formatReviewTime(fb.createdAt, t.today)}
                  </p>

                  {fb.adminNote && (
                    <div className="mt-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                      {fb.adminNote}
                    </div>
                  )}

                  {fb.adminReply && (
                    <div className="mt-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-2 text-xs text-[#1A120B] dark:text-[#F5E6C8]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C6818] dark:text-[#D4AF37]">
                        {t.officialReply || 'Garba Cafe Reply'}
                      </p>
                      <p className="mt-0.5 leading-relaxed">{fb.adminReply}</p>
                    </div>
                  )}
                </div>

                {/* Bottom Action Strip */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/15 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTarget(fb);
                        setReplyText(fb.adminReply || '');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#FAF5EB] px-2.5 py-1 text-[11px] font-bold text-[#8C6818] transition hover:bg-[#F3E9D2] active:scale-95 dark:bg-[#261D14] dark:text-[#FDE68A] dark:hover:bg-[#33261A]"
                    >
                      <MessageSquare className="h-3 w-3" />
                      <span>{fb.adminReply ? t.editReplyBtn : t.replyBtn}</span>
                    </button>

                    <button
                      type="button"
                      disabled={resolveMutation.isPending}
                      onClick={() =>
                        resolveMutation.mutate({
                          id: fb._id,
                          isResolved: !fb.isResolved,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                        fb.isResolved
                          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-[#D4AF37]/35 bg-[#FAF5EB] text-[#8C6818] hover:bg-[#F3E9D2] dark:bg-[#261D14] dark:text-[#F3DC8A] dark:hover:bg-[#33261A]'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>{fb.isResolved ? t.reopen : t.markResolved}</span>
                    </button>

                    <button
                      type="button"
                      disabled={featureMutation.isPending}
                      onClick={() =>
                        featureMutation.mutate({
                          id: fb._id,
                          isFeatured: !fb.isFeatured,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                        fb.isFeatured
                          ? 'border-[#D4AF37] bg-gradient-to-r from-[#E6C665] to-[#D4AF37] text-[#12100E] shadow-sm'
                          : 'border-[#D4AF37]/30 bg-[#FAF5EB] text-[#5C4530] hover:border-[#D4AF37]/55 dark:bg-[#120D08] dark:text-[#CDB085]'
                      }`}
                    >
                      <Star
                        className={`h-3 w-3 ${
                          fb.isFeatured ? 'fill-[#12100E]' : 'text-[#8C6818] dark:text-[#D4AF37]'
                        }`}
                      />
                      <span>{fb.isFeatured ? t.featured : t.feature}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label="Delete review"
                    onClick={() => setDeleteTarget(fb)}
                    className="flex items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-rose-600 transition hover:bg-rose-500/20 active:scale-95 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/70"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reply Modal */}
      {replyTarget &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!replyText.trim()) return;
                replyMutation.mutate({
                  id: replyTarget._id,
                  adminReply: replyText.trim(),
                });
              }}
              className="w-full max-w-md space-y-4 rounded-t-3xl border border-[#D4AF37]/40 bg-[#16100B] p-5 text-[#FAF8F5] shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
                <h3 className="font-serif text-base font-bold text-[#F3DC8A]">
                  {t.replyModalTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4AF37]/25 bg-[#120D08] text-[#CDB085]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {replyTarget.comment && (
                <p className="rounded-xl border border-[#D4AF37]/20 bg-[#120D08] px-3 py-2 text-xs italic text-[#CDB085]">
                  "{replyTarget.comment}"
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {(t.replySuggestions || []).map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setReplyText(chip)}
                    className="rounded-full border border-[#D4AF37]/30 bg-[#1C140E] px-2.5 py-1 text-[11px] font-semibold text-[#F3DC8A] transition hover:border-[#D4AF37]/60 active:scale-95"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                required
                maxLength={1000}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t.replyPlaceholder}
                className="w-full rounded-xl border border-[#D4AF37]/35 bg-[#120D08] p-3 text-sm text-[#FAF8F5] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37]"
              />

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={replyMutation.isPending}
                  onClick={() => setReplyTarget(null)}
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#201710] px-4 py-2 text-xs font-bold text-[#CDB085]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={replyMutation.isPending || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-4 py-2 text-xs font-extrabold text-[#12100E] shadow-sm disabled:opacity-60"
                >
                  {replyMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>
                    {replyMutation.isPending ? t.savingReply : t.saveReply}
                  </span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4">
            <div className="w-full max-w-[430px] space-y-4 rounded-t-3xl border border-[#D4AF37]/40 bg-[#16100B] p-5 text-[#FAF8F5] shadow-2xl sm:rounded-3xl">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-950/60 text-rose-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-base font-bold text-[#FAF8F5]">
                    {t.deleteTitle}
                  </h3>
                  {deleteTarget.comment && (
                    <p className="mt-0.5 truncate text-xs text-[#F3DC8A]">
                      "{deleteTarget.comment}"
                    </p>
                  )}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#CDB085]">
                {t.deleteConfirm}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#201710] px-4 py-2.5 text-xs font-bold text-[#CDB085] transition hover:text-[#FAF8F5] active:scale-95"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(deleteTarget._id)}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/60 bg-gradient-to-r from-rose-600 to-rose-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(225,29,72,0.35)] transition hover:from-rose-500 hover:to-rose-600 active:scale-95 disabled:opacity-70"
                >
                  {deleteMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {t.yesDelete}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
