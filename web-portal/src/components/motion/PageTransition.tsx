import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { EASE_OUT_EXPO, TRANSITION_INSTANT } from "../../lib/motionTokens";

export function PageTransition({
  transitionKey,
  children,
}: {
  transitionKey: string;
  children: ReactNode;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      key={transitionKey}
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={prefersReduced ? TRANSITION_INSTANT : { duration: 0.22, ease: EASE_OUT_EXPO }}
    >
      {children}
    </motion.div>
  );
}

export function BlurFade({
  delay = 0,
  className = "",
  children,
}: {
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReduced
          ? TRANSITION_INSTANT
          : { duration: 0.26, delay, ease: EASE_OUT_EXPO }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
