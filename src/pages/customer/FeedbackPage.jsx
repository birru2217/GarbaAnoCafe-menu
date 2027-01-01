import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Coffee,
  Edit3,
  Loader2,
  MessageSquareHeart,
  Plus,
  Send,
  Sparkles,
  Star,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import LuxuryProcessingModal from '../../components/customer/LuxuryProcessingModal.jsx';

const TOPIC_OPTIONS = [
  { id: 'coffee_quality', icon: Coffee },
  { id: 'food_quality', icon: UtensilsCrossed },
  { id: 'service_speed', icon: Zap },
  { id: 'cleanliness', icon: Sparkles },
  { id: 'general', icon: MessageSquareHeart },
];

const MOOD_META = {
  1: {
    emoji: '😔',
    badgeClass:
      'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  2: {
    emoji: '😐',
    badgeClass:
      'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-200',
  },
  3: {
    emoji: '🙂',
    badgeClass:
      'border-garba-lightGold/35 bg-garba-lightGold/10 text-garba-lightText dark:border-garba-darkGold/35 dark:bg-garba-darkGold/10 dark:text-garba-darkText',
  },
  4: {
    emoji: '😊',
    badgeClass:
      'border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#9A7415] dark:text-[#F3DC8A]',
  },
  5: {
    emoji: '🤩',
    badgeClass:
      'border-[#D4AF37]/70 bg-gradient-to-r from-[#D4AF37]/25 to-[#B38F28]/20 text-[#8A660F] shadow-[0_0_16px_rgba(212,175,55,0.3)] dark:text-[#F5E6C8]',
  },
};

export default function FeedbackPage({ logoUrl = '', onBackToMenu }) {
  const {
    tableNumber,
    setTableNumber,
    deviceId,
    myReviews,
    unreadRepliesCount,
    markRepliesSeen,
    refreshMyReviews,
    t,
  } = useApp();

  const [viewMode, setViewMode] = useState(() =>
    unreadRepliesCount > 0 ? 'my_reviews' : 'write'
  );
  const [category, setCategory] = useState('coffee_quality');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editingTable, setEditingTable] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (viewMode === 'my_reviews' && unreadRepliesCount > 0) {
      markRepliesSeen();
    }
  }, [viewMode, unreadRepliesCount, markRepliesSeen]);

  const { data: highlightsData } = useQuery({
    queryKey: ['feedback-highlights'],
    queryFn: async () => (await apiClient.get('/api/feedback/highlights')).data,
    staleTime: 30000,
  });

  const liveAvgRating =
    highlightsData?.ratingStats?.totalReviews > 0
      ? highlightsData.ratingStats.avgRating
      : 4.9;
  const liveTotalReviews = highlightsData?.ratingStats?.totalReviews || 0;
  const featuredReviews = highlightsData?.featuredReviews || [];

  const handleQuickTag = (tag) => {
    setComment((prev) => {
      const trimmed = prev.trim();
      if (trimmed.includes(tag)) return prev;
      const next = trimmed ? `${trimmed} • ${tag}` : tag;
      return next.slice(0, 1000);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg('');

    try {
      await Promise.all([
        apiClient.post('/api/feedback', {
          category,
          rating,
          comment: comment.trim(),
          tableNumber: tableNumber?.trim() || '',
          deviceId,
        }),
        new Promise((resolve) => setTimeout(resolve, 1000)),
      ]);
      refreshMyReviews();
      setSuccess(true);
      setComment('');
      setRating(5);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          t.feedback.submitError ||
          'Could not submit feedback. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const moodMeta = MOOD_META[rating] || MOOD_META[5];

  return (
    <div className="space-y-4 pb-6">
      {/* 2-Segment Toggle: Write Review | My Reviews & Replies */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#D4AF37]/25 bg-black/5 p-1.5 dark:bg-[#16100B]">
        <button
          type="button"
          onClick={() => setViewMode('write')}
          className={`rounded-xl py-2 text-xs font-extrabold transition ${
            viewMode === 'write'
              ? 'bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-sm'
              : 'opacity-75 hover:opacity-100'
          }`}
        >
          {t.feedback.writeReview}
        </button>
        <button
          type="button"
          onClick={() => {
            setViewMode('my_reviews');
            if (unreadRepliesCount > 0) markRepliesSeen();
          }}
          className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            viewMode === 'my_reviews'
              ? 'bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-sm'
              : 'opacity-75 hover:opacity-100'
          }`}
        >
          <span className="truncate">
            {t.feedback.myReviews}
            {myReviews.length > 0 ? ` (${myReviews.length})` : ''}
          </span>
          {unreadRepliesCount > 0 && (
            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-black text-white">
              {unreadRepliesCount}
            </span>
          )}
        </button>
      </div>

      {viewMode === 'my_reviews' ? (
        <div className="space-y-3">
          {myReviews.length === 0 ? (
            <div className="rounded-3xl border border-[#D4AF37]/25 bg-garba-lightCard/90 p-7 text-center text-xs opacity-80 dark:bg-[#1A140E]/90">
              {t.feedback.noMyReviews}
            </div>
          ) : (
            myReviews.map((rev) => (
              <div
                key={rev._id}
                className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-garba-lightCard/95 p-4 shadow-sm dark:bg-[#1A140E]/95"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-3.5 w-3.5 ${
                          n <= rev.rating
                            ? 'fill-[#D4AF37] text-[#D4AF37]'
                            : 'text-[#D4AF37]/25'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] opacity-65">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {rev.comment && (
                  <p className="text-sm leading-relaxed">"{rev.comment}"</p>
                )}

                {rev.adminReply ? (
                  <div className="rounded-2xl border border-[#D4AF37]/45 bg-[#D4AF37]/10 p-3.5">
                    <div className="flex items-center gap-2">
                      <BrandLogo logoUrl={logoUrl} size="xs" />
                      <span className="text-[11px] font-extrabold text-[#B38F28] dark:text-[#FDE68A]">
                        {t.feedback.officialReply}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed">
                      {rev.adminReply}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] italic opacity-65">
                    {t.feedback.awaitingReply}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <AnimatePresence mode="wait">
        {success ? (
          <motion.div
            key="feedback-success"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#241A12]/95 via-[#1A140F]/90 to-[#12100E]/95 p-8 text-center text-[#FAF8F5] shadow-[0_14px_40px_rgba(212,175,55,0.18)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-14 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-[#D4AF37]/20 blur-2xl"
            />

            <motion.div
              initial={{ scale: 0.7, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.08 }}
              className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37] shadow-[0_0_28px_rgba(212,175,55,0.38)]"
            >
              <Coffee className="h-9 w-9" />
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </motion.div>

            <h2 className="mt-5 font-serif text-2xl font-bold text-[#F5E6C8]">
              {t.feedback.headline}
            </h2>
            <p className="mx-auto mt-2.5 max-w-[290px] text-sm leading-relaxed text-[#FAF8F5]/80">
              {t.feedback.thanks}
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              {onBackToMenu && (
                <button
                  type="button"
                  onClick={() => {
                    setSuccess(false);
                    onBackToMenu();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F28] px-6 py-2.5 text-sm font-semibold text-[#12100E] shadow-md shadow-[#D4AF37]/25 transition-transform active:scale-95"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{t.feedback.backToMenu}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSuccess(false)}
                className="inline-flex items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-5 py-2.5 text-xs font-semibold text-[#F3DC8A] transition hover:bg-[#D4AF37]/20 active:scale-95"
              >
                {t.feedback.sendAnother}
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="feedback-form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-4"
          >
            {/* Luxury Trust Header & Ambience Badge */}
            <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#241A12]/95 via-[#1C140E]/90 to-[#14100D]/95 p-5 text-[#FAF8F5] shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#D4AF37]/20 blur-2xl"
              />

              <div className="relative z-10">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1 text-[11px] font-semibold text-[#F3DC8A] shadow-[0_0_16px_rgba(212,175,55,0.2)] backdrop-blur-md">
                  <span className="animate-pulse text-[#D4AF37]">★</span>
                  <span>
                    {liveAvgRating} {t.feedback.guestFavorite || 'Guest Favorite'}
                    {liveTotalReviews > 0 ? ` (${liveTotalReviews})` : ''} • {t.brandSub}
                  </span>
                </div>

                <h2 className="mt-3 font-serif text-2xl font-bold leading-snug text-[#F5E6C8]">
                  {t.feedback.headline}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#FAF8F5]/75">
                  {t.feedback.subtitle}
                </p>

                {featuredReviews.length > 0 && (
                  <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-0.5">
                    {featuredReviews.map((rev) => (
                      <div
                        key={rev._id}
                        className="min-w-[200px] max-w-[240px] shrink-0 rounded-2xl border border-[#D4AF37]/25 bg-[#120D08]/75 p-2.5 text-left"
                      >
                        <div className="flex items-center gap-1 text-[10px] text-[#D4AF37]">
                          <span>{'★'.repeat(rev.rating || 5)}</span>
                          {rev.tableNumber && (
                            <span className="text-[#C5A880]">
                              · #{rev.tableNumber}
                            </span>
                          )}
                        </div>
                        {rev.comment && (
                          <p className="mt-1 line-clamp-2 text-[11px] italic text-[#FAF8F5]/85">
                            "{rev.comment}"
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Feedback Form Card */}
            <form
              onSubmit={handleSubmit}
              className="space-y-5 rounded-3xl border border-garba-lightGold/25 bg-garba-lightCard/90 p-5 shadow-luxury backdrop-blur-sm dark:border-[#D4AF37]/25 dark:bg-[#18130F]/90 dark:shadow-luxury-dark"
            >
              {/* Topic Visual Chips */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider opacity-70">
                  {t.feedback.category}
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {TOPIC_OPTIONS.map(({ id, icon: Icon }) => {
                    const active = category === id;
                    return (
                      <motion.button
                        key={id}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setCategory(id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                          active
                            ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-garba-lightText shadow-[0_0_15px_rgba(212,175,55,0.25)] dark:text-[#FAF8F5]'
                            : 'border-garba-lightGold/25 bg-garba-lightBg/70 opacity-75 hover:opacity-100 dark:border-[#D4AF37]/20 dark:bg-[#12100E]/70'
                        }`}
                      >
                        <Icon
                          className={`h-3.5 w-3.5 ${
                            active
                              ? 'text-[#B38F28] dark:text-[#D4AF37]'
                              : 'opacity-75'
                          }`}
                        />
                        <span>{t.feedback.categories[id]}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Star Rating with Animated Mood & Glow */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider opacity-70">
                  {t.feedback.rating}
                </label>
                <div className="mt-2.5 flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= rating;
                    return (
                      <motion.button
                        key={star}
                        type="button"
                        whileTap={{ scale: 1.25 }}
                        animate={{ scale: active ? 1.05 : 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1"
                      >
                        <Star
                          className={`h-9 w-9 transition-colors ${
                            active
                              ? 'fill-[#D4AF37] text-[#D4AF37] drop-shadow-[0_0_8px_rgba(212,175,55,0.45)]'
                              : 'opacity-25'
                          }`}
                        />
                      </motion.button>
                    );
                  })}
                </div>

                <motion.div
                  key={rating}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${moodMeta.badgeClass}`}
                >
                  <span>{moodMeta.emoji}</span>
                  <span>{t.feedback.moods[rating]}</span>
                  {rating === 5 && <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />}
                </motion.div>
              </div>

              {/* Refined Table Number Pill / Input */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider opacity-70">
                  {t.tableLabel}
                </label>
                {tableNumber && !editingTable ? (
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3.5 py-2">
                    <span className="text-xs font-bold text-[#9A7415] dark:text-[#F3DC8A]">
                      {tableNumber.toLowerCase() === 'takeaway'
                        ? t.takeaway
                        : `${t.tableLabel} #${tableNumber}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingTable(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold opacity-75 hover:opacity-100"
                    >
                      <Edit3 className="h-3 w-3" />
                      {t.changeTable}
                    </button>
                  </div>
                ) : (
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder={t.cart.tablePlaceholder || 'e.g. 5 or Takeaway'}
                      maxLength={40}
                      className="flex-1 rounded-xl border border-garba-lightGold/25 bg-garba-lightBg px-3.5 py-2.5 text-sm outline-none transition focus:border-[#D4AF37] dark:border-[#D4AF37]/25 dark:bg-[#12100E] dark:focus:border-[#D4AF37]"
                    />
                    {tableNumber && (
                      <button
                        type="button"
                        onClick={() => setEditingTable(false)}
                        className="rounded-xl border border-[#D4AF37]/35 px-3 text-xs font-semibold text-[#9A7415] dark:text-[#F3DC8A]"
                      >
                        {t.feedback.doneBtn || 'Done'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* One-Tap Quick Compliment Tags + Luxury Textarea */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider opacity-70">
                    {t.feedback.quickTagsLabel}
                  </label>
                  <span className="text-[11px] opacity-55">
                    {comment.length}/1000
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {t.feedback.quickTags.map((tag) => {
                    const included = comment.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleQuickTag(tag)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                          included
                            ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#8A660F] dark:text-[#F3DC8A]'
                            : 'border-garba-lightGold/25 bg-garba-lightBg/60 opacity-80 hover:border-[#D4AF37]/50 hover:opacity-100 dark:border-[#D4AF37]/20 dark:bg-[#12100E]/60'
                        }`}
                      >
                        <Plus className="h-3 w-3 text-[#D4AF37]" />
                        <span>{tag}</span>
                      </button>
                    );
                  })}
                </div>

                <textarea
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t.feedback.commentPlaceholder}
                  maxLength={1000}
                  className="mt-3 w-full rounded-2xl border border-garba-lightGold/25 bg-garba-lightBg px-3.5 py-3 text-sm outline-none transition focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/20 dark:border-[#D4AF37]/25 dark:bg-[#12100E] dark:focus:border-[#D4AF37]"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#B38F28] px-4 py-3.5 text-sm font-bold text-[#12100E] shadow-[0_8px_24px_rgba(212,175,55,0.3)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                />
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{submitting ? t.feedback.submitting : t.feedback.submit}</span>
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
      )}

      <LuxuryProcessingModal
        isOpen={submitting}
        title={t.feedback.sendingFeedback}
        subtitle={t.feedback.connectingGarba}
      />
    </div>
  );
}
