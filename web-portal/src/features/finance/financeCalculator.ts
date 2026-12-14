import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import type {
  CustomDateRange,
  CycleMode,
  FinanceClosingRecord,
  FinanceDisplayConfig,
  FinanceSummary,
  LedgerTransaction,
} from "../../types/mosque";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_CUSTOM_RANGE_DAYS = 31;

export function isValidIsoDate(value?: string): value is string {
  return typeof value === "string" && ISO_DATE_RE.test(value);
}

export function extractCustomRange(
  config?: Pick<FinanceDisplayConfig, "cycleMode" | "customStartDate" | "customEndDate">,
): CustomDateRange | undefined {
  if (config?.cycleMode !== "CUSTOM_RANGE") return undefined;
  const startDate = config.customStartDate?.trim();
  const endDate = config.customEndDate?.trim();
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || startDate > endDate) {
    return undefined;
  }
  return { startDate, endDate };
}

export function formatCycleModeLabel(cycleMode: CycleMode, customRange?: CustomDateRange): string {
  if (cycleMode === "MONDAY_TO_SUNDAY") return "Senin s.d. Minggu";
  if (cycleMode === "CUSTOM_RANGE") {
    if (customRange && isValidIsoDate(customRange.startDate) && isValidIsoDate(customRange.endDate)) {
      const rangeText =
        customRange.startDate === customRange.endDate
          ? formatIsoShortId(customRange.startDate)
          : `${formatIsoShortId(customRange.startDate)} - ${formatIsoShortId(customRange.endDate)}`;
      return `Tanggal Pilihan (${rangeText})`;
    }
    return "Tanggal Pilihan";
  }
  return "Jumat s.d. Kamis";
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function countInclusiveDays(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / DAY_MS) + 1;
}

export function getMaxEndDateIso(startIso: string, maxDays = MAX_CUSTOM_RANGE_DAYS): string {
  return addDaysIso(startIso, Math.max(0, maxDays - 1));
}

export function clampEndDateForStart(
  startIso: string,
  currentEndIso?: string,
  maxDays = MAX_CUSTOM_RANGE_DAYS,
): string {
  if (!isValidIsoDate(currentEndIso) || currentEndIso < startIso) {
    return startIso;
  }
  if (countInclusiveDays(startIso, currentEndIso) > maxDays) {
    return getMaxEndDateIso(startIso, maxDays);
  }
  return currentEndIso;
}

export function validateCustomDateRange(
  startDate?: string,
  endDate?: string,
  maxDays = MAX_CUSTOM_RANGE_DAYS,
): string | null {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return "Tanggal mulai dan tanggal akhir wajib diisi.";
  }
  if (startDate > endDate) {
    return "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.";
  }
  if (countInclusiveDays(startDate, endDate) > maxDays) {
    return `Rentang tanggal maksimal ${maxDays} hari (1 bulan) agar laporan tidak penuh.`;
  }
  return null;
}

function getWibTodayIsoInternal(nowMs = Date.now()): string {
  const wib = new Date(nowMs + WIB_OFFSET_MS);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(wib.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getLastNDaysRangeIso(days: number, nowMs = Date.now()): CustomDateRange {
  const clampedDays = Math.min(MAX_CUSTOM_RANGE_DAYS, Math.max(1, Math.trunc(days)));
  const endDate = getWibTodayIsoInternal(nowMs);
  return {
    startDate: addDaysIso(endDate, -(clampedDays - 1)),
    endDate,
  };
}

export function getPreviousMonthRangeIso(nowMs = Date.now()): CustomDateRange {
  const wib = new Date(nowMs + WIB_OFFSET_MS);
  const prevEnd = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), 0));
  const yy = prevEnd.getUTCFullYear();
  const mm = String(prevEnd.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(prevEnd.getUTCDate()).padStart(2, "0");
  return {
    startDate: `${yy}-${mm}-01`,
    endDate: `${yy}-${mm}-${dd}`,
  };
}

export function formatIsoShortId(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return format(new Date(y, m - 1, d), "dd MMM yyyy", { locale: idLocale });
}

export function getWeeklyPeriodRange(
  cycleMode: CycleMode,
  nowMs = Date.now(),
  customRange?: CustomDateRange,
): { periodStart: string; periodEnd: string; periodLabel: string } {
  if (
    cycleMode === "CUSTOM_RANGE" &&
    customRange &&
    isValidIsoDate(customRange.startDate) &&
    isValidIsoDate(customRange.endDate) &&
    customRange.startDate <= customRange.endDate
  ) {
    const periodLabel =
      customRange.startDate === customRange.endDate
        ? formatIsoShortId(customRange.startDate)
        : `${formatIsoShortId(customRange.startDate)} - ${formatIsoShortId(customRange.endDate)}`;
    return {
      periodStart: customRange.startDate,
      periodEnd: customRange.endDate,
      periodLabel,
    };
  }

  const wib = new Date(nowMs + WIB_OFFSET_MS);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(wib.getUTCDate()).padStart(2, "0");
  const todayIso = `${yyyy}-${mm}-${dd}`;
  const weekdaySun0 = wib.getUTCDay();

  // Jumat = 5, Senin = 1
  const anchorWeekday = cycleMode === "MONDAY_TO_SUNDAY" ? 1 : 5;
  const diffDays = (weekdaySun0 - anchorWeekday + 7) % 7;
  const periodStart = addDaysIso(todayIso, -diffDays);
  const periodEnd = addDaysIso(periodStart, 6);

  return {
    periodStart,
    periodEnd,
    periodLabel: `${formatIsoShortId(periodStart)} - ${formatIsoShortId(periodEnd)}`,
  };
}

/**
 * Mencari catatan tutup buku terbaru dengan cutoffDate < beforeDateIso
 * agar perhitungan saldo awal tidak menghitung ganda transaksi yang sudah ditutup buku.
 */
export function resolvePriorClosing(
  closings: FinanceClosingRecord[] | undefined,
  beforeDateIso: string,
): FinanceClosingRecord | null {
  if (!closings || closings.length === 0) return null;
  let best: FinanceClosingRecord | null = null;
  for (const rec of closings) {
    if (rec.cutoffDate < beforeDateIso && (!best || rec.cutoffDate > best.cutoffDate)) {
      best = rec;
    }
  }
  return best;
}

/**
 * Menghitung saldo kumulatif terverifikasi hingga akhir cutoffDateIso (inklusif),
 * memperhitungkan tutup buku sebelumnya bila ada.
 */
export function computeBalanceUpToDate(
  ledgerItems: LedgerTransaction[],
  cutoffDateIso: string,
  closings: FinanceClosingRecord[] = [],
): { closingBalance: number; transactionCount: number; baseClosing: FinanceClosingRecord | null } {
  const baseClosing = resolvePriorClosing(closings, cutoffDateIso);
  const baseCutoff = baseClosing?.cutoffDate ?? "";
  let balance = baseClosing ? baseClosing.closingBalance : 0;
  let count = 0;

  for (const tx of ledgerItems) {
    if (tx.deletedAt) continue;
    if (baseCutoff && tx.date <= baseCutoff) continue;
    if (tx.date <= cutoffDateIso) {
      balance += tx.type === "IN" ? tx.amount : -tx.amount;
      count += 1;
    }
  }

  return { closingBalance: balance, transactionCount: count, baseClosing };
}

export function computeWeeklySummary(
  ledgerItems: LedgerTransaction[],
  cycleMode: CycleMode,
  nowMs = Date.now(),
  priorClosingBalance = 0,
  ledgerRev = 1,
  closings: FinanceClosingRecord[] = [],
  customRange?: CustomDateRange,
): FinanceSummary {
  const { periodStart, periodEnd, periodLabel } = getWeeklyPeriodRange(cycleMode, nowMs, customRange);
  const activeItems = ledgerItems.filter((tx) => !tx.deletedAt);
  const baseClosing = resolvePriorClosing(closings, periodStart);
  const baseCutoff = baseClosing?.cutoffDate ?? "";

  let openingBalance = baseClosing ? baseClosing.closingBalance : priorClosingBalance;
  let totalIncome = 0;
  let totalExpense = 0;

  for (const tx of activeItems) {
    if (tx.date < periodStart) {
      if (baseCutoff && tx.date <= baseCutoff) continue;
      openingBalance += tx.type === "IN" ? tx.amount : -tx.amount;
    } else if (tx.date <= periodEnd) {
      if (tx.type === "IN") {
        totalIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
      }
    }
  }

  const closingBalance = openingBalance + totalIncome - totalExpense;
  const recentTransactions = activeItems
    .filter((tx) => tx.date >= periodStart && tx.date <= periodEnd)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
    .slice(0, 20)
    .map((tx) => ({
      date: tx.date,
      type: tx.type,
      title: tx.title,
      amount: tx.amount,
    }));

  return {
    periodStart,
    periodEnd,
    periodLabel,
    cycleMode,
    openingBalance,
    totalIncome,
    totalExpense,
    closingBalance,
    recentTransactions,
    computedAt: nowMs,
    ledgerRev,
  };
}

export function filterTransactionsInRange(
  ledgerItems: LedgerTransaction[],
  startIso: string,
  endIso: string,
): LedgerTransaction[] {
  return ledgerItems
    .filter((tx) => !tx.deletedAt && tx.date >= startIso && tx.date <= endIso)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

/**
 * Bila pekan berjalan (offset 0) belum memiliki transaksi, arahkan tampilan default
 * ke pekan terakhir yang memiliki transaksi aktif agar laporan tidak tampak kosong
 * saat siklus baru baru saja berganti (mis. hari Jumat/Sabtu pagi).
 */
export function resolveLatestActiveWeekOffset(
  ledgerItems: LedgerTransaction[],
  cycleMode: CycleMode,
  nowMs = Date.now(),
  customRange?: CustomDateRange,
): number {
  if (
    cycleMode === "CUSTOM_RANGE" &&
    customRange &&
    isValidIsoDate(customRange.startDate) &&
    isValidIsoDate(customRange.endDate) &&
    customRange.startDate <= customRange.endDate
  ) {
    return 0;
  }
  const activeItems = ledgerItems.filter((tx) => !tx.deletedAt);
  if (activeItems.length === 0) return 0;

  const currentRange = getWeeklyPeriodRange(cycleMode, nowMs, customRange);
  const hasCurrentWeekTx = activeItems.some(
    (tx) => tx.date >= currentRange.periodStart && tx.date <= currentRange.periodEnd,
  );
  if (hasCurrentWeekTx) return 0;

  let latestDate = "";
  for (const tx of activeItems) {
    if (tx.date <= currentRange.periodEnd && tx.date > latestDate) {
      latestDate = tx.date;
    }
  }
  if (!latestDate) return 0;

  const latestMs = new Date(`${latestDate}T12:00:00+07:00`).getTime();
  const latestStart = getWeeklyPeriodRange(cycleMode, latestMs).periodStart;
  const diffDays = Math.round(
    (new Date(`${latestStart}T00:00:00Z`).getTime() -
      new Date(`${currentRange.periodStart}T00:00:00Z`).getTime()) /
      86_400_000,
  );
  return Math.min(0, Math.round(diffDays / 7));
}
