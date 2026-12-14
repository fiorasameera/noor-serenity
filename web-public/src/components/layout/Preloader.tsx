"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MOSQUE_MOTTO } from "@/data";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { OctagonCalligraphyFrame } from "@/components/motion/IslamicPatternSvg";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";

export function Preloader() {
  const { isCalmMode, isHydrated } = useMotionMode();
  const { profile } = usePublicSite();
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isHydrated || isCalmMode) return;

    const start = performance.now();
    const duration = 700;
    let frameId = 0;
    let closeTimer: number | undefined;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      setProgress(Math.round(ratio * 100));
      if (ratio < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        closeTimer = window.setTimeout(() => setVisible(false), 120);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameId);
      if (closeTimer !== undefined) {
        window.clearTimeout(closeTimer);
      }
    };
  }, [isCalmMode, isHydrated]);

  if (isCalmMode) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 0 }}
          exit={{ y: "-100%" }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-emerald-deep px-6 text-center text-limestone"
          aria-label="Pembuka Masjid Jami Royal Campaka"
        >
          <div className="relative flex flex-col items-center">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 0.45, rotate: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="pointer-events-none absolute -inset-16 flex items-center justify-center"
            >
              <OctagonCalligraphyFrame className="h-72 w-72 sm:h-80 sm:w-80" />
            </motion.div>

            <p className="typo-bab text-gold-light">
              {profile.name}
            </p>

            <p
              lang="ar"
              dir="rtl"
              className="typo-ar-preloader mt-5 text-gold-light"
            >
              {MOSQUE_MOTTO.arabic}
            </p>

            <p className="font-editorial mt-3 text-lg italic text-limestone/90 sm:text-2xl">
              “{MOSQUE_MOTTO.meaning}”
            </p>
          </div>

          <div className="mt-10 flex w-60 flex-col items-center gap-3">
            <div className="h-1 w-full overflow-hidden rounded-full bg-limestone/20">
              <div
                className="h-full origin-left bg-gold transition-transform duration-75"
                style={{ transform: `scaleX(${progress / 100})` }}
              />
            </div>
            <div className="flex w-full items-center justify-between text-xs uppercase tracking-[0.18em] text-limestone/80">
              <span className="tabular-nums-strict font-mono-tech">{progress}%</span>
              <button
                type="button"
                onClick={() => setVisible(false)}
                className="min-h-11 px-2 font-semibold text-gold-light transition-colors hover:text-limestone"
              >
                Lewati →
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
