"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { MOSQUE_MOTTO } from "@/data";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { useLenisScroll } from "@/components/motion/LenisProvider";
import { MaskedLineReveal } from "@/components/motion/KineticText";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { PrayerCountdownState } from "@/hooks/usePrayerCountdown";
import { useDrawer } from "@/components/layout/DrawerContext";

interface Chapter1HeroProps {
  prayerState: PrayerCountdownState;
}

export function Chapter1Hero({ prayerState }: Chapter1HeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const bgImageRef = useRef<HTMLDivElement>(null);

  const { isCalmMode } = useMotionMode();
  const { scrollTo } = useLenisScroll();
  const { openQris } = useDrawer();
  const { profile, prayerSchedule, hijriDate, prayerSourceLabel } = usePublicSite();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const section = sectionRef.current;
    const bg = bgImageRef.current;
    if (!section || !bg) return;

    if (isCalmMode) {
      gsap.set(bg, { yPercent: 0, scale: 1 });
      return;
    }

    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      gsap.fromTo(
        bg,
        { scale: 1.06 },
        {
          scale: 1.03,
          duration: 0.9,
          ease: "power2.out",
        }
      );

      gsap.fromTo(
        bg,
        { yPercent: 0, scale: 1.03 },
        {
          yPercent: 10,
          scale: 1.08,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    });

    return () => mm.revert();
  }, [isCalmMode]);

  return (
    <section
      id="chapter-1"
      ref={sectionRef}
      className="relative bg-emerald-deep text-limestone"
    >
      {/* Upper Hero Stage: Full-bleed background on Mobile, Split-Bleed Right on Desktop */}
      <div className="relative overflow-hidden pt-28 pb-8 sm:pt-32 sm:pb-12 lg:min-h-[560px] lg:pt-36 lg:pb-20">
        <div
          ref={bgImageRef}
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden will-change-transform lg:left-auto lg:w-[62%]"
        >
          <Image
            src="/images/hero-masjid.png"
            alt="Fasad arsitektur Masjid Jami Royal Campaka saat senja"
            fill
            priority
            fetchPriority="high"
            sizes="(max-width: 1023px) 100vw, 65vw"
            className="object-cover object-[62%_45%] lg:object-[58%_50%]"
          />
          {/* Mobile Readability Scrims */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-emerald-deep/75 via-emerald-deep/60 to-emerald-deep/92 lg:hidden"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-emerald-deep/70 via-emerald-deep/40 to-transparent lg:hidden"
          />
          {/* Desktop Split-Bleed Gradients */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 hidden w-[44%] bg-gradient-to-r from-emerald-deep via-emerald-deep/85 to-transparent lg:block"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 hidden h-28 bg-gradient-to-b from-emerald-deep/85 to-transparent lg:block"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 hidden h-60 bg-gradient-to-t from-emerald-deep via-emerald-deep/70 to-transparent lg:block"
          />
        </div>

        {/* Main Hero Content Container */}
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
          <div className="lg:grid lg:grid-cols-12 lg:items-end lg:gap-8">
            <div className="lg:col-span-6 lg:pb-4">
              <p className="text-sm font-medium tracking-wide text-gold-light">
                Royal Campaka · Campaka · Purwakarta
              </p>

              <MaskedLineReveal delay={0.06}>
                <h1 className="font-head mt-3 text-[clamp(38px,8.8vw,46px)] font-extrabold leading-[1.02] tracking-[-0.038em] text-limestone lg:text-[clamp(48px,5vw,68px)]">
                  {profile.name}
                  <span
                    lang="ar"
                    dir="rtl"
                    className="typo-ar-display mt-3 block text-left text-gold-light"
                  >
                    {MOSQUE_MOTTO.arabic}
                  </span>
                </h1>
              </MaskedLineReveal>

              <MaskedLineReveal delay={0.14}>
                <p className="font-editorial mt-4 text-xl italic text-limestone/90 sm:text-2xl">
                  “{MOSQUE_MOTTO.meaning}”
                </p>
              </MaskedLineReveal>

              <div className="mt-7 flex flex-col items-start gap-3 sm:mt-8 sm:flex-row sm:items-center sm:gap-5">
                <button
                  type="button"
                  onClick={() => scrollTo("#chapter-5", { offset: -84 })}
                  className="cta-sheen inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-gold px-6 py-3.5 text-sm font-semibold text-emerald-deep shadow-lg transition-[background-color,transform] duration-200 hover:bg-gold-light active:scale-[0.97] sm:w-auto"
                >
                  <span>Kajian &amp; Program</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={openQris}
                  className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-2 py-3 text-sm font-semibold text-limestone transition-colors hover:text-gold-light sm:w-auto sm:justify-start"
                >
                  <span className="border-b border-limestone/45 pb-0.5">
                    Salurkan Infaq &amp; QRIS
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-gold-light"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Elevated Prayer Schedule Card inside Emerald Deep Stage */}
      <div className="relative z-20 -mt-2 pb-10 sm:-mt-4 sm:pb-14 lg:-mt-10 lg:pb-16">
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={isCalmMode ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              isCalmMode
                ? { duration: 0 }
                : { duration: 0.5, delay: 0.2, ease: [0.22, 1, 0.36, 1] }
            }
            aria-label={`Jadwal Sholat Harian ${profile.name}`}
            className="rounded-2xl border border-forest/10 bg-paper px-3 py-4 text-forest shadow-xl sm:px-6 sm:py-5"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-forest/10 px-2 pb-2.5 text-xs text-muted-sage">
              <span className="font-semibold text-forest">
                {hijriDate} • {profile.cityLabel}
              </span>
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-gold-ink">
                {prayerSourceLabel}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-y-2 divide-forest/10 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x">
              {prayerSchedule.map((item) => {
                const isNext = prayerState.activePrayerId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col items-center justify-center px-3 py-3 text-center transition-colors sm:py-3.5"
                  >
                    <p
                      className={`typo-num text-2xl font-bold sm:text-3xl ${
                        isNext ? "text-emerald-accent" : "text-forest"
                      }`}
                    >
                      {item.adzanTime}
                    </p>
                    <p
                      className={`mt-1.5 text-sm sm:text-[15px] ${
                        isNext
                          ? "font-bold text-emerald-accent"
                          : "font-medium text-muted-sage"
                      }`}
                    >
                      {item.name}
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
