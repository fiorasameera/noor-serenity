"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import { MotionConfig } from "framer-motion";

interface MotionModeContextValue {
  isCalmMode: boolean;
  isHydrated: boolean;
}

const MotionModeContext = createContext<MotionModeContextValue>({
  isCalmMode: false,
  isHydrated: false,
});

function subscribeHydrated() {
  return () => {};
}

function getHydratedSnapshot() {
  return true;
}

function getHydratedServerSnapshot() {
  return false;
}

function subscribeReducedMotion(callback: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => {
    mq.removeEventListener("change", callback);
  };
}

function getReducedMotionSnapshot(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function MotionModeProvider({ children }: { children: React.ReactNode }) {
  const isHydrated = useSyncExternalStore(
    subscribeHydrated,
    getHydratedSnapshot,
    getHydratedServerSnapshot
  );

  const isCalmMode = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  useEffect(() => {
    document.documentElement.dataset.calmMode = isCalmMode ? "true" : "false";
  }, [isCalmMode]);

  return (
    <MotionModeContext.Provider value={{ isCalmMode, isHydrated }}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </MotionModeContext.Provider>
  );
}

export function useMotionMode() {
  return useContext(MotionModeContext);
}
