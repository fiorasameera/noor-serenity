"use client";

import React, { useEffect, useRef } from "react";

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  labelledBy: string;
  variant?: "drawer" | "center";
  panelClassName?: string;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ModalShell({
  isOpen,
  onClose,
  labelledBy,
  variant = "drawer",
  panelClassName = "",
  children,
}: ModalShellProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const prevFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;

    const focusTimer = window.setTimeout(() => {
      if (!panel) return;
      const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (firstFocusable ?? panel).focus();
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === "Tab" && panel) {
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.getClientRects().length > 0);

        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      prevFocused?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      className={`fixed inset-0 z-[95] flex ${
        variant === "drawer"
          ? "justify-end"
          : "items-center justify-center p-4"
      }`}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup dialog"
        onClick={onClose}
        className="surface-glass-dark fixed inset-0 bg-emerald-nocturnal/80 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        data-lenis-prevent
        className={`relative z-10 overflow-y-auto shadow-2xl focus:outline-none ${
          variant === "drawer"
            ? "flex h-full w-full flex-col pb-[env(safe-area-inset-bottom)] animate-[drawer-slide-in_220ms_cubic-bezier(0.22,1,0.36,1)]"
            : "max-h-[90dvh] w-full rounded-3xl animate-[modal-panel-in_180ms_cubic-bezier(0.22,1,0.36,1)]"
        } ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
