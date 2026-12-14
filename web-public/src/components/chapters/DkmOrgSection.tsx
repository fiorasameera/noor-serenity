"use client";

import React, { useMemo, useState } from "react";
import { TypewriterText } from "@/components/motion/KineticText";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import {
  SteppedDkmCarousel,
  type SteppedCarouselPerson,
} from "@/components/ui/SteppedDkmCarousel";

type DkmCategoryId = "inti" | "seksi" | "pendukung";

interface CategoryMeta {
  id: DkmCategoryId;
  label: string;
}

const CATEGORIES: CategoryMeta[] = [
  { id: "inti", label: "Pengurus Inti" },
  { id: "seksi", label: "Seksi & Bidang" },
  { id: "pendukung", label: "Pendukung" },
];

const HONORIFIC_PREFIXES = new Set([
  "KH.",
  "H.",
  "HJ.",
  "UST.",
  "USTADZAH",
  "DRS.",
  "IR.",
  "BPK.",
  "IBU",
  "SDR.",
  "SDRI.",
]);

function extractInitials(fullName: string): string {
  const words = fullName
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-z0-9.]/g, ""))
    .filter((w) => w.length > 0 && !HONORIFIC_PREFIXES.has(w.toUpperCase()));

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return "DK";
}

export function DkmOrgSection() {
  const [activeCategory, setActiveCategory] = useState<DkmCategoryId>("inti");
  const { dkmStructure } = usePublicSite();

  const itemsByCategory = useMemo<
    Record<DkmCategoryId, SteppedCarouselPerson[]>
  >(() => {
    const inti: SteppedCarouselPerson[] = dkmStructure.coreExecutives.map(
      (exec, idx) => ({
        id: `inti-${idx}-${exec.name}`,
        name: exec.name,
        role: exec.role,
        initials: exec.initials ?? extractInitials(exec.name),
        image: exec.image,
      })
    );

    const seksi: SteppedCarouselPerson[] = dkmStructure.divisions.map(
      (div, idx) => ({
        id: `seksi-${div.id}`,
        name: div.coordinator,
        role: div.name,
        initials: String(idx + 1).padStart(2, "0"),
        image: (div as { image?: string }).image,
      })
    );

    const pendukung: SteppedCarouselPerson[] = [
      ...dkmStructure.protectors,
      ...dkmStructure.advisors,
    ].map((person, idx) => ({
      id: `pendukung-${idx}-${person.name}`,
      name: person.name,
      role: person.role === "Pelindung" ? "Pelindung" : "Dewan Penasehat",
      initials: person.name.includes("RW 08")
        ? "RW"
        : extractInitials(person.name),
      image: person.image,
    }));

    return { inti, seksi, pendukung };
  }, [dkmStructure]);

  const activeItems = itemsByCategory[activeCategory];

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[290px_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[310px_minmax(0,1fr)] xl:gap-12">
        {/* Left Column: Heading & 3 Vertical Category Selectors */}
        <div className="flex flex-col justify-between">
          <div>
            <h3 className="typo-subbab text-forest">
              <TypewriterText
                text="Pengurus di Balik Masjid"
                cursorColorClass="bg-gold-ink"
              />
            </h3>
            <p className="typo-isi mt-3 text-muted-sage sm:mt-5">
              Amanah kepengurusan terbagi dalam tiga jajaran utama. Pilih
              kategori untuk menelusuri susunan pengurusnya.
            </p>

            <div
              role="tablist"
              aria-label="Kategori Pengurus DKM"
              className="mt-8 divide-y divide-forest/15 border-y border-forest/15"
            >
              {CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    id={`dkm-tab-${cat.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`dkm-panel-${cat.id}`}
                    onClick={() => setActiveCategory(cat.id)}
                    className="group flex min-h-14 w-full items-center gap-3 py-4 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full transition-transform duration-300 ${
                        isActive
                          ? "scale-100 bg-gold-ink"
                          : "scale-0 bg-forest/30 group-hover:scale-75"
                      }`}
                    />
                    <span
                      className={`font-head text-xl transition-colors duration-300 sm:text-2xl ${
                        isActive
                          ? "font-semibold text-forest"
                          : "font-normal text-muted-sage group-hover:text-forest"
                      }`}
                    >
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Stepped 5-Slot Portrait Carousel */}
        <div
          id={`dkm-panel-${activeCategory}`}
          role="tabpanel"
          aria-labelledby={`dkm-tab-${activeCategory}`}
          className="min-w-0 lg:pt-2"
        >
          <SteppedDkmCarousel
            key={activeCategory}
            items={activeItems}
            ariaLabel={`Carousel ${CATEGORIES.find((c) => c.id === activeCategory)?.label ?? "Pengurus DKM"}`}
          />
        </div>
      </div>
    </div>
  );
}
