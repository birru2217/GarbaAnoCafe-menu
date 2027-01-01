import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Rocket, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

/**
 * Floating luxury golden PWA update banner shown when a new Service Worker
 * is installed and waiting to activate.
 */
export default function UpdateBanner() {
  const { updateAvailable, applyUpdate, t } = useApp();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (updateAvailable) {
      setDismissed(false);
    }
  }, [updateAvailable]);

  const visible = Boolean(updateAvailable && !dismissed);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -36, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -28, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className="fixed top-3 inset-x-3 z-50 max-w-[420px] mx-auto"
        >
          <div className="rounded-2xl p-3 bg-gradient-to-r from-[#241A12]/95 via-[#1E150E]/95 to-[#241A12]/95 border-2 border-[#D4AF37] shadow-[0_10px_35px_rgba(212,175,55,0.45)] flex items-center justify-between gap-2.5 backdrop-blur-xl text-[#FAF8F5]">
            {/* Left: Animated Icon + Update Copy */}
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-[0_0_16px_rgba(212,175,55,0.65)]">
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.25, 1], opacity: [0.5, 0, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 rounded-full border border-[#F3DC8A]"
                />
                <motion.div
                  animate={{ y: [0, -1.5, 0], rotate: [0, 6, -4, 0] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Rocket className="h-4 w-4" />
                </motion.div>
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-extrabold tracking-wide text-[#F3DC8A]">
                  {t.updateAvailable || 'New Version Available!'}
                </p>
                <p className="truncate text-[11px] text-[#E6D5B8]/85">
                  {t.updateSubtitle || 'Tap to apply latest updates instantly'}
                </p>
              </div>
            </div>

            {/* Right: CTA + Dismiss */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={applyUpdate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F28] text-[#12100E] font-black text-xs active:scale-95 shadow-md transition hover:brightness-105"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.updateNow || 'Update Now'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDismissed(true)}
                aria-label="Dismiss update banner"
                className="rounded-lg p-1 text-[#CDB085] transition hover:bg-[#D4AF37]/15 hover:text-[#FAF8F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
