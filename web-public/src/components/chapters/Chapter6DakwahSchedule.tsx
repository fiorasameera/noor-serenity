"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Calendar,
  Clock,
  ExternalLink,
  GraduationCap,
  Mic2,
  Sparkles,
} from "lucide-react";
import {
  ANNUAL_AGENDA,
  ARTICLES,
  FRIDAY_IMAM_SCHEDULE,
  GOODNESS_LINKS,
  KAJIAN_SCHEDULE,
} from "@/data";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { TypewriterText } from "@/components/motion/KineticText";
import { useDrawer } from "@/components/layout/DrawerContext";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";

export function Chapter6DakwahSchedule() {
  const [activeTab, setActiveTab] = useState<"kajian" | "khutbah" | "tahunan">(
    "kajian"
  );
  const [hoveredArticleId, setHoveredArticleId] = useState<string>(
    ARTICLES[0].id
  );
  const { isCalmMode } = useMotionMode();
  const { openActionForm, openArticle } = useDrawer();
  const { fridayList } = usePublicSite();

  const activePreviewArticle =
    ARTICLES.find((a) => a.id === hoveredArticleId) ?? ARTICLES[0];

  return (
    <section
      id="chapter-5"
      className="relative overflow-hidden bg-emerald-deep py-16 text-limestone sm:py-20 lg:py-24"
    >
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        {/* Sub-bab 1: Kajian dan Upskilling (+ Khutbah Jumat & Agenda Tahunan) */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="typo-subbab text-limestone">
              <span className="typo-bab mb-2.5 block text-gold-light sm:mb-3">
                05 · Artikel, Kajian, Khutbah Jumat &amp; Agenda Tahunan
              </span>
              <TypewriterText text="Kajian dan Upskilling" />
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Kategori jadwal dakwah"
            className="inline-flex flex-wrap rounded-full border border-gold/25 bg-obsidian p-1"
          >
            {[
              { id: "kajian", label: "Kajian & Upskilling", icon: GraduationCap },
              { id: "khutbah", label: "Khutbah Jumat & Imam", icon: Mic2 },
              { id: "tahunan", label: "PHBI & Ramadhan", icon: Sparkles },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`relative inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    active ? "text-emerald-deep" : "text-limestone/80 hover:text-gold-light"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={isCalmMode ? undefined : "chapter5-schedule-pill"}
                      className="absolute inset-0 rounded-full bg-gold"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 sm:mt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={isCalmMode ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={isCalmMode ? undefined : { opacity: 0, y: -6 }}
              transition={
                isCalmMode
                  ? { duration: 0 }
                  : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
              }
            >
              {activeTab === "kajian" && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {KAJIAN_SCHEDULE.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-col justify-between rounded-2xl border border-gold/20 bg-obsidian p-3.5 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                      <span className="rounded-full border border-gold/25 bg-emerald-deep px-2.5 py-0.5 text-xs font-semibold text-gold-light sm:px-3 sm:py-1">
                        {k.category}
                      </span>
                      <span className="hidden text-xs text-limestone/80 sm:inline">
                        {k.audience}
                      </span>
                    </div>
                    <h3 className="font-head mt-2.5 text-base font-semibold leading-snug text-limestone sm:mt-3 sm:text-xl md:text-2xl">
                      {k.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-gold-light sm:typo-isi sm:mt-2">
                      {k.speaker}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-1.5 border-t border-gold/15 pt-3 text-xs text-limestone sm:mt-5 sm:pt-4">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-gold-light" />
                      <span>
                        {k.day} • {k.time}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        openActionForm("pendaftaran", { programId: "reg-kajian" })
                      }
                      className="inline-flex min-h-11 items-center px-2 font-semibold text-gold-light hover:underline"
                    >
                      Daftar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "khutbah" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {fridayList.map((f) => (
                  <div
                    key={`${f.week}-${f.date}`}
                    className="rounded-2xl border border-gold/20 bg-obsidian p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold uppercase tracking-wider text-gold-light">
                        {f.week} • {f.date}
                      </span>
                      <span className="text-limestone/80">Muadzin: {f.muadzin}</span>
                    </div>
                    <h3 className="font-head mt-2 text-xl font-semibold text-limestone sm:text-2xl">
                      {f.theme}
                    </h3>
                    <p className="typo-isi mt-2 text-limestone/80">
                      Khatib: <strong className="text-limestone">{f.khatib}</strong> •
                      Imam: <span>{f.imam}</span>
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-3xl border border-gold/20 bg-obsidian p-6 lg:col-span-5">
                <h3 className="typo-panel text-limestone">
                  Jadwal Imam Rawatib Harian
                </h3>
                <p className="typo-isi mt-1 text-limestone/80">
                  Petugas imam sholat fardhu lima waktu Masjid Jami Royal Campaka
                </p>
                <div className="mt-5 divide-y divide-gold/15">
                  {FRIDAY_IMAM_SCHEDULE.dailyImams.map((imam) => (
                    <div key={imam.prayer} className="py-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-gold-light">
                          {imam.prayer}
                        </span>
                        <span className="font-medium text-limestone">
                          {imam.primaryImam}
                        </span>
                      </div>
                      <p className="mt-0.5 text-right text-xs text-limestone/75">
                        Badal: {imam.backupImam}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "tahunan" && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {ANNUAL_AGENDA.map((ag) => (
                <div
                  key={ag.id}
                  className="flex flex-col justify-between rounded-2xl border border-gold/20 bg-obsidian p-3.5 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                      <span className="rounded-full border border-gold/25 bg-emerald-deep px-2.5 py-0.5 text-xs font-semibold text-gold-light sm:px-3">
                        {ag.season}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-limestone/80">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-gold-light" />
                        {ag.timing}
                      </span>
                    </div>
                    <h3 className="font-head mt-2.5 text-base font-semibold leading-snug text-limestone sm:mt-3 sm:text-xl md:text-2xl">
                      {ag.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs text-limestone/80 sm:typo-isi sm:mt-2 sm:line-clamp-none">
                      {ag.description}
                    </p>
                  </div>
                  <p className="mt-3 border-t border-gold/15 pt-2.5 text-xs font-medium text-gold-light sm:mt-4 sm:pt-3">
                    Penanggung Jawab: {ag.coordinator}
                  </p>
                </div>
              ))}
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Sub-bab 2: Jejak Dakwah */}
        <div className="mt-12 border-t border-gold/15 pt-12 sm:mt-14 sm:pt-14">
          <h3 className="typo-subbab text-limestone">
            <TypewriterText
              text="Jejak Dakwah"
              cursorColorClass="bg-gold-light"
            />
          </h3>

          <div className="mt-6 grid items-start gap-10 sm:mt-8 lg:grid-cols-12">
            <div className="divide-y divide-gold/15 border-y border-gold/15 lg:col-span-7">
              {ARTICLES.map((article) => {
                const isHovered = article.id === hoveredArticleId;
                return (
                  <button
                    key={article.id}
                    type="button"
                    onMouseEnter={() => {
                      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
                        setHoveredArticleId(article.id);
                      }
                    }}
                    onFocus={() => setHoveredArticleId(article.id)}
                    onClick={() => openArticle(article)}
                    className="group flex w-full items-start justify-between gap-4 py-6 text-left transition-colors"
                  >
                    <div
                      className={`transition-transform duration-300 ${
                        !isCalmMode && isHovered ? "translate-x-2" : ""
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="rounded-full border border-gold/25 bg-obsidian px-3 py-0.5 font-semibold text-gold-light">
                          {article.category}
                        </span>
                        <span className="text-limestone/75">{article.date}</span>
                      </div>
                      <h4 className="font-head mt-2.5 text-xl font-semibold text-limestone transition-colors group-hover:text-gold-light sm:text-2xl">
                        {article.title}
                      </h4>
                      <p className="typo-isi mt-1.5 line-clamp-2 text-limestone/80">
                        {article.excerpt}
                      </p>
                    </div>
                    <span className="mt-2 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-gold/30 text-gold-light transition-colors group-hover:bg-gold group-hover:text-emerald-deep">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Sticky Preview Card */}
            <div className="hidden lg:sticky lg:top-28 lg:col-span-5 lg:block">
              <button
                type="button"
                onClick={() => openArticle(activePreviewArticle)}
                className="w-full overflow-hidden rounded-3xl border border-gold/20 bg-obsidian p-5 text-left shadow-sm transition-colors hover:border-gold"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activePreviewArticle.id}
                    initial={isCalmMode ? false : { opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={isCalmMode ? undefined : { opacity: 0, scale: 0.985 }}
                    transition={
                      isCalmMode
                        ? { duration: 0 }
                        : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                    }
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-emerald-nocturnal">
                      <Image
                        src={activePreviewArticle.image}
                        alt={activePreviewArticle.title}
                        fill
                        sizes="(max-width: 1280px) 40vw, 480px"
                        className="object-cover"
                      />
                    </div>
                    <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-gold-light">
                      {activePreviewArticle.category} •{" "}
                      {activePreviewArticle.author}
                    </p>
                    <h4 className="font-head mt-1.5 text-xl font-semibold text-limestone">
                      {activePreviewArticle.title}
                    </h4>
                    <p className="mt-2 text-xs font-medium text-gold-light">
                      Klik untuk membaca artikel penuh →
                    </p>
                  </motion.div>
                </AnimatePresence>
              </button>
            </div>
          </div>
        </div>

        {/* Sub-bab 3: Link Kebaikan */}
        <div className="mt-12 border-t border-gold/15 pt-12 sm:mt-14 sm:pt-14">
          <h3 className="typo-subbab text-limestone">
            <TypewriterText
              text="Link Kebaikan"
              cursorColorClass="bg-gold-light"
            />
          </h3>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4 lg:grid-cols-4">
            {GOODNESS_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-2xl border border-gold/20 bg-obsidian p-3.5 transition-colors hover:border-gold sm:p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-gold/25 bg-emerald-deep px-2.5 py-0.5 text-xs font-semibold text-gold-light sm:px-3">
                      {link.badge}
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-gold-light transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                  <h4 className="font-head mt-2.5 text-base font-semibold leading-snug text-limestone group-hover:text-gold-light sm:mt-3 sm:text-lg">
                    {link.title}
                  </h4>
                  <p className="mt-1.5 line-clamp-3 text-xs text-limestone/80 sm:typo-isi sm:mt-2 sm:line-clamp-none">
                    {link.description}
                  </p>
                </div>
                <p className="mt-3 font-mono-tech text-xs text-gold-light sm:mt-4">
                  {link.source}
                </p>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
