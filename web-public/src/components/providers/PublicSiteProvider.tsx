"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  DKM_STRUCTURE,
  FINANCE_SUMMARY,
  FRIDAY_IMAM_SCHEDULE,
  LEDGER_ENTRIES,
  LOCATION_CONTACT,
  MONTHLY_CASHFLOW,
  OFFICIAL_BANK_ACCOUNTS,
  QRIS_METADATA,
  SIMANSET_ASSET_GROUPS,
  type BankAccountInfo,
  type CashflowPeriod,
  type DkmDivision,
  type DkmMember,
  type FridayScheduleItem,
  type LedgerEntry,
  type MosqueAssetItem,
  type PrayerTimeItem,
  type SimansetGroupSummary,
} from "@/data";
import {
  buildGoogleMapsUrl,
  buildOsmEmbedUrl,
  computeMeeusPrayerSchedule,
  DEFAULT_COORDINATES,
  fetchLivePrayerSchedule,
  formatCoordinatesDms,
  formatHijriDateId,
  getWibIsoDate,
} from "@/lib/prayerSchedule";
import { fetchPublicSiteSnapshot, type RemotePublicSiteSnapshot } from "@/lib/publicSiteApi";
import type { CashFlowTrendPoint } from "@/components/ui/CashFlowChart";

export interface QrisCardInfo {
  merchantName: string;
  nmid: string;
  city: string;
  imageUrl?: string;
}

export interface PublicSiteContextValue {
  profile: {
    name: string;
    address: string;
    logoUrl: string;
    latitude: number;
    longitude: number;
    dmsLabel: string;
    cityLabel: string;
  };
  contact: {
    mosqueName: string;
    addressLine1: string;
    addressLine2: string;
    secretariatHours: string;
    phoneDisplay: string;
    whatsappNumber: string;
    email: string;
    instagramHandle: string;
    instagramUrl: string;
    mapLandmarkNote: string;
    googleMapsUrl: string;
    mapEmbedUrl: string;
  };
  prayerSchedule: PrayerTimeItem[];
  hijriDate: string;
  prayerSourceLabel: string;
  fridayList: FridayScheduleItem[];
  financeSummary: {
    periodLabel: string;
    generalCashBalance: number;
    monthlyIncome: number;
    monthlyExpense: number;
    totalAssetValue: number;
    isLive: boolean;
  };
  cashflowPoints: CashFlowTrendPoint[];
  monthlyCashflow: CashflowPeriod[];
  ledgerEntries: LedgerEntry[];
  bankAccounts: BankAccountInfo[];
  qrisPrimary: QrisCardInfo;
  qrisBaznas: QrisCardInfo;
  treasurerInfo: {
    name: string;
    whatsapp: string;
  };
  accountsIsLive: boolean;
  dkmStructure: {
    period: string;
    protectors: DkmMember[];
    advisors: DkmMember[];
    coreExecutives: DkmMember[];
    divisions: DkmDivision[];
    isLive: boolean;
  };
  assets: MosqueAssetItem[];
  assetGroupSummaries: SimansetGroupSummary[];
  totalAssetUnits: number;
  assetsIsLive: boolean;
}

const PublicSiteContext = createContext<PublicSiteContextValue | null>(null);

function formatShortDateId(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function formatLongDateId(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function parseMonthYearFromKey(monthKey: string): { month: number; year: number } {
  const [y, m] = monthKey.split("-").map(Number);
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
  };
}

export function PublicSiteProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<RemotePublicSiteSnapshot | null>(null);
  const [prayerSchedule, setPrayerSchedule] = useState<PrayerTimeItem[]>(() =>
    computeMeeusPrayerSchedule({
      isoDate: getWibIsoDate(),
      latitude: DEFAULT_COORDINATES.latitude,
      longitude: DEFAULT_COORDINATES.longitude,
      elevationM: DEFAULT_COORDINATES.elevationM,
    }),
  );
  const [prayerSourceLabel, setPrayerSourceLabel] = useState("Hisab Lokal Kemenag");

  useEffect(() => {
    let active = true;
    (async () => {
      const remote = await fetchPublicSiteSnapshot();
      if (!active) return;
      if (remote) {
        setSnapshot(remote);
      }

      const p = remote?.profile;
      const livePrayer = await fetchLivePrayerSchedule({
        isoDate: getWibIsoDate(),
        latitude: p?.latitude ?? DEFAULT_COORDINATES.latitude,
        longitude: p?.longitude ?? DEFAULT_COORDINATES.longitude,
        elevationM: p?.elevationM ?? DEFAULT_COORDINATES.elevationM,
        myquranCityId: p?.myquranCityId ?? DEFAULT_COORDINATES.myquranCityId,
        prayerSource: p?.prayerSource ?? "AUTO",
        offsets: p?.prayerOffsets,
        iqamahSec: p?.iqamahDurationsSec,
      });

      if (!active) return;
      setPrayerSchedule(livePrayer.schedule);
      setPrayerSourceLabel(livePrayer.sourceLabel);
    })();

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<PublicSiteContextValue>(() => {
    const p = snapshot?.profile;
    const lat = p?.latitude ?? DEFAULT_COORDINATES.latitude;
    const lng = p?.longitude ?? DEFAULT_COORDINATES.longitude;
    const mosqueName = p?.name?.trim() || "Masjid Jami Royal Campaka";
    const logoUrl = p?.logoUrl?.trim() || "/images/logo-dkm.webp";
    const cityLabel = p?.myquranCityName?.trim() || "Purwakarta";

    const c = snapshot?.cms?.contact;
    const contact = {
      mosqueName,
      addressLine1: c?.addressLine1?.trim() || p?.address?.trim() || LOCATION_CONTACT.addressLine1,
      addressLine2: c?.addressLine2?.trim() || LOCATION_CONTACT.addressLine2,
      secretariatHours: c?.secretariatHours?.trim() || LOCATION_CONTACT.secretariatHours,
      phoneDisplay: c?.phoneDisplay?.trim() || LOCATION_CONTACT.phoneDisplay,
      whatsappNumber: c?.whatsappNumber?.trim() || LOCATION_CONTACT.whatsappNumber,
      email: c?.email?.trim() || LOCATION_CONTACT.email,
      instagramHandle: c?.instagramHandle?.trim() || LOCATION_CONTACT.instagramHandle,
      instagramUrl: c?.instagramUrl?.trim() || LOCATION_CONTACT.instagramUrl,
      mapLandmarkNote:
        c?.mapLandmarkNote?.trim() || "±5 menit dari Gerbang Tol Sadang • Akses Jl. Raya Campaka",
      googleMapsUrl: c?.googleMapsUrl?.trim() || buildGoogleMapsUrl(lat, lng),
      mapEmbedUrl: buildOsmEmbedUrl(lat, lng),
    };

    const hijriDate = formatHijriDateId(getWibIsoDate(), p?.hijriOffsetDays ?? 0);

    // Assets (SIMANSET+ v2 — tanpa fallback ke data dummy)
    const remoteCmsAssets = snapshot?.cmsAssets;
    const isV2Assets = Boolean(remoteCmsAssets && remoteCmsAssets.schemaVersion === 2);
    const assets: MosqueAssetItem[] =
      isV2Assets && Array.isArray(remoteCmsAssets?.items) ? remoteCmsAssets.items : [];
    const assetsIsLive = isV2Assets;

    const remoteGroupMap = new Map(
      (isV2Assets && Array.isArray(remoteCmsAssets?.groupSummaries)
        ? remoteCmsAssets.groupSummaries
        : []
      ).map((g) => [g.groupCode, g]),
    );
    const assetGroupSummaries: SimansetGroupSummary[] = SIMANSET_ASSET_GROUPS.map((g) => {
      const found = remoteGroupMap.get(g.code);
      if (found) return found;
      return {
        groupCode: g.code,
        groupName: g.name,
        shortName: g.shortName,
        totalPositions: 0,
        totalUnits: 0,
        totalAcquisitionValue: 0,
        totalBookValue: 0,
      };
    });

    const totalAssetUnits = isV2Assets
      ? Number(remoteCmsAssets?.totalUnits) ||
        assets.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
      : 0;
    const totalAssetValue = isV2Assets
      ? typeof remoteCmsAssets?.totalBookValue === "number"
        ? remoteCmsAssets.totalBookValue
        : assets.reduce((sum, item) => sum + (Number(item.totalBookValue) || 0), 0)
      : 0;

    // Finance
    const fin = snapshot?.financePublic;
    const financeIsLive = Boolean(fin && fin.enabled !== false);
    const financeSummary = {
      periodLabel: financeIsLive && fin?.periodLabel ? fin.periodLabel : FINANCE_SUMMARY.periodLabel,
      generalCashBalance:
        financeIsLive && typeof fin?.generalCashBalance === "number"
          ? fin.generalCashBalance
          : FINANCE_SUMMARY.generalCashBalance,
      monthlyIncome:
        financeIsLive && typeof fin?.monthlyIncome === "number"
          ? fin.monthlyIncome
          : FINANCE_SUMMARY.monthlyIncome,
      monthlyExpense:
        financeIsLive && typeof fin?.monthlyExpense === "number"
          ? fin.monthlyExpense
          : FINANCE_SUMMARY.monthlyExpense,
      totalAssetValue,
      isLive: financeIsLive,
    };

    const monthlyCashflow: CashflowPeriod[] =
      financeIsLive && Array.isArray(fin?.monthlyCashflow) && fin.monthlyCashflow.length > 0
        ? fin.monthlyCashflow
        : MONTHLY_CASHFLOW;

    const cashflowPoints: CashFlowTrendPoint[] =
      financeIsLive && Array.isArray(fin?.monthlyCashflow) && fin.monthlyCashflow.length > 0
        ? fin.monthlyCashflow.map((item) => {
            const { month, year } = parseMonthYearFromKey(item.monthKey);
            return {
              month,
              year,
              label: item.label,
              income: item.income,
              expense: item.expense,
            };
          })
        : MONTHLY_CASHFLOW.map((item, idx) => ({
            month: 6 + idx,
            year: 2026,
            label: item.label,
            income: item.income,
            expense: item.expense,
          }));

    const ledgerEntries: LedgerEntry[] =
      financeIsLive && Array.isArray(fin?.recentTransactions)
        ? fin.recentTransactions.map((tx) => ({
            ...tx,
            date: formatShortDateId(tx.date),
          }))
        : LEDGER_ENTRIES;

    // Accounts & QRIS
    const accQris = snapshot?.cmsFinance?.accountsAndQris;
    const accountsIsLive = Boolean(accQris);
    const bankAccounts: BankAccountInfo[] = accQris
      ? [
          accQris.primaryBank ?? OFFICIAL_BANK_ACCOUNTS[0],
          accQris.baznasBank ?? OFFICIAL_BANK_ACCOUNTS[1],
        ]
      : OFFICIAL_BANK_ACCOUNTS;

    const qrisPrimary: QrisCardInfo = {
      merchantName: accQris?.primaryQris?.merchantName || QRIS_METADATA.merchantName,
      nmid: accQris?.primaryQris?.nmid || QRIS_METADATA.nmid,
      city: accQris?.primaryQris?.city || QRIS_METADATA.city,
      imageUrl: accQris?.primaryQris?.imageUrl || undefined,
    };

    const qrisBaznas: QrisCardInfo = {
      merchantName: accQris?.baznasQris?.merchantName || "UPZ BAZNAS ROYAL CAMPAKA",
      nmid: accQris?.baznasQris?.nmid || "Belum diatur",
      city: accQris?.baznasQris?.city || QRIS_METADATA.city,
      imageUrl: accQris?.baznasQris?.imageUrl || undefined,
    };

    const treasurerInfo = {
      name: accQris?.treasurerName || QRIS_METADATA.treasurerName,
      whatsapp: accQris?.treasurerWhatsapp || QRIS_METADATA.treasurerWhatsapp,
    };

    // Friday Officers
    const fri = snapshot?.fridayOfficers;
    const fridayList: FridayScheduleItem[] = fri?.date
      ? [
          {
            week: "Jumat Terdekat",
            date: formatLongDateId(fri.date),
            khatib: fri.imamKhatib || "Belum ditetapkan",
            theme: fri.theme || "Khutbah Sholat Jumat Masjid Jami Royal Campaka",
            imam: fri.imamKhatib || "Imam Rawatib",
            muadzin: fri.muadzin || "Muadzin Masjid",
          },
          ...Object.values(fri.upcoming ?? {})
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((up, idx) => ({
              week: `Jumat Berikutnya #${idx + 1}`,
              date: formatLongDateId(up.date),
              khatib: up.imamKhatib || "Belum ditetapkan",
              theme: up.theme || "Jadwal Khutbah Jumat",
              imam: up.imamKhatib || "Imam Rawatib",
              muadzin: up.muadzin || "Muadzin Masjid",
            })),
        ]
      : FRIDAY_IMAM_SCHEDULE.fridayList;

    // DKM Org
    const remoteDkm = snapshot?.cms?.dkmOrg;
    const dkmIsLive = Boolean(remoteDkm && Array.isArray(remoteDkm.members) && remoteDkm.members.length > 0);
    const dkmStructure = dkmIsLive
      ? (() => {
          const sorted = [...remoteDkm!.members!].sort((a, b) => a.order - b.order);
          const inti = sorted
            .filter((m) => m.category === "inti")
            .map((m, idx) => ({
              index: String(idx + 1).padStart(2, "0"),
              role: m.role,
              name: m.name,
              focus: m.focus,
              image: m.imageUrl || undefined,
            }));
          const seksi = sorted
            .filter((m) => m.category === "seksi")
            .map((m) => ({
              id: m.id,
              name: m.role,
              coordinator: m.name,
              members: m.members ?? [],
              mandate: m.focus,
              image: m.imageUrl || undefined,
            }));
          const pendukung = sorted.filter((m) => m.category === "pendukung");
          const protectors = pendukung
            .filter((m) => m.role.toLowerCase().includes("pelindung"))
            .map((m) => ({ role: m.role, name: m.name, focus: m.focus, image: m.imageUrl || undefined }));
          const advisors = pendukung
            .filter((m) => !m.role.toLowerCase().includes("pelindung"))
            .map((m) => ({ role: m.role, name: m.name, focus: m.focus, image: m.imageUrl || undefined }));

          return {
            period: remoteDkm?.period || DKM_STRUCTURE.period,
            protectors,
            advisors,
            coreExecutives: inti,
            divisions: seksi,
            isLive: true,
          };
        })()
      : {
          ...DKM_STRUCTURE,
          isLive: false,
        };

    return {
      profile: {
        name: mosqueName,
        address: p?.address?.trim() || LOCATION_CONTACT.addressLine1,
        logoUrl,
        latitude: lat,
        longitude: lng,
        dmsLabel: formatCoordinatesDms(lat, lng),
        cityLabel,
      },
      contact,
      prayerSchedule,
      hijriDate,
      prayerSourceLabel,
      fridayList,
      financeSummary,
      cashflowPoints,
      monthlyCashflow,
      ledgerEntries,
      bankAccounts,
      qrisPrimary,
      qrisBaznas,
      treasurerInfo,
      accountsIsLive,
      dkmStructure,
      assets,
      assetGroupSummaries,
      totalAssetUnits,
      assetsIsLive,
    };
  }, [snapshot, prayerSchedule, prayerSourceLabel]);

  return <PublicSiteContext.Provider value={value}>{children}</PublicSiteContext.Provider>;
}

export function usePublicSite(): PublicSiteContextValue {
  const ctx = useContext(PublicSiteContext);
  if (!ctx) {
    throw new Error("usePublicSite must be used inside PublicSiteProvider");
  }
  return ctx;
}
