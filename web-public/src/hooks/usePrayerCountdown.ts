"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { PRAYER_SCHEDULE, PrayerTimeItem } from "@/data";

export interface PrayerCountdownState {
  mounted: boolean;
  nextPrayer: PrayerTimeItem;
  activePrayerId: string;
}

const WAJIB_PRAYERS = PRAYER_SCHEDULE.filter((p) => p.id !== "terbit");

function subscribeNoop() {
  return () => {};
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function getWibTotalSeconds(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hours = Number(map.hour ?? 0) % 24;
  const minutes = Number(map.minute ?? 0);
  const seconds = Number(map.second ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

function computeActivePrayer(
  wajibPrayers: PrayerTimeItem[],
  nowMs: number | null,
  mounted: boolean,
) {
  if (!mounted || nowMs === null) {
    return {
      nextPrayer: wajibPrayers[2] ?? wajibPrayers[0],
      activePrayerId: (wajibPrayers[2] ?? wajibPrayers[0]).id,
    };
  }

  const totalSeconds = getWibTotalSeconds(new Date(nowMs));

  for (const prayer of wajibPrayers) {
    const adzanSec = parseMinutes(prayer.adzanTime) * 60;
    const iqamahDuration = (prayer.iqamahOffsetMinutes ?? 10) * 60;
    if (totalSeconds >= adzanSec && totalSeconds < adzanSec + iqamahDuration) {
      return {
        nextPrayer: prayer,
        activePrayerId: prayer.id,
      };
    }
  }

  for (const prayer of wajibPrayers) {
    const adzanSec = parseMinutes(prayer.adzanTime) * 60;
    if (totalSeconds < adzanSec) {
      return {
        nextPrayer: prayer,
        activePrayerId: prayer.id,
      };
    }
  }

  return {
    nextPrayer: wajibPrayers[0],
    activePrayerId: wajibPrayers[0].id,
  };
}

export function usePrayerCountdown(schedule: PrayerTimeItem[] = PRAYER_SCHEDULE): PrayerCountdownState {
  const wajibPrayers = schedule.filter((p) => p.id !== "terbit");
  const safeWajib = wajibPrayers.length > 0 ? wajibPrayers : WAJIB_PRAYERS;
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const initialTick = window.setTimeout(() => setNowMs(Date.now()), 0);
    // Refresh once every 30s (no 1Hz root tree re-render now that seconds countdown was removed)
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);

    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(timer);
    };
  }, []);

  const computed = computeActivePrayer(safeWajib, nowMs, mounted);

  return {
    mounted,
    ...computed,
  };
}
