"use client";

import React, { useCallback, useState } from "react";
import { DrawerProvider } from "@/components/layout/DrawerContext";
import { Preloader } from "@/components/layout/Preloader";
import { Navbar } from "@/components/layout/Navbar";
import { ChapterRail } from "@/components/layout/ChapterRail";
import { Chapter1Hero } from "@/components/chapters/Chapter1Hero";
import { Chapter2Heritage } from "@/components/chapters/Chapter2Heritage";
import { Chapter3SpacesDkm } from "@/components/chapters/Chapter3SpacesDkm";
import { Chapter4Programs } from "@/components/chapters/Chapter4Programs";
import { Chapter6Transparency } from "@/components/chapters/Chapter6Transparency";
import { Chapter6DakwahSchedule } from "@/components/chapters/Chapter6DakwahSchedule";
import { Chapter7MediaLinks } from "@/components/chapters/Chapter7MediaLinks";
import { Chapter8ServicesFooter } from "@/components/chapters/Chapter8ServicesFooter";
import { DkmDrawer } from "@/components/drawers/DkmDrawer";
import { FinanceAssetsDrawer } from "@/components/drawers/FinanceAssetsDrawer";
import { QrisModal } from "@/components/drawers/QrisModal";
import { MediaModals } from "@/components/drawers/MediaModals";
import { SerambiDrawer } from "@/components/drawers/SerambiDrawer";
import { ActionFormsDrawer } from "@/components/drawers/ActionFormsDrawer";
import { PublicSiteProvider, usePublicSite } from "@/components/providers/PublicSiteProvider";
import { usePrayerCountdown } from "@/hooks/usePrayerCountdown";

function ChapterFade({
  direction,
}: {
  direction: "dark-to-light" | "light-to-dark";
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative z-10 -my-px h-16 w-full sm:h-24 lg:h-28 ${
        direction === "dark-to-light"
          ? "bg-gradient-to-b from-emerald-deep to-limestone"
          : "bg-gradient-to-b from-limestone to-emerald-deep"
      }`}
    />
  );
}

function MasjidOnePageExperience() {
  const [activeChapter, setActiveChapter] = useState("chapter-1");
  const [activeTheme, setActiveTheme] = useState<"dark" | "light">("dark");
  const { prayerSchedule } = usePublicSite();
  const prayerState = usePrayerCountdown(prayerSchedule);

  const handleChapterChange = useCallback(
    (chapterId: string, theme: "dark" | "light") => {
      setActiveChapter(chapterId);
      setActiveTheme(theme);
    },
    []
  );

  return (
    <div className="relative min-h-dvh bg-emerald-deep text-limestone">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-full focus:bg-gold focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-emerald-deep"
      >
        Lewati ke konten utama
      </a>

      <Preloader />
      <Navbar
        activeTheme={activeTheme}
        activeChapter={activeChapter}
      />
      <ChapterRail
        activeChapter={activeChapter}
        activeTheme={activeTheme}
        onChapterChange={handleChapterChange}
      />

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Chapter1Hero prayerState={prayerState} />
        <ChapterFade direction="dark-to-light" />
        <Chapter2Heritage />
        <ChapterFade direction="light-to-dark" />
        <Chapter3SpacesDkm />
        <ChapterFade direction="dark-to-light" />
        <Chapter4Programs />
        <ChapterFade direction="light-to-dark" />
        <Chapter6DakwahSchedule />
        <ChapterFade direction="dark-to-light" />
        <Chapter6Transparency />
        <ChapterFade direction="light-to-dark" />
        <Chapter7MediaLinks />
        <ChapterFade direction="dark-to-light" />
        <Chapter8ServicesFooter />
      </main>

      <DkmDrawer />
      <FinanceAssetsDrawer />
      <QrisModal />
      <MediaModals />
      <SerambiDrawer />
      <ActionFormsDrawer />
    </div>
  );
}

export default function HomePage() {
  return (
    <PublicSiteProvider>
      <DrawerProvider>
        <MasjidOnePageExperience />
      </DrawerProvider>
    </PublicSiteProvider>
  );
}
