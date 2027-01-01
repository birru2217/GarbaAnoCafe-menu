import { Heart, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import MenuImage from '../../components/customer/MenuImage.jsx';

const EMPTY_COPY = {
  en: {
    title: 'Your Favorite Collection is Empty',
    cta: 'Explore Menu',
  },
  om: {
    title: 'Nyaata Jaallatte Hin Qabdu',
    cta: 'Meenuu Ilaali',
  },
  am: {
    title: 'የተወደዱ ምግቦች ስብስብ ባዶ ነው',
    cta: 'ሜኑውን ይመልከቱ',
  },
};

export default function FavoritesPage({
  items = [],
  usdRate = 125,
  onSelectItem,
  onExploreMenu,
}) {
  const {
    lang,
    favorites,
    toggleFavorite,
    formatPrice,
    getLocalizedText,
    t,
  } = useApp();

  const savedItems = items.filter((item) => favorites.includes(item._id));
  const emptyText = EMPTY_COPY[lang] || EMPTY_COPY.en;

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-bold">{t.nav.favorites}</h2>
        <span className="rounded-full bg-garba-lightGold/15 px-3 py-1 text-xs font-bold text-garba-lightGold dark:bg-garba-darkGold/15 dark:text-garba-darkGold">
          {savedItems.length}
        </span>
      </div>

      {savedItems.length === 0 ? (
        <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/30 bg-gradient-to-b from-[#241A12]/90 via-[#1A140F]/80 to-[#12100E]/95 p-8 text-center shadow-[0_12px_36px_rgba(212,175,55,0.12)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 left-1/2 h-36 w-36 -translate-x-1/2 rounded-full bg-[#D4AF37]/15 blur-2xl"
          />

          <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#D4AF37] shadow-[0_0_25px_rgba(212,175,55,0.35)]">
            <Heart className="h-9 w-9 animate-pulse" />
          </div>

          <h3 className="mt-5 font-serif text-lg font-bold text-[#F5E6C8]">
            {emptyText.title}
          </h3>
          <p className="mx-auto mt-2 max-w-[260px] text-xs leading-relaxed text-[#F5EFE6]/75">
            {t.menu.favoritesEmpty}
          </p>

          {onExploreMenu && (
            <button
              type="button"
              onClick={onExploreMenu}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F28] px-6 py-2.5 text-sm font-semibold text-[#12100E] shadow-md shadow-[#D4AF37]/25 transition-transform active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              <span>{emptyText.cta}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5">
          {savedItems.map((item) => (
            <article
              key={item._id}
              onClick={() => onSelectItem(item)}
              className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#1B1612]/90 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.5)] transition hover:border-[#D4AF37]/50 active:scale-[0.98]"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <MenuImage
                  src={item.imageUrl}
                  alt={getLocalizedText(item.name)}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <button
                  type="button"
                  aria-label="Remove favorite"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(item._id);
                  }}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md"
                >
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                </button>
              </div>
              <div className="flex flex-1 flex-col justify-between p-3">
                <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug text-[#FAF8F5]">
                  {getLocalizedText(item.name)}
                </h3>
                <p className="mt-2 text-sm font-semibold text-[#D4AF37]">
                  {formatPrice(item.priceETB, usdRate)}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
