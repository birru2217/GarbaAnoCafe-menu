import { AnimatePresence, motion } from 'framer-motion';
import BrandLogo from '../common/BrandLogo.jsx';
import { useMenuData } from '../../hooks/useMenuData.js';
import { useApp } from '../../context/AppContext.jsx';

export default function LuxuryProcessingModal({
  isOpen,
  title,
  subtitle,
  logoUrl: logoUrlProp,
}) {
  const { data } = useMenuData();
  const { t } = useApp();
  const logoUrl = logoUrlProp ?? data?.settings?.logoUrl ?? '';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 px-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-live="polite"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 8 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="relative w-full max-w-[320px] overflow-hidden rounded-3xl border border-[#D4AF37]/45 bg-[#18130E]/95 p-8 text-center shadow-[0_25px_60px_rgba(0,0,0,0.85),0_0_35px_rgba(212,175,55,0.3)]"
          >
            {/* Subtle ambient top glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 left-1/2 h-32 w-32 -translate-x-1/2 rounded-full bg-[#D4AF37]/20 blur-2xl"
            />

            {/* Dual Counter-Rotating Glowing Golden Rings + Center BrandLogo */}
            <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
              {/* Outer Ring (Clockwise) */}
              <div
                aria-hidden="true"
                className="absolute inset-0 animate-[spin_4s_linear_infinite] rounded-full border-2 border-dashed border-[#D4AF37]/70 shadow-[0_0_20px_rgba(212,175,55,0.3)]"
              />

              {/* Inner Ring (Counter-Clockwise) */}
              <div
                aria-hidden="true"
                className="absolute h-[88px] w-[88px] animate-[spin_2.5s_linear_infinite_reverse] rounded-full border-2 border-b-[#B38F28] border-l-transparent border-r-transparent border-t-[#FDE68A]"
              />

              {/* Center Branded Logo Medallion */}
              <div className="relative flex h-16 w-16 animate-pulse items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#241A12] p-2 shadow-inner">
                <BrandLogo logoUrl={logoUrl} size="md" className="rounded-full" />
              </div>
            </div>

            {/* Title & Subtitle with 3 Pulsing Golden Dots */}
            <h3 className="mt-6 font-serif text-lg font-medium tracking-wide text-[#FAF8F5]">
              {title}
            </h3>

            <p className="mt-2 text-xs font-medium text-[#E6C665]/85">
              {subtitle || t.feedback.pleaseWait}
            </p>

            <div
              aria-hidden="true"
              className="mt-3 flex items-center justify-center gap-1.5"
            >
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#D4AF37] [animation-delay:0ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F3DC8A] [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#D4AF37] [animation-delay:300ms]" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
