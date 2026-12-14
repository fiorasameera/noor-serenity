export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export const SPRING_GENTLE = {
  type: "spring" as const,
  stiffness: 280,
  damping: 28,
  mass: 1,
};

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

export const TRANSITION_INSTANT = {
  duration: 0.01,
} as const;
