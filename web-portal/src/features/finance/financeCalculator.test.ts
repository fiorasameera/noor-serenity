import { describe, expect, it } from "vitest";
import type { FinanceClosingRecord, LedgerTransaction } from "../../types/mosque";
import {
  clampEndDateForStart,
  computeBalanceUpToDate,
  computeWeeklySummary,
  countInclusiveDays,
  getLastNDaysRangeIso,
  getMaxEndDateIso,
  getPreviousMonthRangeIso,
  getWeeklyPeriodRange,
  MAX_CUSTOM_RANGE_DAYS,
  resolveLatestActiveWeekOffset,
  validateCustomDateRange,
} from "./financeCalculator";

function makeTx(partial: Partial<LedgerTransaction> & { id: string; date: string; type: "IN" | "OUT"; amount: number }): LedgerTransaction {
  return {
    category: "Umum",
    title: "Transaksi",
    createdAt: 1000,
    createdBy: "bendahara@example.com",
    updatedAt: 1000,
    updatedBy: "bendahara@example.com",
    ...partial,
  };
}

describe("financeCalculator", () => {
  it("resolves FRIDAY_TO_THURSDAY period in Asia/Jakarta regardless of UTC midnight shift", () => {
    // 2026-11-17 01:00 WIB is 2026-11-16 18:00 UTC (previous UTC day!)
    const wibTuesdayEarly = Date.UTC(2026, 10, 16, 18, 0, 0);
    const range = getWeeklyPeriodRange("FRIDAY_TO_THURSDAY", wibTuesdayEarly);
    expect(range.periodStart).toBe("2026-11-13");
    expect(range.periodEnd).toBe("2026-11-19");
  });

  it("resolves MONDAY_TO_SUNDAY period in Asia/Jakarta", () => {
    const tuesdayAfternoonWib = Date.UTC(2026, 10, 17, 8, 0, 0);
    const range = getWeeklyPeriodRange("MONDAY_TO_SUNDAY", tuesdayAfternoonWib);
    expect(range.periodStart).toBe("2026-11-16");
    expect(range.periodEnd).toBe("2026-11-22");
  });

  it("computes opening, income, expense, closing, and excludes soft-deleted items", () => {
    const now = Date.UTC(2026, 10, 17, 8, 0, 0);
    const items: LedgerTransaction[] = [
      makeTx({ id: "t1", date: "2026-11-10", type: "IN", amount: 10_000_000, title: "Saldo Sebelumnya" }),
      makeTx({ id: "t2", date: "2026-11-12", type: "OUT", amount: 1_500_000, title: "Listrik" }),
      makeTx({ id: "t3", date: "2026-11-13", type: "IN", amount: 4_000_000, title: "Kotak Jumat", updatedAt: 2000 }),
      makeTx({ id: "t4", date: "2026-11-15", type: "OUT", amount: 500_000, title: "Kebersihan", updatedAt: 3000 }),
      makeTx({ id: "t5", date: "2026-11-16", type: "IN", amount: 999_000, title: "Salah Input", deletedAt: 4000, deletedBy: "bendahara" }),
    ];

    const summary = computeWeeklySummary(items, "FRIDAY_TO_THURSDAY", now);
    expect(summary.openingBalance).toBe(8_500_000);
    expect(summary.totalIncome).toBe(4_000_000);
    expect(summary.totalExpense).toBe(500_000);
    expect(summary.closingBalance).toBe(12_000_000);
    expect(summary.recentTransactions?.map((tx) => tx.title)).toEqual(["Kebersihan", "Kotak Jumat"]);
  });

  it("uses financeClosings baseline without double-counting transactions on or before cutoffDate", () => {
    const now = Date.UTC(2026, 10, 17, 8, 0, 0); // Week 2026-11-13 .. 2026-11-19
    const closings: FinanceClosingRecord[] = [
      {
        id: "2026-11-12",
        cutoffDate: "2026-11-12",
        closingBalance: 8_500_000,
        transactionCount: 2,
        closedAt: 1000,
        closedBy: "bendahara@example.com",
      },
    ];
    const items: LedgerTransaction[] = [
      makeTx({ id: "t1", date: "2026-11-10", type: "IN", amount: 10_000_000, title: "Lama" }),
      makeTx({ id: "t2", date: "2026-11-12", type: "OUT", amount: 1_500_000, title: "Lama Keluar" }),
      makeTx({ id: "t3", date: "2026-11-14", type: "IN", amount: 2_000_000, title: "Infaq Baru" }),
    ];

    // Even when historical transactions <= cutoffDate still exist, balance is NOT double-counted.
    const withFullLedger = computeWeeklySummary(items, "FRIDAY_TO_THURSDAY", now, 0, 1, closings);
    expect(withFullLedger.openingBalance).toBe(8_500_000);
    expect(withFullLedger.totalIncome).toBe(2_000_000);
    expect(withFullLedger.closingBalance).toBe(10_500_000);

    // Even if historical transactions <= cutoffDate are archived/pruned, balance remains identical.
    const withPrunedLedger = computeWeeklySummary([items[2]], "FRIDAY_TO_THURSDAY", now, 0, 1, closings);
    expect(withPrunedLedger.openingBalance).toBe(8_500_000);
    expect(withPrunedLedger.closingBalance).toBe(10_500_000);

    // Next closing calculation builds strictly on top of prior closing.
    const nextClosing = computeBalanceUpToDate(items, "2026-11-19", closings);
    expect(nextClosing.closingBalance).toBe(10_500_000);
    expect(nextClosing.transactionCount).toBe(1);
  });

  it("resolves latest active week offset when the new Friday-Thursday cycle has no transactions yet", () => {
    const saturdayNov21Wib = Date.UTC(2026, 10, 21, 3, 0, 0); // 2026-11-21 10:00 WIB (period 20 Nov - 26 Nov)
    const items: LedgerTransaction[] = [
      makeTx({ id: "t1", date: "2026-11-13", type: "IN", amount: 380_500, title: "Infaq Jumat 13 November 2026" }),
      makeTx({ id: "t2", date: "2026-11-19", type: "OUT", amount: 150_000, title: "Operasional rutin masjid" }),
      makeTx({ id: "t3", date: "2026-11-19", type: "IN", amount: 30_000, title: "Rekap Infaq dan Shodaqoh" }),
    ];

    expect(resolveLatestActiveWeekOffset(items, "FRIDAY_TO_THURSDAY", saturdayNov21Wib)).toBe(-1);
  });

  it("computes CUSTOM_RANGE summary strictly within chosen start and end dates", () => {
    const items: LedgerTransaction[] = [
      makeTx({ id: "t1", date: "2026-11-01", type: "IN", amount: 5_000_000, title: "Saldo Awal Bulan" }),
      makeTx({ id: "t2", date: "2026-11-10", type: "IN", amount: 2_000_000, title: "Donasi 10 Nov" }),
      makeTx({ id: "t3", date: "2026-11-12", type: "OUT", amount: 500_000, title: "Operasional 12 Nov" }),
      makeTx({ id: "t4", date: "2026-11-15", type: "IN", amount: 900_000, title: "Setelah Rentang" }),
    ];

    const multiDayRange = getWeeklyPeriodRange("CUSTOM_RANGE", Date.UTC(2026, 10, 20), {
      startDate: "2026-11-10",
      endDate: "2026-11-12",
    });
    expect(multiDayRange.periodStart).toBe("2026-11-10");
    expect(multiDayRange.periodEnd).toBe("2026-11-12");
    expect(multiDayRange.periodLabel).toBe("10 Nov 2026 - 12 Nov 2026");

    const singleDayRange = getWeeklyPeriodRange("CUSTOM_RANGE", Date.UTC(2026, 10, 20), {
      startDate: "2026-11-10",
      endDate: "2026-11-10",
    });
    expect(singleDayRange.periodLabel).toBe("10 Nov 2026");

    const summary = computeWeeklySummary(
      items,
      "CUSTOM_RANGE",
      Date.UTC(2026, 10, 20),
      0,
      1,
      [],
      { startDate: "2026-11-10", endDate: "2026-11-12" },
    );
    expect(summary.openingBalance).toBe(5_000_000);
    expect(summary.totalIncome).toBe(2_000_000);
    expect(summary.totalExpense).toBe(500_000);
    expect(summary.closingBalance).toBe(6_500_000);
    expect(summary.recentTransactions?.map((tx) => tx.title)).toEqual(["Operasional 12 Nov", "Donasi 10 Nov"]);
    expect(resolveLatestActiveWeekOffset(items, "CUSTOM_RANGE", Date.UTC(2026, 10, 20), {
      startDate: "2026-11-10",
      endDate: "2026-11-12",
    })).toBe(0);
  });

  it("enforces max 31-day (1-month) validation and presets in WIB", () => {
    expect(MAX_CUSTOM_RANGE_DAYS).toBe(31);
    expect(countInclusiveDays("2026-01-01", "2026-01-01")).toBe(1);
    expect(countInclusiveDays("2026-01-01", "2026-01-31")).toBe(31);
    expect(getMaxEndDateIso("2026-01-01")).toBe("2026-01-31");

    expect(validateCustomDateRange("2026-01-01", "2026-01-01")).toBeNull();
    expect(validateCustomDateRange("2026-01-01", "2026-01-31")).toBeNull();
    expect(validateCustomDateRange("2026-01-01", "2026-02-01")).toContain("maksimal 31 hari");
    expect(validateCustomDateRange("2026-01-15", "2026-01-10")).toContain("tidak boleh lebih besar");
    expect(validateCustomDateRange("", "2026-01-10")).toContain("wajib diisi");

    expect(clampEndDateForStart("2026-03-10", "2026-03-05")).toBe("2026-03-10");
    expect(clampEndDateForStart("2026-03-01", "2026-04-15")).toBe("2026-03-31");

    // 2026-03-01 01:00 WIB is 2026-02-28 18:00 UTC -> WIB month is March, previous month is Feb (28 days)
    const marchEarlyWib = Date.UTC(2026, 1, 28, 18, 0, 0);
    expect(getLastNDaysRangeIso(7, marchEarlyWib)).toEqual({
      startDate: "2026-02-23",
      endDate: "2026-03-01",
    });
    expect(getPreviousMonthRangeIso(marchEarlyWib)).toEqual({
      startDate: "2026-02-01",
      endDate: "2026-02-28",
    });
  });
});
