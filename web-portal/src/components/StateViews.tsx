import { AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

export type LoadingVariant = "spinner" | "home" | "cards" | "form" | "table" | "list";

export function MihrabMotif({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="12"
        className="fill-secondary-container stroke-primary/35"
        strokeWidth="1.5"
      />
      <path
        d="M14 34V22.5C14 16.5 18.5 12 24 10C29.5 12 34 16.5 34 22.5V34"
        className="stroke-primary"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 34V24.5C19 21 21.2 18.4 24 17C26.8 18.4 29 21 29 24.5V34"
        className="stroke-primary/55"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="11" y1="36.5" x2="37" y2="36.5" stroke="#D9B45B" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function LoadingState({
  label,
  variant = "spinner",
}: {
  label: string;
  variant?: LoadingVariant;
}) {
  if (variant === "spinner") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="noor-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center"
      >
        <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
        <p className="text-base font-medium text-on-surface">{label}</p>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <div className="noor-card flex items-center gap-2.5 px-4 py-3 text-sm font-medium text-on-surface-variant">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
        <span>{label}</span>
      </div>

      {variant === "home" ? (
        <div className="animate-pulse space-y-4" aria-hidden="true">
          <div className="h-24 rounded-2xl bg-surface-container-high" />
          <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="noor-card space-y-3 p-5">
                <div className="h-11 w-11 rounded-full bg-surface-container-high" />
                <div className="h-4 w-40 rounded bg-surface-container-high" />
                <div className="h-3 w-full rounded bg-surface-container" />
              </div>
            ))}
          </div>
          <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="noor-card space-y-3 p-4">
                <div className="h-3.5 w-36 rounded bg-surface-container-high" />
                <div className="grid grid-cols-5 gap-1.5">
                  {[0, 1, 2, 3, 4].map((slot) => (
                    <div key={slot} className="h-11 rounded-[8px] bg-surface-container" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {variant === "cards" ? (
        <div className="animate-pulse space-y-4" aria-hidden="true">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="noor-card space-y-2.5 p-4">
                <div className="h-3 w-20 rounded bg-surface-container" />
                <div className="h-7 w-32 rounded bg-surface-container-high" />
              </div>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="noor-card space-y-3 p-4">
                <div className="h-4 w-48 rounded bg-surface-container-high" />
                <div className="h-3 w-full rounded bg-surface-container" />
                <div className="h-3 w-3/4 rounded bg-surface-container" />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {variant === "table" ? (
        <div className="animate-pulse space-y-3" aria-hidden="true">
          <div className="noor-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-11 rounded-[10px] bg-surface-container" />
            ))}
          </div>
          <div className="noor-card divide-y divide-outline/15 overflow-hidden">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div className="space-y-2">
                  <div className="h-4 w-48 rounded bg-surface-container-high" />
                  <div className="h-3 w-32 rounded bg-surface-container" />
                </div>
                <div className="h-4 w-24 rounded bg-surface-container-high" />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {variant === "form" ? (
        <div className="noor-card animate-pulse space-y-4 p-5" aria-hidden="true">
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3.5 w-32 rounded bg-surface-container-high" />
                <div className="h-12 rounded-[10px] bg-surface-container" />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <div className="h-11 w-40 rounded-[10px] bg-surface-container-high" />
          </div>
        </div>
      ) : null}

      {variant === "list" ? (
        <div className="animate-pulse space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="noor-card flex items-center justify-between gap-4 p-4">
              <div className="space-y-2">
                <div className="h-4 w-56 rounded bg-surface-container-high" />
                <div className="h-3 w-40 rounded bg-surface-container" />
              </div>
              <div className="h-11 w-24 rounded-[10px] bg-surface-container" />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  secondaryBusy = false,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  secondaryBusy?: boolean;
}) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl border border-outline/25 bg-surface-container/75 px-6 py-7 sm:flex-row sm:items-start">
      <MihrabMotif className="h-12 w-12" />
      <div className="flex flex-1 flex-col items-start gap-2.5">
        <h2 className="text-lg font-bold text-on-surface">{title}</h2>
        <p className="max-w-xl text-sm leading-relaxed text-on-surface-variant">{description}</p>
        {(actionLabel && onAction) || (secondaryActionLabel && onSecondaryAction) ? (
          <div className="mt-1 flex flex-wrap items-center gap-3">
            {actionLabel && onAction ? (
              <button
                type="button"
                onClick={onAction}
                className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-xs transition-colors hover:bg-primary-hover"
              >
                {actionLabel}
              </button>
            ) : null}
            {secondaryActionLabel && onSecondaryAction ? (
              <button
                type="button"
                disabled={secondaryBusy}
                onClick={onSecondaryAction}
                className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-outline/45 bg-surface px-4 py-2.5 text-sm font-bold text-on-surface transition-colors hover:bg-surface-container-high disabled:opacity-60"
              >
                {secondaryActionLabel}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-2xl border border-error/40 bg-error-container px-6 py-6 text-on-error-container"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
        <h2 className="text-base font-bold">{title}</h2>
      </div>
      <p className="text-sm leading-relaxed">{description}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-error px-4 py-2 text-sm font-bold text-on-error transition-opacity hover:opacity-90"
        >
          Coba Muat Ulang
        </button>
      ) : null}
    </div>
  );
}

export function StatusBanner({
  kind,
  message,
}: {
  kind: "success" | "error" | "info";
  message: string;
}) {
  if (kind === "error") {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-xl border border-error/40 bg-error-container px-4 py-3 text-sm font-medium text-on-error-container"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
    );
  }
  if (kind === "success") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-start gap-2.5 rounded-xl border border-primary/35 bg-secondary-container px-4 py-3 text-sm font-medium text-on-secondary-container"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
    );
  }
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2.5 rounded-xl border border-outline/25 bg-surface-container px-4 py-3 text-sm font-medium text-on-surface"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Batal",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) {
          onCancel();
        }
      }}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-outline/30 bg-surface p-0 text-on-surface shadow-2xl backdrop:bg-primary-container/65 backdrop:backdrop-blur-[2px]"
    >
      <div className="space-y-4 p-6">
        <div className="space-y-1.5 border-b border-outline/15 pb-3">
          <h2 id={titleId} className="text-lg font-bold tracking-tight text-on-surface">
            {title}
          </h2>
          {description ? (
            <p className="text-sm leading-relaxed text-on-surface-variant">{description}</p>
          ) : null}
        </div>
        {children}
        <div className="flex flex-wrap justify-end gap-2.5 border-t border-outline/15 pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-outline/45 bg-surface px-4 py-2 text-sm font-bold text-on-surface transition-colors hover:bg-surface-container-high disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={
              danger
                ? "inline-flex min-h-11 items-center justify-center rounded-[10px] bg-error px-5 py-2 text-sm font-bold text-on-error transition-opacity hover:opacity-90 disabled:opacity-60"
                : "inline-flex min-h-11 items-center justify-center rounded-[10px] bg-primary px-5 py-2 text-sm font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
            }
          >
            {busy ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
