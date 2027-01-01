import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Heart,
  Leaf,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import MenuImage from '../../components/customer/MenuImage.jsx';
import { getActiveHeroTheme } from '../../utils/themeEngine.js';

function MenuSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-36 w-full animate-pulse rounded-3xl bg-garba-lightGold/15 dark:bg-garba-darkGold/10" />
      <div className="h-11 w-full animate-pulse rounded-2xl bg-garba-lightGold/10 dark:bg-garba-darkGold/10" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-52 animate-pulse rounded-2xl bg-garba-lightCard/80 dark:bg-garba-darkCard/80"
          />
        ))}
      </div>
    </div>
  );
}

export default function HomePage({
  categories = [],
  items = [],
  settings,
  isLoading,
  isError,
  onSelectItem,
  onGoToFeedback,
}) {
  const {
    favorites,
    toggleFavorite,
    formatPrice,
    getLocalizedText,
    isReturningGuest,
    unreadRepliesCount,
    t,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [collapsedCategories, setCollapsedCategories] = useState({});

  const usdRate = settings?.usdExchangeRate || 125;

  const filterChips = [
    { id: 'all', label: t.filters.all },
    { id: 'coffee_hot', label: t.filters.coffee_hot },
    { id: 'cold_drinks', label: t.filters.cold_drinks },
    { id: 'breakfast_food', label: t.filters.breakfast_food },
    { id: 'pastries', label: t.filters.pastries },
    { id: 'fasting', label: t.filters.fasting },
  ];

  const toggleCategory = (catId) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const categoryById = useMemo(
    () => new Map(categories.map((cat) => [String(cat._id), cat])),
    [categories]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      const cat = categoryById.get(String(item.categoryId));

      // Filter chip check
      if (activeFilter === 'fasting') {
        if (!item.isFasting) return false;
      } else if (activeFilter !== 'all') {
        if (!cat || cat.filterGroup !== activeFilter) return false;
      }

      // Trilingual search across name & ingredients
      if (!q) return true;

      const names = [item.name?.en, item.name?.om, item.name?.am]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const ingredients = [
        ...(item.ingredients?.en || []),
        ...(item.ingredients?.om || []),
        ...(item.ingredients?.am || []),
      ]
        .join(' ')
        .toLowerCase();

      return names.includes(q) || ingredients.includes(q);
    });
  }, [items, categories, categoryById, activeFilter, searchQuery]);

  const groupedCategories = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        items: filteredItems.filter(
          (item) => String(item.categoryId) === String(cat._id)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, filteredItems]);

  if (isLoading) {
    return <MenuSkeleton />;
  }

  const heroTagline = getLocalizedText(settings?.heroTagline, t.tagline);
  const rawCafeName = settings?.cafeName || t.brandName;
  const parenMatch = rawCafeName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  const heroPrimaryTitle = parenMatch ? parenMatch[1].trim() : rawCafeName;
  const heroSecondaryBrand = parenMatch ? parenMatch[2].trim() : '';

  const heroConfig = getActiveHeroTheme(settings?.heroBanner);
  const activeTheme = heroConfig.theme;

  return (
    <div className="space-y-4 pb-4">
      {(isReturningGuest || unreadRepliesCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-r from-[#1E150D]/95 via-[#17110B]/95 to-[#120D08] px-3.5 py-2.5 text-[#FAF8F5] shadow-md">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#FDE68A]">
              {t.feedback.welcomeBack}
            </p>
            <p className="truncate text-[11px] text-[#CDB085]">
              {t.feedback.welcomeBackSub}
            </p>
          </div>
          {unreadRepliesCount > 0 && onGoToFeedback && (
            <button
              type="button"
              onClick={onGoToFeedback}
              className="shrink-0 rounded-full border border-[#D4AF37]/60 bg-gradient-to-r from-[#E6C665] to-[#D4AF37] px-3 py-1 text-[11px] font-extrabold text-[#12100E] shadow-[0_0_12px_rgba(212,175,55,0.35)] transition active:scale-95"
            >
              {t.feedback.cafeReplied}
            </button>
          )}
        </div>
      )}

      {/* Dynamic 3D Luxury Hero Card */}
      <section
        className={`relative overflow-hidden rounded-3xl border bg-[#16100B] p-5 text-[#FAF8F5] transition-all duration-500 active:scale-[0.99] ${activeTheme.border} ${activeTheme.cardShadow}`}
      >
        {/* Background Photo: Custom Holiday/Event Banner OR Moody Coffee Art */}
        {heroConfig.isCustomImage ? (
          <>
            <img
              src={heroConfig.customImageUrl}
              alt={heroPrimaryTitle}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/25"
            />
          </>
        ) : (
          <>
            <img
              src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${activeTheme.gradient}`}
            />
            {/* Honeycomb Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='76' viewBox='0 0 44 76'%3E%3Cpath d='M22 0L44 12.67v25.33L22 50.67 0 38V12.67zM0 12.67L22 25.33 44 12.67M22 25.33V76M0 63.33L22 50.67 44 63.33' fill='none' stroke='${activeTheme.strokeHex}' stroke-width='1'/%3E%3C/svg%3E")`,
                backgroundSize: '44px 76px',
              }}
            />
            {/* Top-Right Ambient Radial Glow */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full blur-2xl ${activeTheme.glowBg}`}
            />
            {/* Subtle Decorative Coffee Bean Watermark */}
            <svg
              viewBox="0 0 80 80"
              fill="none"
              aria-hidden="true"
              className={`pointer-events-none absolute -bottom-3 -right-2 h-28 w-28 opacity-[0.12] ${activeTheme.accentColor}`}
            >
              <ellipse
                cx="42"
                cy="42"
                rx="20"
                ry="27"
                transform="rotate(-24 42 42)"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <path
                d="M32 20C39 34 42 48 51 64"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </>
        )}

        {/* 3D Animated Shimmer Ray (every 4s) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer_4s_infinite] bg-gradient-to-r from-transparent via-white/15 to-transparent"
        />

        <div className="relative z-10">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold tracking-wide backdrop-blur-xs ${
              heroConfig.isCustomImage
                ? 'border-[#D4AF37]/60 bg-black/45 text-[#F3DC8A]'
                : activeTheme.badgeClass
            }`}
          >
            <Sparkles className={`h-3 w-3 ${activeTheme.accentColor}`} />
            {heroConfig.customBadgeText || t.menu.signatureBadge || 'Signature Ethiopian Coffee'}
          </span>

          <h2 className="mt-1 mb-0.5 whitespace-nowrap font-serif text-[1.75rem] font-black leading-tight tracking-wide text-[#FAF8F5] drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] sm:text-3xl">
            {heroPrimaryTitle}
          </h2>

          <p className={`text-[11px] font-semibold tracking-wide ${activeTheme.subTextColor}`}>
            {heroSecondaryBrand
              ? `${heroSecondaryBrand} • ${t.profile.shortLocation || 'Ade Building, Bule Hora'}`
              : t.profile.shortLocation || 'Ade Building, Bule Hora'}
          </p>

          <p className="mt-1.5 max-w-[92%] text-xs leading-relaxed text-[#FAF8F5]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
            {heroTagline}
          </p>
        </div>
      </section>

      {isError && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          {t.menu.offlineNotice}
        </div>
      )}

      {/* Sticky Search & Filter Chips (Highland Golden-Green Frosted Glass) */}
      <div className="sticky top-0 z-20 -mx-4 overflow-hidden bg-gradient-to-b from-[#0B1710]/92 via-[#0E1F16]/85 to-[#09130D]/90 px-3 py-2.5 shadow-[0_8px_25px_-5px_rgba(5,20,12,0.6)] backdrop-blur-md">
        {/* Soft Emerald-Gold Ambient Radial Light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 0%, rgba(46, 125, 79, 0.28) 0%, rgba(212, 175, 55, 0.15) 45%, transparent 75%)',
          }}
        />

        <div className="relative z-10 space-y-2.5">
          {/* Search Input Capsule */}
          <div className="flex items-center gap-2.5 rounded-xl border border-[#2E5E3D]/50 bg-[#07110B]/80 px-3.5 py-2 transition-all focus-within:border-[#D4AF37] focus-within:shadow-[0_0_15px_rgba(46,125,79,0.35)]">
            <Search className="h-4 w-4 shrink-0 text-[#E2C375]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full bg-transparent text-sm text-[#FAF8F5] placeholder-[#7F9E87] outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="shrink-0 text-[#C4E3CC]/75 transition hover:text-[#FAF8F5]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Horizontal Category Filter Chips */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-0.5 py-0.5">
            {filterChips.map((chip) => {
              const active = activeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setActiveFilter(chip.id)}
                  className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs transition-all ${
                    active
                      ? 'scale-105 border border-[#E8F5E9]/30 bg-gradient-to-r from-[#D4AF37] via-[#9E8B35] to-[#2E7D32] font-bold text-[#0A140D] shadow-[0_4px_12px_rgba(46,125,79,0.45)]'
                      : 'border border-[#274834]/60 bg-[#0E1D14]/75 font-medium text-[#C4E3CC] hover:border-[#D4AF37]/40 active:scale-95'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible Category Accordions + 2-Column Menu Grid */}
      {groupedCategories.length === 0 ? (
        <div className="rounded-3xl border border-garba-lightGold/20 bg-garba-lightCard/80 p-8 text-center text-sm opacity-75 dark:border-garba-darkGold/20 dark:bg-garba-darkCard/80">
          {t.menu.noItemsFound}
        </div>
      ) : (
        <div className="space-y-5">
          {(() => {
            let visibleCardIndex = 0;
            return groupedCategories.map(({ category, items: catItems }) => {
              const isCollapsed = Boolean(collapsedCategories[category._id]);
              return (
              <section key={category._id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleCategory(category._id)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-r from-[#241A12]/90 via-[#1C150E]/85 to-[#241A12]/90 px-4 py-3 text-left shadow-[0_4px_16px_rgba(0,0,0,0.35)] transition hover:border-[#D4AF37]/55 dark:from-[#241A12]/90"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-[#F3DC8A] to-[#D4AF37]"
                    />
                    <h3 className="truncate font-serif text-[1.05rem] font-medium tracking-wide text-[#F5E6C8]">
                      {getLocalizedText(category.name)}
                    </h3>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full border border-[#D4AF37]/25 bg-[#D4AF37]/15 px-2.5 py-0.5 text-xs font-medium text-[#E6C665]">
                      {catItems.length} {t.cart.itemsCount}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#D4AF37] transition-transform duration-200 ${
                        isCollapsed ? 'rotate-0' : 'rotate-180'
                      }`}
                    />
                  </div>
                </button>

                {!isCollapsed && (
                  <div className="grid grid-cols-2 gap-3.5 pt-3">
                    {catItems.map((item) => {
                      const isFav = favorites.includes(item._id);
                      const soldOut = item.isAvailable === false;
                      const isPriority = visibleCardIndex++ < 4;

                      return (
                        <article
                          key={item._id}
                          onClick={() => onSelectItem(item)}
                          className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-gradient-to-b from-[#1C150F]/95 to-[#130E0A]/98 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.6)] transition-all duration-300 hover:border-[#D4AF37]/55 active:scale-[0.98] ${
                            soldOut ? 'opacity-80' : ''
                          }`}
                        >
                          {/* Image + Badges */}
                          <div className="relative aspect-[4/3] w-full overflow-hidden">
                            <MenuImage
                              src={item.imageUrl}
                              alt={getLocalizedText(item.name)}
                              priority={isPriority}
                              className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${
                                soldOut ? 'grayscale' : ''
                              }`}
                            />

                            {/* Top-left Dietary / Popular badges */}
                            <div className="absolute left-2.5 top-2.5 flex max-w-[calc(100%-3.25rem)] flex-col items-start gap-1">
                              {item.isPopular && (
                                <span className="rounded-full bg-[#D4AF37] px-2 py-0.5 text-[10px] font-bold text-[#12100E] shadow-sm">
                                  {t.menu.popularBadge}
                                </span>
                              )}
                              {item.isFasting && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-700/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                                  <Leaf className="h-2.5 w-2.5" />
                                  {t.menu.fastingBadge}
                                </span>
                              )}
                            </div>

                            {/* Top-right Heart button */}
                            <button
                              type="button"
                              aria-label="Toggle favorite"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavorite(item._id);
                              }}
                              className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${
                                  isFav ? 'fill-rose-500 text-rose-500' : 'text-white'
                                }`}
                              />
                            </button>

                            {soldOut && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                                <span className="rounded-full bg-black/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                                  {t.menu.outOfStock}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Card Body */}
                          <div className="flex flex-1 flex-col justify-between p-3">
                            <div>
                              <h4 className="mb-1 line-clamp-1 font-serif text-sm font-bold leading-snug tracking-tight text-[#FAF8F5] sm:text-base">
                                {getLocalizedText(item.name)}
                              </h4>
                              <span className="mb-2.5 inline-flex w-fit items-center gap-1 rounded-full border border-[#D4AF37]/20 bg-[#D4AF37]/10 px-2 py-0.5 text-[11px] text-[#C5A880]">
                                <Clock className="h-3 w-3 shrink-0 text-[#D4AF37]" />
                                {item.prepTimeMinutes || 10} {t.menu.minutes}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1.5 border-t border-[#D4AF37]/15 pt-1">
                              <span className="whitespace-nowrap text-[1.05rem] font-black tracking-tight text-[#D4AF37]">
                                {formatPrice(item.priceETB, usdRate)}
                              </span>
                              <span className="flex shrink-0 items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/20 px-2.5 py-1.5 text-xs font-semibold text-[#FDE68A] shadow-sm transition-all hover:bg-[#D4AF37]/35 active:scale-95">
                                {t.menu.detailsBtn}
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
            });
          })()}
        </div>
      )}
    </div>
  );
}
