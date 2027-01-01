import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

export default function OfflineScreen({
  hasCachedMenu = false,
  onContinueBrowsing,
  onRecovered,
}) {
  const { isCheckingNetwork, checkConnectivity, t } = useApp();
  const [showTips, setShowTips] = useState(false);

  const handleTryAgain = async () => {
    const recovered = await checkConnectivity();
    if (recovered && onRecovered) {
      onRecovered();
    }
  };

  const handleOpenSettings = () => {
    if (
      typeof window !== 'undefined' &&
      typeof window.AndroidBridge?.openNetworkSettings === 'function'
    ) {
      try {
        window.AndroidBridge.openNetworkSettings();
        return;
      } catch {
        // Fallback to inline tips if bridge fails
      }
    }
    setShowTips((prev) => !prev);
  };

  const quickSteps = Array.isArray(t.wifiQuickSteps)
    ? t.wifiQuickSteps
    : [
        '1. Swipe down from top of your screen',
        '2. Turn on Mobile Data or Wi-Fi',
        '3. Tap Try Again',
      ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 flex min-h-[100dvh] w-full items-center justify-center overflow-y-auto bg-[#FAF8F5] px-4 py-8 text-[#1E1612] dark:bg-[#12100E] dark:bg-hexagon-dark dark:text-[#FAF8F5]"
    >
      {/* Ambient Background Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        {/* Light mode soft warm ambient circles */}
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#D4AF37]/12 blur-3xl dark:bg-[#D4AF37]/10" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#C89B3C]/15 blur-3xl dark:bg-[#B38F28]/10" />
      </div>

      {/* Elevated Luxury Card */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: 'spring', damping: 24, stiffness: 260 }}
        className="relative z-10 w-full max-w-[390px] overflow-hidden rounded-[2rem] border border-[#D4AF37]/25 bg-[#FFFFFF] p-7 text-center shadow-[0_24px_60px_rgba(30,22,18,0.12)] dark:border-[#D4AF37]/30 dark:bg-[#1A130D] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
      >
        {/* Subtle top gold rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#D4AF37]/70 to-transparent"
        />

        {/* 3D Glossy Wi-Fi-Off Emblem */}
        <div className="mb-5">
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D4AF37] via-[#B38F28] to-[#5C4010] shadow-[0_14px_30px_rgba(212,175,55,0.38)]"
          >
            {/* Inner glossy highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[1px] rounded-[15px] bg-gradient-to-b from-white/30 via-transparent to-black/25"
            />
            <WifiOff className="relative h-9 w-9 text-[#FFFDF7] drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]" />
          </motion.div>
          {/* Floating shadow beneath emblem */}
          <div
            aria-hidden="true"
            className="mx-auto mt-3 h-2.5 w-14 rounded-full bg-[#5C4010]/20 blur-sm dark:bg-black/60"
          />
        </div>

        {/* Status Pill */}
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/15 px-3 py-1 text-xs font-bold tracking-wider text-rose-500 dark:text-rose-400">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
          </span>
          <span>{t.offlineMode}</span>
        </div>

        {/* Typography */}
        <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1E1612] dark:text-[#FAF8F5]">
          {t.turnOnInternet}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-[#1E1612]/70 dark:text-[#FAF8F5]/75">
          {t.offlineDesc}
        </p>

        {/* Action Buttons */}
        <div className="mt-6 space-y-3">
          {/* Primary Radiant Gold 3D Button */}
          <button
            type="button"
            onClick={handleTryAgain}
            disabled={isCheckingNetwork}
            className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#B38F28] px-5 py-3.5 text-sm font-extrabold tracking-wide text-[#12100E] shadow-[0_10px_24px_rgba(212,175,55,0.35)] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-70"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full"
            />
            {isCheckingNetwork ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.checkingNetwork || t.tryAgain}</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 transition-transform group-hover:rotate-90" />
                <span>{t.tryAgain}</span>
              </>
            )}
          </button>

          {/* Secondary Clean Pill Button */}
          <button
            type="button"
            onClick={handleOpenSettings}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#FAF8F5] px-5 py-3 text-xs font-bold text-[#6E5111] transition hover:border-[#D4AF37]/60 hover:bg-[#D4AF37]/10 active:scale-[0.98] dark:border-[#D4AF37]/30 dark:bg-[#241B12] dark:text-[#F3DC8A] dark:hover:bg-[#D4AF37]/15"
          >
            <Wifi className="h-4 w-4 text-[#B38F28] dark:text-[#D4AF37]" />
            <span>{t.turnOnWifiData}</span>
          </button>
        </div>

        {/* Expandable Quick Steps Tip */}
        <AnimatePresence initial={false}>
          {showTips && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: 'auto', marginTop: 14 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#FAF8F5] p-3.5 text-left text-xs leading-relaxed text-[#1E1612]/80 dark:border-[#D4AF37]/20 dark:bg-[#120E0A] dark:text-[#FAF8F5]/80">
                <ul className="space-y-1.5 font-medium">
                  {quickSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Smart Customer Menu Fallback */}
        {hasCachedMenu && onContinueBrowsing && (
          <button
            type="button"
            onClick={onContinueBrowsing}
            className="mt-5 inline-flex items-center justify-center text-xs font-semibold text-[#9A7415] underline-offset-4 transition hover:underline dark:text-[#E6C665]"
          >
            {t.browseSavedMenu}
          </button>
        )}
      </motion.div>
    </motion.div>
  );
}
