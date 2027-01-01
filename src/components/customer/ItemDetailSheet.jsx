import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Heart,
  Leaf,
  MessageSquareHeart,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import MenuImage, { optimizeImageUrl } from './MenuImage.jsx';

export default function ItemDetailSheet({
  item,
  usdRate = 125,
  onClose,
  onGoToFeedback,
}) {
  const {
    lang,
    favorites,
    toggleFavorite,
    addToCart,
    formatPrice,
    getLocalizedText,
    t,
  } = useApp();

  const [selectedAddOnIds, setSelectedAddOnIds] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);

  // Reset state whenever a new item opens
  useEffect(() => {
    setSelectedAddOnIds([]);
    setQuantity(1);
    setZoomOpen(false);
  }, [item?._id]);

  // Hardware back button support via history pushState / popstate
  useEffect(() => {
    if (!item) return undefined;

    window.history.pushState({ garbaSheet: item._id }, '');
    const handlePopState = () => {
      onClose();
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [item, onClose]);

  const handleClose = () => {
    if (window.history.state?.garbaSheet) {
      window.history.back();
    } else {
      onClose();
    }
  };

  const selectedAddOns = useMemo(() => {
    if (!item?.addOns) return [];
    return item.addOns.filter((addon) =>
      selectedAddOnIds.includes(String(addon._id))
    );
  }, [item, selectedAddOnIds]);

  const unitPriceETB = useMemo(() => {
    if (!item) return 0;
    const addOnSum = selectedAddOns.reduce(
      (sum, a) => sum + Number(a.priceETB || 0),
      0
    );
    return Number((Number(item.priceETB || 0) + addOnSum).toFixed(2));
  }, [item, selectedAddOns]);

  const totalETB = Number((unitPriceETB * quantity).toFixed(2));

  const toggleAddOn = (addOnId) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(addOnId)
        ? prev.filter((id) => id !== addOnId)
        : [...prev, addOnId]
    );
  };

  const handleAddToCart = () => {
    if (!item || item.isAvailable === false) return;
    addToCart(item, quantity, selectedAddOns);
    handleClose();
  };

  const ingredientsList = useMemo(() => {
    if (!item?.ingredients) return [];
    return (
      item.ingredients[lang] ||
      item.ingredients.en ||
      item.ingredients.om ||
      item.ingredients.am ||
      []
    );
  }, [item, lang]);

  const nutrition = useMemo(() => {
    if (item?.nutritionProfile) return item.nutritionProfile;
    if (
      item?.macros &&
      (item.macros.kcal != null ||
        item.macros.protein != null ||
        item.macros.fat != null ||
        item.macros.carbs != null)
    ) {
      const proteinG = Number(item.macros.protein ?? 0);
      return {
        kcal: Number(item.macros.kcal ?? 0),
        proteinG,
        proteinDV: Math.min(100, Math.round((proteinG / 50) * 100)),
        calciumMg: 80,
        calciumDV: 8,
        ironMg: 2.0,
        ironDV: 11,
        carbsG: Number(item.macros.carbs ?? 0),
        fatG: Number(item.macros.fat ?? 0),
      };
    }
    return null;
  }, [item]);

  const healthBenefitsList = useMemo(() => {
    if (!item?.healthBenefits) return [];
    return (
      item.healthBenefits[lang] ||
      item.healthBenefits.en ||
      item.healthBenefits.om ||
      item.healthBenefits.am ||
      []
    );
  }, [item, lang]);

  return (
    <AnimatePresence>
      {item && (
        <div className="fixed inset-0 z-50 mx-auto flex max-w-[430px] items-end justify-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Bottom Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_e, info) => {
              if (info.offset.y > 110) {
                handleClose();
              }
            }}
            className="relative z-10 flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-[2rem] border-t border-garba-lightGold/25 bg-garba-lightBg text-garba-lightText shadow-2xl dark:border-garba-darkGold/25 dark:bg-garba-darkBg dark:text-garba-darkText"
          >
            {/* Drag Handle */}
            <div className="flex shrink-0 justify-center pt-3 pb-1">
              <div className="h-1.5 w-12 rounded-full bg-garba-lightGold/35 dark:bg-garba-darkGold/35" />
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-32">
              {/* Image + Tap to Zoom */}
              <div className="relative mt-2 aspect-[16/10] w-full overflow-hidden rounded-2xl">
                <MenuImage
                  src={item.imageUrl}
                  alt={getLocalizedText(item.name)}
                  width={720}
                  priority
                  className="h-full w-full object-cover"
                  iconSize="h-12 w-12"
                />
                <button
                  type="button"
                  onClick={() => item.imageUrl && setZoomOpen(true)}
                  aria-label="Zoom image"
                  className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close"
                  className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm"
                >
                  <X className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(item._id)}
                  aria-label="Toggle favorite"
                  className="absolute left-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      favorites.includes(item._id)
                        ? 'fill-rose-500 text-rose-500'
                        : 'text-white'
                    }`}
                  />
                </button>
              </div>

              {/* Title + Price + Badges */}
              <div className="mt-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold leading-snug">
                    {getLocalizedText(item.name)}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-garba-lightGold/15 px-2.5 py-0.5 text-[11px] font-semibold text-garba-lightGold dark:bg-garba-darkGold/15 dark:text-garba-darkGold">
                      <Clock className="h-3 w-3" />
                      {item.prepTimeMinutes || 10} {t.menu.minutes}
                    </span>
                    {item.isPopular && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <Sparkles className="h-3 w-3" />
                        {t.menu.popularBadge}
                      </span>
                    )}
                    {item.isFasting && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <Leaf className="h-3 w-3" />
                        {t.menu.fastingBadge}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-garba-lightGold dark:text-garba-darkGold">
                    {formatPrice(unitPriceETB, usdRate)}
                  </p>
                </div>
              </div>

              {/* Description */}
              {getLocalizedText(item.description) && (
                <p className="mt-3 text-sm leading-relaxed opacity-80">
                  {getLocalizedText(item.description)}
                </p>
              )}

              {/* Magic Health & Nutrition Showcase Card */}
              {nutrition && (
                <div className="mt-4 rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-b from-[#241A12]/90 to-[#18130E]/95 p-4 text-[#FAF8F5] shadow-inner">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                      <h3 className="font-serif text-sm font-bold text-[#F5E6C8]">
                        {t.menu.nutritionProfile}
                      </h3>
                    </div>
                    <span className="rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#F3DC8A]">
                      {nutrition.kcal} kcal
                    </span>
                  </div>

                  {/* Animated Golden Percentage Bars */}
                  <div className="mt-3.5 space-y-2.5">
                    {[
                      {
                        label: t.menu.protein,
                        value: `${nutrition.proteinG}g`,
                        dv: nutrition.proteinDV,
                        barClass: 'from-[#F3DC8A] to-[#D4AF37]',
                      },
                      {
                        label: t.menu.calcium,
                        value: `${nutrition.calciumMg}mg`,
                        dv: nutrition.calciumDV,
                        barClass: 'from-amber-300 to-amber-500',
                      },
                      {
                        label: t.menu.iron,
                        value: `${nutrition.ironMg}mg`,
                        dv: nutrition.ironDV,
                        barClass: 'from-[#E6C665] to-[#B38F28]',
                      },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-[#FAF8F5]/85">
                            {row.label}
                          </span>
                          <span className="font-semibold text-[#E6C665]">
                            {row.value} • {row.dv}% {t.menu.dailyValue}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, row.dv)}%` }}
                            transition={{ duration: 0.65, ease: 'easeOut' }}
                            className={`h-full rounded-full bg-gradient-to-r ${row.barClass}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Health & Body Benefits Pills */}
                  {healthBenefitsList.length > 0 && (
                    <div className="mt-3.5 border-t border-[#D4AF37]/20 pt-3">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#E6C665]/80">
                        {t.menu.healthBenefits}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {healthBenefitsList.map((benefit, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.12)]"
                          >
                            {benefit}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Ingredients Checklist */}
              {ingredientsList.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider opacity-70">
                    {t.menu.ingredients}
                  </h3>
                  <ul className="mt-2 grid grid-cols-2 gap-1.5">
                    {ingredientsList.map((ing, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-1.5 text-xs opacity-85"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0 text-garba-lightGold dark:text-garba-darkGold" />
                        <span className="truncate">{ing}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Interactive Add-Ons */}
              {item.addOns?.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider opacity-70">
                    {t.menu.addOns}
                  </h3>
                  <div className="mt-2 space-y-2">
                    {item.addOns.map((addon) => {
                      const id = String(addon._id);
                      const checked = selectedAddOnIds.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleAddOn(id)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                            checked
                              ? 'border-garba-lightGold bg-garba-lightGold/10 dark:border-garba-darkGold dark:bg-garba-darkGold/10'
                              : 'border-garba-lightGold/20 bg-garba-lightCard dark:border-garba-darkGold/20 dark:bg-garba-darkCard'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                                checked
                                  ? 'border-garba-lightGold bg-garba-lightGold text-white dark:border-garba-darkGold dark:bg-garba-darkGold dark:text-garba-darkBg'
                                  : 'border-garba-lightGold/40'
                              }`}
                            >
                              {checked && <Check className="h-3.5 w-3.5" />}
                            </span>
                            <span className="font-medium">
                              {getLocalizedText(addon.name)}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-garba-lightGold dark:text-garba-darkGold">
                            +{formatPrice(addon.priceETB, usdRate)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Give us feedback link */}
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onGoToFeedback();
                }}
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-garba-lightGold hover:underline dark:text-garba-darkGold"
              >
                <MessageSquareHeart className="h-3.5 w-3.5" />
                {t.feedback.title}
              </button>
            </div>

            {/* Sticky Bottom Action Bar */}
            <div className="border-t border-garba-lightGold/20 bg-garba-lightCard/95 px-5 py-3.5 backdrop-blur-md dark:border-garba-darkGold/20 dark:bg-garba-darkCard/95">
              <div className="flex items-center gap-3">
                {/* Quantity Selector */}
                <div className="flex items-center rounded-2xl border border-garba-lightGold/30 px-2 py-1.5 dark:border-garba-darkGold/30">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-1 opacity-80 hover:opacity-100"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-7 text-center text-sm font-bold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                    aria-label="Increase quantity"
                    className="p-1 opacity-80 hover:opacity-100"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Add to Order Button */}
                <button
                  type="button"
                  disabled={item.isAvailable === false}
                  onClick={handleAddToCart}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-garba-lightGold px-4 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-garba-darkGold dark:text-garba-darkBg"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>
                    {item.isAvailable === false
                      ? t.menu.outOfStock
                      : `${t.menu.addToCart} • ${formatPrice(totalETB, usdRate)}`}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>

          {/* Image Lightbox */}
          {zoomOpen && item.imageUrl && (
            <div
              onClick={() => setZoomOpen(false)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
            >
              <button
                type="button"
                aria-label="Close zoom"
                onClick={() => setZoomOpen(false)}
                className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={optimizeImageUrl(item.imageUrl, 720)}
                alt={getLocalizedText(item.name)}
                className="max-h-[85vh] max-w-full rounded-2xl object-contain"
              />
            </div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
