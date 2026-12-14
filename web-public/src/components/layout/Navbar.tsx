"use client";

import React, { useEffect, useRef, useState } from "react";
import { HeartHandshake, Menu, X } from "lucide-react";
import { useLenisScroll } from "@/components/motion/LenisProvider";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { useDrawer } from "./DrawerContext";
import { CHAPTER_ITEMS } from "./ChapterRail";
import { ModalShell } from "@/components/drawers/ModalShell";

interface NavbarProps {
  activeTheme: "dark" | "light";
  activeChapter: string;
}

export function Navbar({ activeTheme, activeChapter }: NavbarProps) {
  const { scrollTo } = useLenisScroll();
  const { isCalmMode } = useMotionMode();
  const { openQris } = useDrawer();
  const { profile } = usePublicSite();
  const [menuOpen, setMenuOpen] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = progressBarRef.current;
    if (!bar) return;

    if (isCalmMode) {
      bar.style.transform = "scaleX(0)";
      return;
    }

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [isCalmMode]);

  const isLight = activeTheme === "light";

  const handleJump = (id: string) => {
    setMenuOpen(false);
    scrollTo(`#${id}`, { offset: -84 });
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 pt-[env(safe-area-inset-top)] ${
          isLight
            ? "surface-glass-light border-b border-forest/15 bg-limestone/90 text-forest backdrop-blur-md"
            : "surface-glass-dark border-b border-gold/20 bg-emerald-deep/85 text-limestone backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          {/* Logo */}
          <button
            type="button"
            onClick={() => scrollTo(0)}
            className="flex min-h-11 min-w-0 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 sm:gap-2.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gold/45 bg-[#FFFDF8] p-1 shadow-xs sm:h-10 sm:w-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile.logoUrl}
                alt={`Logo ${profile.name}`}
                width={36}
                height={36}
                className="h-full w-full object-contain"
              />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate font-head text-sm font-semibold tracking-[-0.02em] sm:text-lg">
                <span className="sm:hidden">Royal Campaka</span>
                <span className="hidden sm:inline">{profile.name}</span>
              </p>
              <p
                className={`truncate text-xs uppercase tracking-[0.14em] ${
                  isLight ? "text-muted-sage" : "text-gold-light"
                }`}
              >
                {profile.cityLabel}
              </p>
            </div>
          </button>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={openQris}
              className="cta-sheen inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-emerald-deep shadow-sm transition-[background-color,transform] duration-200 hover:bg-gold-light active:scale-[0.97] sm:px-3.5"
            >
              <HeartHandshake className="h-3.5 w-3.5 shrink-0" />
              <span>Infaq / QRIS</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Buka indeks 8 bab"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? "chapter-index-dialog" : undefined}
              className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isLight
                  ? "border-forest/20 bg-paper text-forest hover:border-gold-ink"
                  : "border-gold/30 bg-obsidian text-limestone hover:border-gold"
              }`}
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span className="hidden md:inline">8 Bab</span>
            </button>
          </div>
        </div>
        {/* Golden Hairline Reading Progress Bar */}
        {!isCalmMode && (
          <div
            ref={progressBarRef}
            aria-hidden="true"
            className={`h-[2px] w-full origin-left will-change-transform ${
              isLight ? "bg-gold-ink/80" : "bg-gold"
            }`}
            style={{ transform: "scaleX(0)" }}
          />
        )}
      </header>

      {/* Accessible Quick Chapter Index Dialog */}
      <ModalShell
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        labelledBy="chapter-index-title"
        variant="center"
        panelClassName="max-w-sm border border-gold/30 bg-emerald-deep p-6 text-limestone"
      >
        <div id="chapter-index-dialog">
          <div className="mb-4 flex items-center justify-between border-b border-gold/20 pb-3">
            <div>
              <p className="typo-bab text-gold-light">
                Navigasi One-Page Scroll
              </p>
              <h2
                id="chapter-index-title"
                className="typo-panel mt-1"
              >
                Indeks 8 Bab Masjid
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Tutup indeks bab"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-gold/30 text-limestone hover:text-gold-light"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav aria-label="Daftar bab halaman" className="space-y-1.5">
            {CHAPTER_ITEMS.map((item) => {
              const isActive = activeChapter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleJump(item.id)}
                  className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                    isActive
                      ? "bg-gold/15 text-gold-light ring-1 ring-gold/45"
                      : "text-limestone/90 hover:bg-obsidian"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="typo-num text-sm font-bold text-gold-light">
                      {item.num}
                    </span>
                    <span className="font-medium">{item.title}</span>
                  </span>
                  <span className="text-xs text-limestone/75">{item.subtitle}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </ModalShell>
    </>
  );
}
