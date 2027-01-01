import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  MapPin,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import LuxuryProcessingModal from './LuxuryProcessingModal.jsx';

export default function CartDrawer({
  isOpen,
  usdRate = 125,
  onClose,
  onOrderPlaced,
  onOfflineOrderAttempt,
}) {
  const {
    cart,
    cartTotalETB,
    tableNumber,
    setTableNumber,
    updateQty,
    removeFromCart,
    clearCart,
    setActiveOrderCode,
    formatPrice,
    getLocalizedText,
    isOnline,
    t,
  } = useApp();

  const [customerNote, setCustomerNote] = useState('');
  const [savedQrTable, setSavedQrTable] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isVerifiedQrTable = Boolean(
    tableNumber && tableNumber.trim() && tableNumber !== 'Takeaway'
  );

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;

    if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      onClose();
      if (onOfflineOrderAttempt) {
        onOfflineOrderAttempt();
      }
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        tableNumber: tableNumber?.trim() || 'Takeaway',
        customerNote: customerNote.trim(),
        items: cart.map((entry) => ({
          menuItemId: entry.item._id,
          quantity: entry.quantity,
          selectedAddOnIds: (entry.selectedAddOns || []).map((a) => String(a._id)),
        })),
      };

      const [{ data }] = await Promise.all([
        apiClient.post('/api/orders', payload),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);
      setActiveOrderCode(data.order.orderCode);
      clearCart();
      setCustomerNote('');
      onClose();
      if (onOrderPlaced) {
        onOrderPlaced(data.order);
      }
    } catch (err) {
      const isNetworkErr =
        err?.code === 'ERR_NETWORK' ||
        err?.message === 'Network Error' ||
        !err?.response;
      if (isNetworkErr && onOfflineOrderAttempt) {
        onClose();
        onOfflineOrderAttempt();
        return;
      }
      setErrorMsg(
        err.response?.data?.message ||
          t.cart.orderError ||
          'Could not send order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 mx-auto flex max-w-[430px] items-end justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-[2rem] border-t border-garba-lightGold/25 bg-garba-lightBg text-garba-lightText shadow-2xl dark:border-garba-darkGold/25 dark:bg-garba-darkBg dark:text-garba-darkText"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-garba-lightGold/15 px-5 py-4 dark:border-garba-darkGold/15">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-garba-lightGold dark:text-garba-darkGold" />
                <h2 className="font-serif text-lg font-bold">{t.cart.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    {t.cart.clear}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close cart"
                  className="rounded-full p-1.5 opacity-70 hover:opacity-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <form onSubmit={handlePlaceOrder} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 pb-32">
                {cart.length === 0 ? (
                  <p className="py-10 text-center text-sm opacity-70">
                    {t.cart.empty}
                  </p>
                ) : (
                  <>
                    <div className="space-y-3">
                      {cart.map((entry) => (
                        <div
                          key={entry.cartKey}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-garba-lightGold/20 bg-garba-lightCard p-3.5 dark:border-garba-darkGold/20 dark:bg-garba-darkCard"
                        >
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-bold leading-snug">
                              {getLocalizedText(entry.item.name)}
                            </h3>
                            {entry.selectedAddOns?.length > 0 && (
                              <p className="mt-0.5 text-[11px] opacity-70">
                                +{' '}
                                {entry.selectedAddOns
                                  .map((a) => getLocalizedText(a.name))
                                  .join(', ')}
                              </p>
                            )}
                            <p className="mt-1 text-xs font-bold text-garba-lightGold dark:text-garba-darkGold">
                              {formatPrice(entry.unitPriceETB * entry.quantity, usdRate)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <div className="flex items-center gap-2.5 rounded-xl border border-[#D4AF37]/35 bg-[#251B12] p-1 shadow-inner">
                              <button
                                type="button"
                                onClick={() => updateQty(entry.cartKey, entry.quantity - 1)}
                                aria-label="Decrease quantity"
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37]/20 text-base font-black text-[#F5E6C8] transition-all hover:bg-[#D4AF37]/35 active:scale-90"
                              >
                                <Minus className="h-3.5 w-3.5 stroke-[3]" />
                              </button>
                              <span className="min-w-[20px] scale-105 select-none text-center text-base font-black text-[#FAF8F5]">
                                {entry.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(entry.cartKey, entry.quantity + 1)}
                                aria-label="Increase quantity"
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37]/20 text-base font-black text-[#F5E6C8] transition-all hover:bg-[#D4AF37]/35 active:scale-90"
                              >
                                <Plus className="h-3.5 w-3.5 stroke-[3]" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCart(entry.cartKey)}
                              aria-label="Remove item"
                              className="ml-1 p-1.5 text-rose-400 transition hover:text-rose-300 active:scale-90"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* Prominent + Add More Items Button */}
                      <button
                        type="button"
                        onClick={onClose}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/50 py-2.5 text-sm font-medium text-[#9A7415] transition-all hover:bg-[#D4AF37]/10 active:scale-[0.99] dark:text-[#E6C665]"
                      >
                        <Plus className="h-4 w-4 text-[#D4AF37]" />
                        <span>{t.cart.addMoreItems}</span>
                      </button>
                    </div>

                    {/* Verified Table Badge OR Table / Takeaway Selector */}
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider opacity-70">
                        {t.cart.tableNumber}
                      </label>
                      {isVerifiedQrTable ? (
                        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-4 py-2.5 text-sm font-medium text-garba-lightText dark:text-[#FAF8F5]">
                          <span className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                            <span>
                              {t.tableLabel} #{tableNumber} • {t.cart.verifiedTable}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSavedQrTable(tableNumber);
                              setTableNumber('Takeaway');
                            }}
                            className="shrink-0 text-[11px] font-semibold text-[#9A7415] underline-offset-2 hover:underline dark:text-[#F3DC8A]"
                          >
                            {t.cart.switchToTakeaway}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-1.5 flex gap-2">
                          <input
                            type="text"
                            value={tableNumber}
                            onChange={(e) => setTableNumber(e.target.value)}
                            placeholder={t.cart.tablePlaceholder || 'e.g. 5 or Takeaway'}
                            required
                            maxLength={40}
                            className="flex-1 rounded-xl border border-garba-lightGold/25 bg-garba-lightCard px-3.5 py-2.5 text-sm outline-none focus:border-garba-lightGold dark:border-garba-darkGold/25 dark:bg-garba-darkCard dark:focus:border-garba-darkGold"
                          />
                          <button
                            type="button"
                            onClick={() => setTableNumber('Takeaway')}
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                              tableNumber === 'Takeaway'
                                ? 'border-garba-lightGold bg-garba-lightGold/15 text-garba-lightGold dark:border-garba-darkGold dark:bg-garba-darkGold/15 dark:text-garba-darkGold'
                                : 'border-garba-lightGold/25 opacity-75'
                            }`}
                          >
                            {t.takeaway}
                          </button>
                          {savedQrTable && (
                            <button
                              type="button"
                              onClick={() => setTableNumber(savedQrTable)}
                              className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-2 text-xs font-semibold text-[#9A7415] dark:text-[#F3DC8A]"
                            >
                              #{savedQrTable}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Special Note */}
                    <div>
                      <textarea
                        rows={2}
                        value={customerNote}
                        onChange={(e) => setCustomerNote(e.target.value)}
                        placeholder={t.cart.notePlaceholder}
                        maxLength={500}
                        className="w-full rounded-xl border border-garba-lightGold/25 bg-garba-lightCard px-3.5 py-2.5 text-sm outline-none focus:border-garba-lightGold dark:border-garba-darkGold/25 dark:bg-garba-darkCard dark:focus:border-garba-darkGold"
                      />
                    </div>
                  </>
                )}

                {errorMsg && (
                  <p className="rounded-xl bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errorMsg}
                  </p>
                )}
              </div>

              {/* Footer */}
              {cart.length > 0 && (
                <div className="border-t border-garba-lightGold/20 bg-garba-lightCard/95 px-5 py-4 backdrop-blur-md dark:border-garba-darkGold/20 dark:bg-garba-darkCard/95">
                  <div className="mb-3 flex items-center justify-between text-sm">
                    <span className="font-semibold opacity-75">{t.cart.total}</span>
                    <span className="text-lg font-bold text-garba-lightGold dark:text-garba-darkGold">
                      {formatPrice(cartTotalETB, usdRate)}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#B38F28] px-4 py-3.5 text-sm font-extrabold tracking-wide text-[#12100E] shadow-[0_8px_24px_rgba(212,175,55,0.35)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                    />
                    <Send className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    <span>{submitting ? t.cart.placing : t.cart.placeOrder}</span>
                  </button>
                </div>
              )}
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    <LuxuryProcessingModal
      isOpen={submitting}
      title={t.feedback.sendingOrder}
      subtitle={t.feedback.connectingKitchen}
    />
    </>
  );
}
