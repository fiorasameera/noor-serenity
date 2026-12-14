import { useMotionValueEvent, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useState } from "react";

export function AnimatedNumber({
  value,
  format,
  className = "",
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);
  const spring = useSpring(value, { stiffness: 180, damping: 26, mass: 0.8 });

  useEffect(() => {
    if (prefersReduced) {
      spring.jump(value);
      return;
    }
    spring.set(value);
  }, [value, prefersReduced, spring]);

  useMotionValueEvent(spring, "change", (latest) => {
    setDisplayValue(Math.round(latest));
  });

  return (
    <span className={`tabular-nums ${className}`.trim()}>
      {format(prefersReduced ? value : displayValue)}
    </span>
  );
}
