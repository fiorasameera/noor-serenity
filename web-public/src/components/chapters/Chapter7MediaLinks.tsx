"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { GALLERY_ITEMS } from "@/data";
import { TypewriterText } from "@/components/motion/KineticText";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { useDrawer } from "@/components/layout/DrawerContext";

export function Chapter7MediaLinks() {
  const [galleryFilter, setGalleryFilter] = useState<
    "Semua" | "Kegiatan Jamaah" | "Perkembangan Fisik"
  >("Semua");

  const { isCalmMode } = useMotionMode();
  const { openGalleryModal } = useDrawer();

  const filteredGallery =
    galleryFilter === "Semua"
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((g) => g.category === galleryFilter);

  return (
    <section
      id="chapter-7"
      className="relative overflow-hidden bg-emerald-deep py-16 text-limestone sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Header: Bab 07 Galeri - Dokumentasi Masjid */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="typo-subbab text-limestone">
              <span className="typo-bab mb-2.5 block text-gold-light sm:mb-3">
                07 · Galeri
              </span>
              <TypewriterText text="Dokumentasi Masjid" />
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter galeri media"
            className="inline-flex flex-wrap gap-1 rounded-full border border-gold/25 bg-obsidian p-1"
          >
            {(["Semua", "Kegiatan Jamaah", "Perkembangan Fisik"] as const).map(
              (cat) => {
                const isActive = galleryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setGalleryFilter(cat)}
                    className={`relative min-h-11 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? "text-emerald-deep"
                        : "text-limestone/85 hover:text-gold-light"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={isCalmMode ? undefined : "chapter7-gallery-pill"}
                        className="absolute inset-0 rounded-full bg-gold"
                        transition={
                          isCalmMode
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 380, damping: 32 }
                        }
                      />
                    )}
                    <span className="relative z-10">{cat}</span>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Gallery Grid */}
        {filteredGallery.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-gold/20 bg-obsidian p-10 text-center sm:mt-8">
            <p className="typo-isi text-limestone/80">
              Belum ada dokumentasi untuk kategori ini.
            </p>
            <button
              type="button"
              onClick={() => setGalleryFilter("Semua")}
              className="mt-4 min-h-11 rounded-full bg-gold px-5 py-2.5 text-xs font-bold text-emerald-deep"
            >
              Tampilkan Semua Media
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filteredGallery.map((item) => (
                <motion.button
                  layout={!isCalmMode}
                  key={item.id}
                  type="button"
                  initial={isCalmMode ? false : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={isCalmMode ? undefined : { opacity: 0, scale: 0.96 }}
                  transition={
                    isCalmMode
                      ? { duration: 0 }
                      : { duration: 0.25, ease: [0.22, 1, 0.36, 1] }
                  }
                  onClick={() => openGalleryModal(item)}
                  className="group relative overflow-hidden rounded-2xl border border-gold/20 bg-obsidian text-left transition-colors hover:border-gold sm:rounded-3xl"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="(max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-emerald-nocturnal via-transparent to-transparent opacity-80" />
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-emerald-deep/90 px-2.5 py-0.5 text-xs font-semibold text-gold-light sm:left-4 sm:top-4 sm:px-3 sm:py-1">
                      {item.category}
                    </span>
                  </div>

                  <div className="p-3 sm:p-5">
                    <p className="text-xs text-gold-light">{item.date}</p>
                    <h3 className="font-head mt-1 text-sm font-semibold leading-snug text-limestone group-hover:text-gold-light sm:text-lg">
                      {item.title}
                    </h3>
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  );
}
