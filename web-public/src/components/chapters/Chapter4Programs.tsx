"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  HeartHandshake,
  Sparkles,
} from "lucide-react";
import { ISLAMIC_COMMUNITIES, MOSQUE_UNITS, SERAMBI_ROYAL } from "@/data";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { TypewriterText } from "@/components/motion/KineticText";
import { useDrawer } from "@/components/layout/DrawerContext";

const BENTO_COMMUNITY_SLOTS = [
  {
    indexLabel: "01",
    gridClass:
      "md:col-span-1 lg:col-span-7 lg:col-start-1 lg:row-start-1 min-h-[210px] sm:min-h-[300px] lg:min-h-[310px]",
    objectPosition: "object-[82%_38%]",
    sizes: "(max-width: 1024px) 50vw, 58vw",
    isTall: false,
  },
  {
    indexLabel: "02",
    gridClass:
      "md:col-span-1 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 min-h-[210px] sm:min-h-[340px] lg:min-h-full",
    objectPosition: "object-[24%_46%]",
    sizes: "(max-width: 1024px) 50vw, 42vw",
    isTall: true,
  },
  {
    indexLabel: "03",
    gridClass:
      "md:col-span-1 lg:col-span-7 lg:col-start-1 lg:row-start-2 min-h-[210px] sm:min-h-[300px] lg:min-h-[310px]",
    objectPosition: "object-center",
    sizes: "(max-width: 1024px) 50vw, 58vw",
    isTall: false,
  },
  {
    indexLabel: "04",
    gridClass:
      "md:col-span-1 lg:col-span-5 lg:col-start-1 lg:row-start-3 min-h-[210px] sm:min-h-[340px] lg:min-h-full",
    objectPosition: "object-[50%_40%]",
    sizes: "(max-width: 1024px) 50vw, 42vw",
    isTall: false,
  },
] as const;

export function Chapter4Programs() {
  const { isCalmMode } = useMotionMode();
  const { openActionForm, openSerambi } = useDrawer();
  const unitsRef = useRef<HTMLDivElement>(null);
  const bentoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const units = unitsRef.current;
    const unitCards = units?.querySelectorAll<HTMLElement>("[data-unit-card]");
    const bento = bentoRef.current;
    const cards = bento?.querySelectorAll<HTMLElement>("[data-bento-card]");

    if (isCalmMode) {
      if (unitCards?.length) gsap.set(unitCards, { opacity: 1, y: 0, scale: 1 });
      if (cards?.length) gsap.set(cards, { opacity: 1, y: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      if (units && unitCards?.length) {
        gsap.fromTo(
          unitCards,
          { opacity: 0.85, y: 20, scale: 0.985 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.65,
            stagger: 0.09,
            ease: "power3.out",
            scrollTrigger: {
              trigger: units,
              start: "top 86%",
              once: true,
              invalidateOnRefresh: true,
            },
          }
        );
      }

      if (bento && cards?.length) {
        gsap.fromTo(
          cards,
          { opacity: 0.85, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: "power3.out",
            scrollTrigger: {
              trigger: bento,
              start: "top 85%",
              once: true,
              invalidateOnRefresh: true,
            },
          }
        );
      }
    });

    return () => {
      ctx.revert();
    };
  }, [isCalmMode]);

  return (
    <section
      id="chapter-4"
      className="relative overflow-hidden bg-limestone py-16 text-forest sm:py-20 lg:py-24"
    >
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        {/* Sub-bab 1: Lembaga dan Organisasi */}
        <div>
          <h2 className="typo-subbab text-forest">
            <span className="typo-bab mb-2.5 block text-gold-ink sm:mb-3">
              04 · Lembaga dan Komunitas Umat
            </span>
            <TypewriterText
              text="Lembaga dan Organisasi"
              cursorColorClass="bg-gold-ink"
            />
          </h2>
        </div>

        {/* 3 Lembaga & Unit Masjid (Alister Agency Cutout Card Layout Matched to bg-limestone) */}
        <div
          ref={unitsRef}
          className="mt-6 grid gap-6 sm:mt-8 md:grid-cols-3 lg:gap-8"
        >
          {MOSQUE_UNITS.map((unit) => {
            const UnitIcon =
              unit.id === "tpa-al-uswah"
                ? BookOpen
                : unit.id === "upz-baznas"
                ? HeartHandshake
                : Sparkles;
            const targetProgramId =
              unit.id === "tpa-al-uswah"
                ? "reg-tpa"
                : unit.id === "upz-baznas"
                ? "reg-upz"
                : "reg-relawan";

            return (
              <button
                key={unit.id}
                data-unit-card
                type="button"
                onClick={() =>
                  openActionForm("pendaftaran", { programId: targetProgramId })
                }
                aria-label={`${unit.displayName}: ${unit.tagline} — Gabung`}
                className="group relative block aspect-[4/4.4] min-h-[380px] w-full rounded-[28px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink focus-visible:ring-offset-4 focus-visible:ring-offset-limestone sm:aspect-[4/4.5]"
              >
                <div className="absolute inset-0 overflow-hidden rounded-[28px] rounded-br-none bg-obsidian">
                  <Image
                    src={unit.image}
                    alt={unit.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className={`object-cover ${
                      isCalmMode
                        ? ""
                        : "transition-transform duration-500 group-hover:scale-105"
                    }`}
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-emerald-nocturnal/95 via-emerald-nocturnal/45 to-emerald-nocturnal/10" />
                </div>

                <div
                  className={`absolute inset-x-0 bottom-0 z-10 p-6 pb-20 sm:p-7 sm:pb-24 ${
                    isCalmMode
                      ? ""
                      : "translate-y-2 transition-transform duration-300 group-hover:translate-y-0"
                  }`}
                >
                  <div className="inline-flex items-center gap-2 text-gold-light">
                    <UnitIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-mono-tech text-xs font-semibold uppercase tracking-[0.14em]">
                      {unit.displayName}
                    </span>
                  </div>
                  <h3 className="font-head mt-2.5 max-w-[18ch] text-2xl font-semibold leading-[1.12] tracking-[-0.025em] text-limestone sm:text-[26px]">
                    {unit.tagline}
                  </h3>
                </div>

                {/* Bottom-Right Inverted-Corner Cutout Notch ("Gabung ->") Seamless with bg-limestone */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-0.5 -right-0.5 z-20 flex h-[68px] w-[176px] items-center justify-center rounded-tl-[28px] bg-limestone pl-4 pt-2 sm:h-[76px] sm:w-[196px]"
                >
                  <svg
                    viewBox="0 0 24 26"
                    fill="currentColor"
                    className="absolute bottom-0 -left-[23px] h-[26px] w-6 text-limestone"
                  >
                    <path d="M24 26H0V24C13.255 24 24 13.255 24 0V26Z" />
                  </svg>
                  <svg
                    viewBox="0 0 26 24"
                    fill="currentColor"
                    className="absolute -top-[23px] right-0 h-6 w-[26px] text-limestone"
                  >
                    <path d="M26 24H0C13.255 24 24 13.255 24 0H26V24Z" />
                  </svg>

                  <span className="inline-flex items-center gap-2.5 font-head text-lg font-bold tracking-[-0.015em] text-forest transition-colors group-hover:text-gold-ink sm:text-xl">
                    <span className="border-b-2 border-forest/75 pb-0.5 transition-colors group-hover:border-gold-ink">
                      Gabung
                    </span>
                    <ArrowRight
                      strokeWidth={2.25}
                      className={`h-5 w-5 sm:h-[22px] sm:w-[22px] ${
                        isCalmMode
                          ? ""
                          : "transition-transform duration-300 group-hover:translate-x-2"
                      }`}
                    />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Sub-bab 2: Komunitas & Serambi Royal */}
        <div className="mt-12 border-t border-forest/15 pt-12 sm:mt-14 sm:pt-14">
          <h3 className="typo-subbab text-forest">
            <TypewriterText
              text="Komunitas & Serambi Royal"
              cursorColorClass="bg-gold-ink"
            />
          </h3>

          {/* Unified Asymmetrical Architectural Bento Grid (4 Komunitas + Serambi Royal) */}
          <div
            ref={bentoRef}
            className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-12 lg:gap-6"
          >
            {ISLAMIC_COMMUNITIES.map((comm, idx) => {
              const slot =
                BENTO_COMMUNITY_SLOTS[idx] ?? BENTO_COMMUNITY_SLOTS[0];
              return (
                <CommunityCard
                  key={comm.id}
                  comm={comm}
                  indexLabel={slot.indexLabel}
                  gridClass={slot.gridClass}
                  objectPosition={slot.objectPosition}
                  sizes={slot.sizes}
                  isTall={slot.isTall}
                  isCalmMode={isCalmMode}
                />
              );
            })}

            {/* Flagship Bento Tile 5: Serambi Royal UMKM Showcase */}
            <article
              data-bento-card
              className="group relative col-span-2 flex min-h-[470px] flex-col justify-between rounded-[28px] text-limestone sm:min-h-[430px] lg:col-span-7 lg:col-start-6 lg:row-start-3 lg:min-h-[440px]"
            >
              <div className="absolute inset-0 overflow-hidden rounded-[28px] rounded-br-none bg-obsidian">
                <Image
                  src={SERAMBI_ROYAL.image}
                  alt={SERAMBI_ROYAL.title}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className={`object-cover object-center ${
                    isCalmMode
                      ? ""
                      : "transition-transform duration-500 group-hover:scale-105"
                  }`}
                />

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-nocturnal/95 via-emerald-nocturnal/75 to-emerald-nocturnal/20"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-emerald-nocturnal/95 via-emerald-nocturnal/85 to-transparent"
                />
              </div>

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-5 sm:p-7">
                <span className="inline-flex items-center rounded-full border border-gold-light/30 bg-emerald-deep/90 px-3.5 py-1.5 text-xs font-semibold text-gold-light backdrop-blur-sm">
                  {SERAMBI_ROYAL.tenants.length} Tenant UMKM Halal Aktif
                </span>
                <span className="inline-flex items-center rounded-full border border-limestone/20 bg-emerald-deep/90 px-3 py-1 font-mono-tech text-xs font-semibold uppercase tracking-[0.14em] text-limestone backdrop-blur-sm">
                  Sentra UMKM
                </span>
              </div>

              <div className="relative z-10 mt-auto p-5 pb-20 pt-14 sm:p-7 sm:pb-24 sm:pt-16">
                <p className="text-sm font-medium italic text-gold-light">
                  {SERAMBI_ROYAL.tagline}
                </p>
                <h4 className="font-head mt-1.5 max-w-[26ch] text-2xl font-semibold leading-[1.14] tracking-[-0.025em] text-limestone sm:text-[28px]">
                  {SERAMBI_ROYAL.title}
                </h4>
                <p className="typo-isi mt-2.5 max-w-[58ch] text-limestone/90">
                  {SERAMBI_ROYAL.description}
                </p>

                <div className="mt-5 grid divide-y divide-limestone/20 border-t border-limestone/20 pt-3 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:pt-4">
                  {SERAMBI_ROYAL.tenants.slice(0, 3).map((t) => (
                    <div
                      key={t.id}
                      className="py-2.5 sm:px-3.5 sm:py-0 sm:first:pl-0 sm:last:pr-0"
                    >
                      <p className="font-mono-tech text-xs font-semibold text-gold-light">
                        {t.stallCode}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-limestone">
                        {t.name}
                      </p>
                      <p className="mt-0.5 font-mono-tech tabular-nums-strict text-xs text-limestone/80">
                        {t.priceRange}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Architectural Inverted-Corner Cutout Notch ("Jelajahi Semua Tenant") */}
              <div className="pointer-events-none absolute -bottom-0.5 -right-0.5 z-20 flex h-[68px] items-center justify-center rounded-tl-[28px] bg-limestone pl-5 pr-4 pt-1.5 sm:h-[74px] sm:pl-6 sm:pr-5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 26"
                  fill="currentColor"
                  className="pointer-events-none absolute bottom-0 -left-[23px] h-[26px] w-6 text-limestone"
                >
                  <path d="M24 26H0V24C13.255 24 24 13.255 24 0V26Z" />
                </svg>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 26 24"
                  fill="currentColor"
                  className="pointer-events-none absolute -top-[23px] right-0 h-6 w-[26px] text-limestone"
                >
                  <path d="M26 24H0C13.255 24 24 13.255 24 0H26V24Z" />
                </svg>

                <button
                  type="button"
                  onClick={openSerambi}
                  className="pointer-events-auto group/btn inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-1 text-sm font-semibold text-forest transition-colors hover:text-gold-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink focus-visible:ring-offset-2 focus-visible:ring-offset-limestone"
                >
                  <span className="border-b border-forest/65 pb-0.5 transition-colors group-hover/btn:border-gold-ink">
                    Jelajahi Semua Tenant
                  </span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className={`h-4 w-4 ${
                      isCalmMode
                        ? ""
                        : "transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
                    }`}
                  />
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}

function CommunityCard({
  comm,
  indexLabel,
  gridClass,
  objectPosition,
  sizes,
  isTall,
  isCalmMode,
}: {
  comm: (typeof ISLAMIC_COMMUNITIES)[number];
  indexLabel: string;
  gridClass: string;
  objectPosition: string;
  sizes: string;
  isTall: boolean;
  isCalmMode: boolean;
}) {
  return (
    <article
      data-bento-card
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-obsidian text-limestone sm:rounded-[28px] ${gridClass}`}
    >
      <Image
        src={comm.image}
        alt={comm.name}
        fill
        sizes={sizes}
        className={`object-cover ${objectPosition} ${
          isCalmMode
            ? ""
            : "transition-transform duration-500 group-hover:scale-105"
        }`}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-emerald-nocturnal/55 to-transparent"
      />
      {isTall ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-nocturnal/95 via-emerald-nocturnal/45 to-emerald-nocturnal/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-emerald-nocturnal/95 via-emerald-nocturnal/80 to-transparent"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-nocturnal/95 via-emerald-nocturnal/70 to-emerald-nocturnal/15"
        />
      )}

      <div className="relative z-10 flex items-center justify-between gap-2 p-3 sm:gap-3 sm:p-5 md:p-6">
        <span className="inline-flex items-center rounded-full border border-gold-light/25 bg-emerald-deep/90 px-2.5 py-0.5 text-xs font-semibold text-gold-light backdrop-blur-sm sm:px-3.5 sm:py-1">
          {comm.category}
        </span>
        <span className="hidden items-center rounded-full border border-limestone/20 bg-emerald-deep/90 px-2.5 py-1 font-mono-tech text-xs font-semibold tracking-[0.12em] text-limestone backdrop-blur-sm sm:inline-flex">
          {indexLabel}
        </span>
      </div>

      <div
        className={`relative z-10 mt-auto p-3.5 pt-8 sm:p-6 sm:pt-16 ${
          isTall ? "lg:p-7" : ""
        }`}
      >
        <p className="text-xs font-medium text-gold-light">
          Koord: {comm.coordinator}
        </p>
        <h4
          className={`font-head mt-1 text-base font-semibold leading-[1.18] tracking-[-0.02em] text-limestone sm:mt-1.5 sm:text-xl md:text-2xl ${
            isTall ? "lg:text-[26px]" : ""
          }`}
        >
          {comm.name}
        </h4>
        <p className="typo-isi mt-2 hidden max-w-[54ch] text-limestone/90 md:block">
          {comm.description}
        </p>
      </div>
    </article>
  );
}
