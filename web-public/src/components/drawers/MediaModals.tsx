"use client";

import React from "react";
import Image from "next/image";
import { Share2, X } from "lucide-react";
import { useDrawer } from "@/components/layout/DrawerContext";
import { ModalShell } from "./ModalShell";

export function MediaModals() {
  const { activeOverlay, closeAll, showToast } = useDrawer();

  if (activeOverlay?.type === "article") {
    const { article } = activeOverlay;
    return (
      <ModalShell
        isOpen={true}
        onClose={closeAll}
        labelledBy="article-drawer-title"
        variant="drawer"
        panelClassName="max-w-2xl bg-paper text-forest"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-forest/15 bg-paper px-6 py-4">
          <span className="rounded-full bg-sand px-3 py-1 text-xs font-bold uppercase tracking-wider text-forest">
            {article.category}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                showToast("Tautan artikel siap dibagikan.");
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-forest/20 px-3.5 py-1.5 text-xs font-semibold text-forest hover:border-gold-ink"
            >
              <Share2 className="h-3.5 w-3.5 text-gold-ink" />
              <span>Bagikan</span>
            </button>
            <button
              type="button"
              onClick={closeAll}
              aria-label="Tutup artikel"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-forest/20 text-forest hover:border-gold-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <article className="p-6 sm:p-8">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl">
            <Image
              src={article.image}
              alt={article.title}
              fill
              sizes="(max-width: 768px) 100vw, 640px"
              className="object-cover"
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-muted-sage">
            <span className="font-semibold text-forest">{article.author}</span>
            <span>•</span>
            <span>{article.date}</span>
          </div>

          <h2
            id="article-drawer-title"
            className="font-head mt-3 text-2xl font-semibold leading-tight tracking-[-0.025em] text-forest sm:text-4xl"
          >
            {article.title}
          </h2>

          <p className="typo-isi mt-4 border-l-2 border-gold-ink pl-4 italic text-forest/90">
            {article.excerpt}
          </p>

          <div className="typo-isi mt-6 space-y-4 text-forest/90">
            {article.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        </article>
      </ModalShell>
    );
  }

  if (activeOverlay?.type === "gallery") {
    const { item } = activeOverlay;

    return (
      <ModalShell
        isOpen={true}
        onClose={closeAll}
        labelledBy="gallery-modal-title"
        variant="center"
        panelClassName="max-w-4xl border border-gold/30 bg-emerald-deep text-limestone"
      >
        <div className="flex items-center justify-between border-b border-gold/20 px-6 py-4">
          <div>
            <p className="typo-bab text-gold-light">
              {item.category} • {item.date}
            </p>
            <h2
              id="gallery-modal-title"
              className="typo-panel mt-1 text-limestone"
            >
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAll}
            aria-label="Tutup galeri"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-gold/30 text-limestone hover:text-gold-light"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative aspect-[16/10] w-full bg-emerald-nocturnal">
          <Image
            src={item.image}
            alt={item.title}
            fill
            sizes="(max-width: 1024px) 100vw, 896px"
            className="object-contain"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs">
          <span className="text-limestone/85">
            Dokumentasi resmi Masjid Jami Royal Campaka
          </span>
          <span className="font-mono-tech text-gold-light">
            {item.category} • {item.date}
          </span>
        </div>
      </ModalShell>
    );
  }

  return null;
}
