import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { EASE_OUT_EXPO, SPRING_SNAPPY, TRANSITION_INSTANT } from "../lib/motionTokens";
import { useToastStore, type ToastItem } from "../store/useToastStore";

function ToastCard({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const [actionBusy, setActionBusy] = useState(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (item.durationMs <= 0) return;
    const timer = window.setTimeout(() => {
      dismiss(item.id);
    }, item.durationMs);
    return () => window.clearTimeout(timer);
  }, [item.id, item.durationMs, dismiss]);

  const palette =
    item.kind === "error"
      ? "border-error/45 bg-error-container text-on-error-container"
      : item.kind === "success"
        ? "border-tertiary/45 bg-[#0B3B2B] text-[#FAF6EE]"
        : "border-outline/30 bg-surface text-on-surface";

  const Icon =
    item.kind === "error" ? AlertTriangle : item.kind === "success" ? CheckCircle2 : Info;

  async function onActionClick() {
    if (!item.action || actionBusy) return;
    setActionBusy(true);
    try {
      await item.action.onClick();
      dismiss(item.id);
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <motion.div
      layout
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={
        prefersReduced
          ? { opacity: 0, transition: TRANSITION_INSTANT }
          : { opacity: 0, y: 8, scale: 0.96, transition: { duration: 0.15, ease: EASE_OUT_EXPO } }
      }
      transition={prefersReduced ? TRANSITION_INSTANT : SPRING_SNAPPY}
      role={item.kind === "error" ? "alert" : "status"}
      aria-live={item.kind === "error" ? "assertive" : "polite"}
      className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-xl ${palette}`}
    >
      <Icon
        className={`mt-0.5 h-5 w-5 shrink-0 ${
          item.kind === "success"
            ? "text-[#D9B45B]"
            : item.kind === "info"
              ? "text-primary"
              : "text-on-error-container"
        }`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium leading-snug">{item.message}</p>
        {item.action ? (
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => void onActionClick()}
            className={`inline-flex min-h-11 items-center rounded-[10px] border px-3.5 text-xs font-bold transition-colors disabled:opacity-60 ${
              item.kind === "success"
                ? "border-[#D9B45B]/55 bg-[#D9B45B] text-[#0B3B2B] hover:brightness-105"
                : "border-outline/35 bg-surface-container text-on-surface hover:bg-surface-container-high"
            }`}
          >
            {actionBusy ? "Memproses..." : item.action.label}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        aria-label="Tutup pemberitahuan"
        onClick={() => dismiss(item.id)}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] opacity-80 transition-opacity hover:opacity-100"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </motion.div>
  );
}

export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div
      aria-label="Pemberitahuan sistem"
      className="pointer-events-none fixed right-4 bottom-20 left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96 lg:right-6 lg:bottom-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </AnimatePresence>
    </div>
  );
}
