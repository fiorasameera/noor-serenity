import { describe, expect, it } from "vitest";
import type { FinanceSummary, LedgerTransaction, MosqueConfig } from "../types/mosque";
import type { PublicSiteFinance, PublicSiteProfile } from "../types/publicSite";
import { buildPublicFinancePaths, buildPublicFridayPaths, buildPublicProfilePaths } from "./publicSiteSync";

const SAMPLE_CONFIG: MosqueConfig = {
  name: "Masjid Jami Royal Campaka",
  address: "Perumnas Royal Campaka Purwakarta",
  latitude: -6.5112686,
  longitude: 107.4869666,
  elevationM: 80,
  logoUrl: "https://example.supabase.co/storage/v1/object/public/mosque-media/logo.webp",
  logoStoragePath: "mosques/m1/logo/abc.webp",
  logoSha256: "abc",
  hijriOffsetDays: 0,
  prayerOffsets: { subuh: 1, terbit: 0, dhuha: 0, zuhur: 0, asar: 0, magrib: 2, isya: 0 },
  phaseDurationsSec: {
    preAdhanSubuh: 600,
    preAdhanDefault: 300,
    adhan: 210,
    iqamah: { subuh: 600, zuhur: 420, asar: 420, magrib: 300, isya: 420 },
    prayer: 600,
    khutbahQuiet: 2700,
  },
  audioSettings: {
    tarhim: { subuh: true, zuhur: false, asar: false, magrib: false, isya: false },
    beep: { subuh: true, zuhur: true, asar: true, magrib: true, isya: true },
  },
  standby: { enabled: true, startTime: "22:30", endTime: "03:00", wakeEarlyMinutes: 15 },
  financeDisplay: { showOnTv: true, showOnWeb: true, cycleMode: "FRIDAY_TO_THURSDAY" },
  slideIntervalSec: 18,
  prayerSource: "AUTO",
  myquranCityId: "38af86134b65d0f10fe33d30dd76442e",
  myquranCityName: "KAB. PURWAKARTA",
};

const SAMPLE_SUMMARY: FinanceSummary = {
  periodStart: "2026-11-27",
  periodEnd: "2026-12-03",
  periodLabel: "27 Nov 2026 - 03 Des 2026",
  cycleMode: "FRIDAY_TO_THURSDAY",
  openingBalance: 10_000_000,
  totalIncome: 3_500_000,
  totalExpense: 1_200_000,
  closingBalance: 12_300_000,
  computedAt: 1796000000000,
  ledgerRev: 4,
};

describe("publicSiteSync", () => {
  it("builds profile patch without exposing private storage paths or tv config", () => {
    const paths = buildPublicProfilePaths("Masjid-royal-campaka", SAMPLE_CONFIG, 1796000000000);
    const profile = paths["publicSites/Masjid-royal-campaka/profile"] as PublicSiteProfile;
    expect(profile.name).toBe("Masjid Jami Royal Campaka");
    expect(profile.latitude).toBe(-6.5112686);
    expect(profile.longitude).toBe(107.4869666);
    expect(profile.iqamahDurationsSec.subuh).toBe(600);
    expect((profile as unknown as Record<string, unknown>).logoStoragePath).toBeUndefined();
    expect(paths["publicSites/Masjid-royal-campaka/updatedAt"]).toBe(1796000000000);
  });

  it("builds friday patch including theme", () => {
    const paths = buildPublicFridayPaths(
      "Masjid-royal-campaka",
      {
        date: "2026-12-04",
        imamKhatib: "Ust. Ahmad",
        muadzin: "Sdr. Luthfi",
        theme: "Amanah Harta",
      },
      1796000000000,
    );
    expect(paths["publicSites/Masjid-royal-campaka/fridayOfficers"]).toEqual({
      date: "2026-12-04",
      imamKhatib: "Ust. Ahmad",
      muadzin: "Sdr. Luthfi",
      theme: "Amanah Harta",
      updatedAt: 1796000000000,
    });
  });

  it("aggregates 6-month cashflow, excludes soft-deleted txs, and strips audit emails", () => {
    // Nov 30, 2026 12:00 WIB
    const nowMs = Date.UTC(2026, 10, 30, 5, 0, 0);
    const ledger: LedgerTransaction[] = [
      {
        id: "tx1",
        type: "IN",
        date: "2026-11-27",
        category: "Infaq Jumat",
        title: "Kotak Amal Jumat",
        amount: 2_000_000,
        createdAt: nowMs - 1000,
        createdBy: "secret@admin.id",
        updatedAt: nowMs - 1000,
        updatedBy: "secret@admin.id",
      },
      {
        id: "tx2",
        type: "IN",
        date: "2026-11-28",
        category: "Donasi",
        title: "Transfer Jamaah",
        amount: 1_500_000,
        createdAt: nowMs - 500,
        createdBy: "secret@admin.id",
        updatedAt: nowMs - 500,
        updatedBy: "secret@admin.id",
      },
      {
        id: "tx3",
        type: "OUT",
        date: "2026-11-29",
        category: "Operasional",
        title: "Token Listrik",
        amount: 1_200_000,
        createdAt: nowMs,
        createdBy: "secret@admin.id",
        updatedAt: nowMs,
        updatedBy: "secret@admin.id",
      },
      {
        id: "tx_deleted",
        type: "IN",
        date: "2026-11-29",
        category: "Donasi",
        title: "Dihapus",
        amount: 9_999_999,
        createdAt: nowMs,
        createdBy: "secret@admin.id",
        updatedAt: nowMs,
        updatedBy: "secret@admin.id",
        deletedAt: nowMs,
        deletedBy: "secret@admin.id",
      },
    ];

    const paths = buildPublicFinancePaths("Masjid-royal-campaka", ledger, SAMPLE_SUMMARY, true, nowMs);
    const finance = paths["publicSites/Masjid-royal-campaka/financePublic"] as PublicSiteFinance;
    expect(finance.enabled).toBe(true);
    expect(finance.generalCashBalance).toBe(12_300_000);
    expect(finance.monthlyIncome).toBe(3_500_000);
    expect(finance.monthlyExpense).toBe(1_200_000);
    expect(finance.monthlyCashflow).toHaveLength(6);
    expect(finance.monthlyCashflow[5]?.kotakAmal).toBe(2_000_000);
    expect(finance.monthlyCashflow[5]?.infakDonasi).toBe(1_500_000);
    expect(finance.recentTransactions).toHaveLength(3);
    expect((finance.recentTransactions[0] as unknown as Record<string, unknown>).createdBy).toBeUndefined();
  });

  it("writes disabled stub when showOnWeb is false", () => {
    const paths = buildPublicFinancePaths("Masjid-royal-campaka", [], SAMPLE_SUMMARY, false, 1796000000000);
    const finance = paths["publicSites/Masjid-royal-campaka/financePublic"] as PublicSiteFinance;
    expect(finance.enabled).toBe(false);
    expect(finance.recentTransactions).toEqual([]);
    expect(finance.monthlyCashflow).toEqual([]);
  });
});
