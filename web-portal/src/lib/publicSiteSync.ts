import type {
  FinanceSummary,
  FridayOfficers,
  LedgerTransaction,
  MosqueConfig,
} from "../types/mosque";
import type {
  PublicLedgerItem,
  PublicMonthlyCashflowPoint,
  PublicSiteFinance,
  PublicSiteFriday,
  PublicSiteProfile,
} from "../types/publicSite";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const SHORT_MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/**
 * Membangun patch multi-path ke /publicSites/{mosqueId}/profile dari konfigurasi utama masjid.
 */
export function buildPublicProfilePaths(
  mosqueId: string,
  config: MosqueConfig,
  nowMs = Date.now(),
): Record<string, unknown> {
  const profile: PublicSiteProfile = {
    name: config.name,
    address: config.address,
    logoUrl: config.logoUrl ?? "",
    latitude: config.latitude,
    longitude: config.longitude,
    elevationM: config.elevationM,
    myquranCityId: config.myquranCityId,
    ...(config.myquranCityName ? { myquranCityName: config.myquranCityName } : {}),
    prayerSource: config.prayerSource ?? "AUTO",
    prayerOffsets: { ...config.prayerOffsets },
    hijriOffsetDays: config.hijriOffsetDays ?? 0,
    iqamahDurationsSec: { ...config.phaseDurationsSec.iqamah },
    updatedAt: nowMs,
  };

  return {
    [`publicSites/${mosqueId}/profile`]: profile,
    [`publicSites/${mosqueId}/updatedAt`]: nowMs,
  };
}

/**
 * Membangun patch multi-path ke /publicSites/{mosqueId}/fridayOfficers.
 */
export function buildPublicFridayPaths(
  mosqueId: string,
  fridayOfficers: Pick<FridayOfficers, "date" | "imamKhatib" | "muadzin" | "theme" | "upcoming">,
  nowMs = Date.now(),
): Record<string, unknown> {
  const payload: PublicSiteFriday = {
    date: fridayOfficers.date,
    imamKhatib: fridayOfficers.imamKhatib,
    muadzin: fridayOfficers.muadzin,
    ...(fridayOfficers.theme?.trim() ? { theme: fridayOfficers.theme.trim() } : {}),
    ...(fridayOfficers.upcoming ? { upcoming: fridayOfficers.upcoming } : {}),
    updatedAt: nowMs,
  };

  return {
    [`publicSites/${mosqueId}/fridayOfficers`]: payload,
    [`publicSites/${mosqueId}/updatedAt`]: nowMs,
  };
}

function getWibYearMonth(nowMs: number): { year: number; month1: number } {
  const wib = new Date(nowMs + WIB_OFFSET_MS);
  return {
    year: wib.getUTCFullYear(),
    month1: wib.getUTCMonth() + 1,
  };
}

function buildLast6Months(nowMs: number): Array<{ monthKey: string; label: string }> {
  const { year, month1 } = getWibYearMonth(nowMs);
  const buckets: Array<{ monthKey: string; label: string }> = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const dt = new Date(Date.UTC(year, month1 - 1 - offset, 1));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const monthKey = `${y}-${String(m).padStart(2, "0")}`;
    buckets.push({
      monthKey,
      label: `${SHORT_MONTHS_ID[m - 1]} ${y}`,
    });
  }
  return buckets;
}

/**
 * Menghitung ringkasan keuangan publik (tanpa data audit sensitif seperti email/UID)
 * dan mengemasnya sebagai patch multi-path ke /publicSites/{mosqueId}/financePublic.
 */
export function buildPublicFinancePaths(
  mosqueId: string,
  ledgerItems: LedgerTransaction[],
  summary: FinanceSummary,
  showOnWeb = true,
  nowMs = Date.now(),
): Record<string, unknown> {
  if (!showOnWeb) {
    const disabledPayload: PublicSiteFinance = {
      enabled: false,
      periodLabel: summary.periodLabel,
      generalCashBalance: 0,
      monthlyIncome: 0,
      monthlyExpense: 0,
      weeklyOpeningBalance: 0,
      weeklyIncome: 0,
      weeklyExpense: 0,
      monthlyCashflow: [],
      recentTransactions: [],
      updatedAt: nowMs,
    };
    return {
      [`publicSites/${mosqueId}/financePublic`]: disabledPayload,
      [`publicSites/${mosqueId}/updatedAt`]: nowMs,
    };
  }

  const activeItems = ledgerItems.filter((tx) => !tx.deletedAt);
  const months = buildLast6Months(nowMs);
  const bucketMap = new Map<string, PublicMonthlyCashflowPoint>();

  for (const m of months) {
    bucketMap.set(m.monthKey, {
      monthKey: m.monthKey,
      label: m.label,
      income: 0,
      expense: 0,
      kotakAmal: 0,
      infakDonasi: 0,
      operationalNote: "Rekap buku kas portal DKM",
    });
  }

  for (const tx of activeItems) {
    const monthKey = tx.date.slice(0, 7);
    const bucket = bucketMap.get(monthKey);
    if (!bucket) continue;
    if (tx.type === "IN") {
      bucket.income += tx.amount;
      const catLower = (tx.category ?? "").toLowerCase();
      const titleLower = (tx.title ?? "").toLowerCase();
      if (catLower.includes("jumat") || catLower.includes("kotak") || titleLower.includes("kotak")) {
        bucket.kotakAmal += tx.amount;
      } else {
        bucket.infakDonasi += tx.amount;
      }
    } else {
      bucket.expense += tx.amount;
    }
  }

  const monthlyCashflow = months.map((m) => bucketMap.get(m.monthKey)!);
  const currentMonthBucket = monthlyCashflow[monthlyCashflow.length - 1];

  const recentTransactions: PublicLedgerItem[] = activeItems
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
    .slice(0, 15)
    .map((tx) => ({
      id: tx.id,
      date: tx.date,
      type: tx.type === "IN" ? "Pemasukan" : "Pengeluaran",
      category: tx.category || (tx.type === "IN" ? "Pemasukan" : "Pengeluaran"),
      description: tx.title,
      amount: tx.amount,
    }));

  const payload: PublicSiteFinance = {
    enabled: true,
    periodLabel: summary.periodLabel,
    generalCashBalance: summary.closingBalance,
    monthlyIncome: currentMonthBucket?.income ?? 0,
    monthlyExpense: currentMonthBucket?.expense ?? 0,
    weeklyOpeningBalance: summary.openingBalance,
    weeklyIncome: summary.totalIncome,
    weeklyExpense: summary.totalExpense,
    monthlyCashflow,
    recentTransactions,
    updatedAt: nowMs,
  };

  return {
    [`publicSites/${mosqueId}/financePublic`]: payload,
    [`publicSites/${mosqueId}/updatedAt`]: nowMs,
  };
}
