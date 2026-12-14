"use client";

import React, { useEffect } from "react";
import { useLenisScroll } from "@/components/motion/LenisProvider";

export interface ChapterMeta {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  theme: "dark" | "light";
}

export const CHAPTER_ITEMS: ChapterMeta[] = [
  { id: "chapter-1", num: "01", title: "Gerbang Cahaya", subtitle: "Hero & Jadwal Sholat", theme: "dark" },
  { id: "chapter-2", num: "02", title: "Profil Masjid", subtitle: "Visi, Sejarah & Pengurus", theme: "light" },
  { id: "chapter-3", num: "03", title: "Fasilitas & Literasi", subtitle: "Ruang & Perpustakaan", theme: "dark" },
  { id: "chapter-4", num: "04", title: "Lembaga & Komunitas", subtitle: "Unit, Komunitas & UMKM", theme: "light" },
  { id: "chapter-5", num: "05", title: "Artikel & Kajian", subtitle: "Kajian, Dakwah & Link", theme: "dark" },
  { id: "chapter-6", num: "06", title: "Transparansi Amanah", subtitle: "Kas, Rekening & Aset", theme: "light" },
  { id: "chapter-7", num: "07", title: "Galeri", subtitle: "Dokumentasi Masjid", theme: "dark" },
  { id: "chapter-8", num: "08", title: "Layanan & Lokasi", subtitle: "Sosial, Aset & Peta", theme: "light" },
];

interface ChapterRailProps {
  activeChapter: string;
  activeTheme: "dark" | "light";
  onChapterChange: (chapterId: string, theme: "dark" | "light") => void;
}

export function ChapterRail({
  activeChapter,
  activeTheme,
  onChapterChange,
}: ChapterRailProps) {
  const { scrollTo } = useLenisScroll();

  useEffect(() => {
    let rafId = 0;

    const updateActiveChapter = () => {
      rafId = 0;
      const anchorY = window.innerHeight * 0.35;
      const footerEl = document.getElementById("main-footer");

      if (footerEl) {
        const footerRect = footerEl.getBoundingClientRect();
        if (footerRect.top <= anchorY) {
          onChapterChange("chapter-8", "dark");
          return;
        }
      }

      let current = CHAPTER_ITEMS[0];
      for (const ch of CHAPTER_ITEMS) {
        const el = document.getElementById(ch.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY) {
          current = ch;
        }
      }

      onChapterChange(current.id, current.theme);
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateActiveChapter);
      }
    };

    updateActiveChapter();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [onChapterChange]);

  const isLight = activeTheme === "light";

  return (
    <aside
      aria-label="Navigasi Bab Halaman"
      className={`pointer-events-none fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-0.5 rounded-full border px-1 py-1.5 shadow-md backdrop-blur-md xl:flex ${
        isLight
          ? "border-forest/15 bg-paper/90"
          : "border-gold/30 bg-obsidian/85"
      }`}
    >
      {CHAPTER_ITEMS.map((chapter) => {
        const isActive = activeChapter === chapter.id;
        return (
          <button
            key={chapter.id}
            type="button"
            onClick={() => scrollTo(`#${chapter.id}`, { offset: -84 })}
            className="group pointer-events-auto relative flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            aria-label={`Lompat ke ${chapter.title}`}
            aria-current={isActive ? "true" : undefined}
          >
            <span
              className={`tabular-nums-strict pointer-events-none absolute right-10 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 ${
                isLight
                  ? "bg-forest text-limestone shadow-sm"
                  : "bg-gold text-emerald-deep shadow-sm"
              }`}
            >
              {chapter.num} • {chapter.title}
            </span>

            <span
              className={`block h-2.5 w-2.5 origin-center rounded-full transition-transform duration-200 ${
                isActive
                  ? isLight
                    ? "scale-y-[2.2] bg-forest ring-2 ring-gold-ink"
                    : "scale-y-[2.2] bg-gold-light ring-2 ring-gold/60"
                  : isLight
                  ? "bg-forest/45 group-hover:bg-forest"
                  : "bg-limestone/60 group-hover:bg-gold-light"
              }`}
            />
          </button>
        );
      })}
    </aside>
  );
}
