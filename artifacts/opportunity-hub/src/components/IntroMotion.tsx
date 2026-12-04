import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useAppSettings } from '@/lib/settings';

export function IntroMotion({
  visible,
  onComplete,
}: {
  visible: boolean;
  onComplete: () => void;
}) {
  const { settings } = useAppSettings();
  const durationMs = Math.min(Math.max(settings.intro_duration_ms || 2600, 1500), 6000);
  const primary = settings.primary_color || '#059669';
  const accent = settings.accent_color || '#F59E0B';

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(onComplete, durationMs);
    return () => window.clearTimeout(timer);
  }, [visible, durationMs, onComplete]);

  const brandWords = (settings.brand_name || 'OPPORTUNITY HUB').split(/\s+/);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="oh-intro-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#022C22] px-6 text-white"
          data-testid="intro-motion-overlay"
        >
          {/* Pure luminous ambient glows */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 0.9, scale: 1.15 }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
            className="pointer-events-none absolute -top-32 left-1/2 h-[460px] w-[460px] -translate-x-1/2 rounded-full blur-[130px]"
            style={{ backgroundColor: primary }}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 0.45, scale: 1 }}
            transition={{ duration: 1.8, delay: 0.25, ease: 'easeOut' }}
            className="pointer-events-none absolute -bottom-28 right-1/4 h-[340px] w-[340px] rounded-full blur-[120px]"
            style={{ backgroundColor: accent }}
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)',
              backgroundSize: '26px 26px',
            }}
          />

          <button
            type="button"
            onClick={onComplete}
            data-testid="button-skip-intro"
            className="absolute right-5 top-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:bg-white/20"
          >
            Passer l’intro <ArrowRight size={13} />
          </button>

          <div className="relative z-10 flex max-w-2xl flex-col items-center text-center">
            {/* Animated Geometric Emblem */}
            <motion.div
              initial={{ scale: 0.4, opacity: 0, rotate: -35 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 160, damping: 16 }}
              className="relative mb-8 flex h-28 w-28 items-center justify-center rounded-[2rem] bg-white/10 shadow-[0_24px_80px_-15px_rgba(0,0,0,0.65)] ring-2 ring-white/25 backdrop-blur-xl"
            >
              {settings.logo_url?.trim() ? (
                <img
                  src={settings.logo_url}
                  alt={settings.brand_name}
                  className="h-20 w-20 rounded-2xl object-cover"
                />
              ) : (
                <svg
                  width="74"
                  height="74"
                  viewBox="0 0 64 64"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="27"
                    stroke={accent}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="20"
                    stroke="#FFFFFF"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                    style={{ originX: '32px', originY: '32px' }}
                  />
                  <motion.path
                    d="M32 11L37.5 26.5L53 32L37.5 37.5L32 53L26.5 37.5L11 32L26.5 26.5L32 11Z"
                    fill="#FFFFFF"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.35, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    style={{ originX: '32px', originY: '32px' }}
                  />
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="5.5"
                    fill={accent}
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 1.25, 1] }}
                    transition={{ delay: 0.65, duration: 0.45 }}
                  />
                </svg>
              )}
            </motion.div>

            {/* Kinetic Bold Brand Title */}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              {brandWords.map((word, index) => (
                <motion.span
                  key={`${word}-${index}`}
                  initial={{ y: 28, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    delay: 0.4 + index * 0.16,
                    duration: 0.6,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl"
                >
                  {index === brandWords.length - 1 && brandWords.length > 1 ? (
                    <span style={{ color: accent }}>{word}</span>
                  ) : (
                    word
                  )}
                </motion.span>
              ))}
            </div>

            {/* Golden Divider Line */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 0.85, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="my-5 h-1 w-28 rounded-full"
              style={{ backgroundColor: accent }}
            />

            {/* Slogan Reveal */}
            <motion.p
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 1.0, duration: 0.65, ease: 'easeOut' }}
              className="font-fancy max-w-lg text-lg font-bold leading-relaxed text-emerald-50 sm:text-2xl"
            >
              {settings.slogan}
            </motion.p>

            {/* Progress Bar */}
            <div className="mt-10 h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: durationMs / 1000, ease: 'easeInOut' }}
                className="h-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${primary}, ${accent})`,
                }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
