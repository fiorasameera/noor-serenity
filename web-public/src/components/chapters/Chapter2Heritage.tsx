"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { VISION_MISSION } from "@/data";
import {
  RtlCalligraphyReveal,
  TypewriterText,
  VelmaxManifestoStatement,
} from "@/components/motion/KineticText";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { HistoryPathSection } from "./HistoryPathSection";
import { DkmOrgSection } from "./DkmOrgSection";

export function Chapter2Heritage() {
  const statementRef = useRef<HTMLDivElement>(null);
  const { isCalmMode } = useMotionMode();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const root = statementRef.current;
    if (!root) return;

    const revealEls = root.querySelectorAll<HTMLElement>("[data-velmax-reveal]");
    if (isCalmMode) {
      gsap.set(revealEls, { opacity: 1, y: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        revealEls,
        { opacity: 0, y: 26 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: root,
            start: "top 82%",
            once: true,
          },
        }
      );
    }, statementRef);

    return () => ctx.revert();
  }, [isCalmMode]);

  return (
    <section
      id="chapter-2"
      className="relative bg-limestone py-16 text-forest sm:py-20 lg:py-24"
    >
      {/* Velmax "01 The Studio" Inspired Editorial Statement */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div ref={statementRef}>
          <div data-velmax-reveal className="mb-5 sm:mb-6">
            <h2 className="typo-subbab text-forest">
              <span className="typo-bab mb-2.5 block text-gold-ink sm:mb-3">
                02 · Profil Masjid
              </span>
              <TypewriterText
                text="Visi dan Misi"
                cursorColorClass="bg-gold-ink"
              />
            </h2>
          </div>

          <VelmaxManifestoStatement segments={VISION_MISSION.visionSegments} />

          <div className="mt-8 grid grid-cols-1 gap-8 sm:mt-10 md:grid-cols-3 md:gap-[clamp(24px,3vw,48px)]">
            {VISION_MISSION.missions.map((mission) => (
              <div key={mission.id} data-velmax-reveal className="flex flex-col">
                <p className="min-h-[36px]">
                  <RtlCalligraphyReveal>
                    <span
                      lang="ar"
                      dir="rtl"
                      className="typo-ar-pillar inline-block text-gold-ink"
                    >
                      {mission.arabicLabel}
                    </span>
                  </RtlCalligraphyReveal>
                </p>
                <h3 className="font-head mt-2 text-xl font-bold leading-[1.16] tracking-[-0.022em] text-forest sm:text-[clamp(22px,2.2vw,28px)]">
                  {mission.title}
                </h3>
                <p className="font-mono-tech mt-1.5 text-xs font-medium uppercase tracking-[0.12em] text-gold-ink">
                  {mission.field}
                </p>
                <ul className="mt-4 space-y-2.5 border-t border-forest/10 pt-4">
                  {mission.points.map((point, idx) => (
                    <li
                      key={idx}
                      className="typo-isi flex items-start gap-2.5 text-muted-sage"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-[0.58em] h-1.5 w-1.5 shrink-0 rounded-full bg-gold"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Der Weg Inspired Glowing History Curve (Desktop & Mobile) */}
      <HistoryPathSection />

      {/* Sub-bab 3: Pengurus di Balik Masjid */}
      <div id="chapter-2-dkm" className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mt-12 border-t border-forest/15 pt-12 sm:mt-14 sm:pt-14">
          <DkmOrgSection />
        </div>
      </div>
    </section>
  );
}
