"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { LIBRARY_PROGRAM, MOSQUE_FACILITIES } from "@/data";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { TypewriterText } from "@/components/motion/KineticText";

export function Chapter3SpacesDkm() {
  const pinSectionRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const lastSlideRef = useRef(0);
  const { isCalmMode } = useMotionMode();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const pinEl = pinSectionRef.current;
    const viewportEl = viewportRef.current;
    const trackEl = trackRef.current;
    if (!pinEl || !viewportEl || !trackEl) return;

    if (isCalmMode) {
      gsap.set(trackEl, { x: 0 });
      return;
    }

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px)", () => {
      const getScrollAmount = () =>
        Math.max(0, trackEl.scrollWidth - viewportEl.clientWidth);

      gsap.to(trackEl, {
        x: () => -getScrollAmount(),
        ease: "none",
        scrollTrigger: {
          trigger: pinEl,
          start: "top 96px",
          end: () => `+=${Math.max(900, getScrollAmount())}`,
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const idx = Math.min(
              MOSQUE_FACILITIES.length - 1,
              Math.floor(self.progress * MOSQUE_FACILITIES.length)
            );
            lastSlideRef.current = idx;
          },
        },
      });

      const facilityImgs = trackEl.querySelectorAll<HTMLElement>(
        "[data-facility-img]"
      );
      if (facilityImgs.length > 0) {
        gsap.fromTo(
          facilityImgs,
          { xPercent: -4, scale: 1.08 },
          {
            xPercent: 4,
            scale: 1.08,
            ease: "none",
            scrollTrigger: {
              trigger: pinEl,
              start: "top 96px",
              end: () => `+=${Math.max(900, getScrollAmount())}`,
              scrub: true,
              invalidateOnRefresh: true,
            },
          }
        );
      }
    });

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      cancelAnimationFrame(rafId);
      mm.revert();
    };
  }, [isCalmMode]);

  const scrollTrackManual = (dir: -1 | 1) => {
    const next = Math.max(
      0,
      Math.min(MOSQUE_FACILITIES.length - 1, lastSlideRef.current + dir)
    );
    lastSlideRef.current = next;
    const card = trackRef.current?.children[next] as HTMLElement | undefined;
    card?.scrollIntoView({
      behavior: isCalmMode ? "auto" : "smooth",
      inline: "center",
      block: "nearest",
    });
  };

  return (
    <section
      id="chapter-3"
      className="relative bg-emerald-deep py-16 text-limestone sm:py-20 lg:py-24"
    >
      {/* Sub-bab 1: Pinned Horizontal Scroll Gallery (Ruang Amanah Masjid) */}
      <div ref={pinSectionRef} className="relative overflow-hidden">
        <div className="mx-auto mb-6 flex w-full max-w-7xl flex-wrap items-end justify-between gap-4 px-4 sm:mb-8 sm:px-6">
          <div>
            <h2 className="typo-subbab text-limestone">
              <span className="typo-bab mb-2.5 block text-gold-light sm:mb-3">
                03 · Fasilitas dan Ruang Literasi
              </span>
              <TypewriterText text="Ruang Amanah Masjid" />
            </h2>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => scrollTrackManual(-1)}
              aria-label="Fasilitas sebelumnya"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-gold/30 bg-obsidian text-limestone hover:border-gold"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrackManual(1)}
              aria-label="Fasilitas berikutnya"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-gold/30 bg-obsidian text-limestone hover:border-gold"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Track Bounded Strictly Inside Uniform max-w-7xl Margins */}
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div
            ref={viewportRef}
            className="no-scrollbar overflow-x-auto lg:overflow-hidden"
          >
            <div
              ref={trackRef}
              className="flex snap-x snap-mandatory gap-6 pb-4 lg:w-max lg:snap-none"
            >
              {MOSQUE_FACILITIES.map((facility) => (
                <article
                  key={facility.id}
                  className="group w-[86vw] shrink-0 snap-center overflow-hidden rounded-3xl border border-gold/20 bg-obsidian shadow-sm transition-colors hover:border-gold sm:w-[460px] lg:w-[500px]"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-emerald-nocturnal">
                    <Image
                      src={facility.image}
                      alt={facility.name}
                      fill
                      sizes="(max-width: 640px) 86vw, 500px"
                      data-facility-img
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-emerald-deep/85 via-transparent to-transparent" />
                    <span className="typo-num absolute bottom-3 left-5 text-4xl font-bold text-gold-light">
                      {facility.index}
                    </span>
                  </div>

                  <div className="p-6">
                    <h3 className="font-head text-2xl font-semibold text-limestone">
                      {facility.name}
                    </h3>
                    <p className="typo-isi mt-3 text-limestone/80">
                      {facility.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-bab 2: Perpustakaan Masjid & Program Literasi Umat */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mt-12 border-t border-gold/20 pt-12 sm:mt-14 sm:pt-14">
          <h3 className="typo-subbab text-limestone">
            <TypewriterText
              text="Perpustakaan Masjid & Program Literasi Umat"
              cursorColorClass="bg-gold-light"
            />
          </h3>

          <div className="mt-6 grid items-center gap-8 rounded-3xl border border-gold/25 bg-obsidian p-6 shadow-sm sm:mt-8 sm:p-8 lg:grid-cols-12">
            <motion.div
              initial={
                isCalmMode
                  ? false
                  : { clipPath: "inset(0 0 14% 0)", opacity: 0.6 }
              }
              whileInView={{ clipPath: "inset(0 0 0% 0)", opacity: 1 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={
                isCalmMode
                  ? { duration: 0 }
                  : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }
              }
              className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-emerald-nocturnal lg:col-span-5"
            >
              <Image
                src="/images/fasilitas-perpustakaan.png"
                alt={LIBRARY_PROGRAM.title}
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
            </motion.div>

          <div className="lg:col-span-7">
            <h4 className="typo-panel text-limestone">
              Ruang Baca &amp; Koleksi Literasi
            </h4>

            <div className="mt-6 grid gap-5 border-t border-gold/15 pt-6 sm:grid-cols-3">
              {LIBRARY_PROGRAM.programs.map((prog) => (
                <div key={prog.name} className="space-y-1.5">
                  <p className="font-head text-sm font-semibold text-gold-light">
                    {prog.name}
                  </p>
                  <p className="typo-isi text-limestone/80">{prog.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
