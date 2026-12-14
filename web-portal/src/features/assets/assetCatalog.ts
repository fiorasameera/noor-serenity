import type {
  Action3PType,
  AssetConditionCode,
  AssetGroupCode,
  AssetRecord,
  AssetStatusCategory,
  ProcurementSource,
} from "../../types/assets";

export type AssetGroupIconKey =
  | "cpu"
  | "sparkles"
  | "book"
  | "armchair"
  | "tent"
  | "utensils"
  | "warehouse"
  | "wrench"
  | "scissors";

export interface AssetGroupMeta {
  code: AssetGroupCode;
  name: string;
  shortName: string;
  iconKey: AssetGroupIconKey;
}

export const ASSET_GROUPS: readonly AssetGroupMeta[] = [
  {
    code: "10",
    name: "Barang Elektronik dan Penunjang",
    shortName: "Elektronik & Penunjang",
    iconKey: "cpu",
  },
  {
    code: "20",
    name: "Perlengkapan Ibadah",
    shortName: "Perlengkapan Ibadah",
    iconKey: "sparkles",
  },
  {
    code: "30",
    name: "Kitab Suci dan Bahan Bacaan",
    shortName: "Kitab Suci & Bacaan",
    iconKey: "book",
  },
  {
    code: "40",
    name: "Fasilitas dan Mebel",
    shortName: "Fasilitas & Mebel",
    iconKey: "armchair",
  },
  {
    code: "50",
    name: "Barang Bergerak/ Penunjang Kegiatan",
    shortName: "Penunjang Kegiatan",
    iconKey: "tent",
  },
  {
    code: "60",
    name: "Akomodasi Konsumsi/ Dapur",
    shortName: "Konsumsi & Dapur",
    iconKey: "utensils",
  },
  {
    code: "70",
    name: "Penunjang Inventory",
    shortName: "Penunjang Inventory",
    iconKey: "warehouse",
  },
  {
    code: "80",
    name: "Alat Teknik/ Perkakas",
    shortName: "Alat Teknik & Perkakas",
    iconKey: "wrench",
  },
  {
    code: "90",
    name: "Perlengkapan Penunjang Kurban",
    shortName: "Penunjang Kurban",
    iconKey: "scissors",
  },
] as const;

export const ASSET_SUBGROUPS: Record<AssetGroupCode, readonly string[]> = {
  "10": [
    "AIR CONDITIONER (AC)",
    "SOUND SYSTEM",
    "TV LED",
    "POMPA AIR",
    "DISPENSER",
    "LAMPU SOROT",
    "KIPAS ANGIN",
    "KABEL TERMINAL",
    "MIC",
    "STAND MIC",
    "POMPA DORONG",
    "LAINNYA",
  ],
  "20": [
    "SAJADAH KHUSUS IMAM",
    "SAJADAH MAKMUM/ ROLL",
    "SAJADAH INDIVIDU",
    "MIMBAR",
    "KURSI KHATIB",
    "SARUNG",
    "MUKENA",
    "PECI/ KOPIAH",
    "TONGKAT KHATIB",
    "MEJA QURAN (REHAL)",
    "MEJA CERAMAH",
    "LAINNYA",
  ],
  "30": [
    "AL-QURAN",
    "BUKU YASIN",
    "BUKU/ KITAB",
    "ALMATSURAT",
    "LAINNYA",
  ],
  "40": [
    "LEMARI",
    "RAK",
    "MEJA",
    "KURSI",
    "SELANG",
    "TOREN AIR",
    "LAINNYA",
  ],
  "50": [
    "TENDA",
    "SPEAKER PORTABLE",
    "TERPAL",
    "MEJA LIPAT",
    "KURSI ACARA",
    "PALET",
    "KARPET",
    "LAINNYA",
  ],
  "60": [
    "DISPENSER ES/ AIR",
    "PIRING",
    "GELAS",
    "MANGKUK",
    "TERMOS",
    "PEMANAS AIR",
    "NAMPAN",
    "LAINNYA",
  ],
  "70": [
    "RAK GUDANG",
    "LEMARI GUDANG",
    "LAINNYA",
  ],
  "80": [
    "PALU",
    "OBENG",
    "TANG",
    "TANGGA",
    "KUNCI-KUNCI",
    "PACUL",
    "LINGGIS",
    "SKOP",
    "GARPU GALI",
    "SENDOK TEMBOK",
    "LAINNYA",
  ],
  "90": [
    "GOLOK",
    "PISAU",
    "TALENAN",
    "BAK/ JOLANG",
    "TAMBANG",
    "LAINNYA",
  ],
};

export interface ProcurementSourceMeta {
  code: ProcurementSource;
  label: string;
}

export const PROCUREMENT_SOURCES: readonly ProcurementSourceMeta[] = [
  { code: "KAS", label: "Pembelian dengan Kas" },
  { code: "WAKAF", label: "Wakaf" },
  { code: "HIBAH", label: "Hibah" },
  { code: "LAINNYA", label: "Lainnya" },
] as const;

export interface AssetConditionMeta {
  code: AssetConditionCode;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  minPct: number;
  maxPct: number;
  defaultPct: number;
  badgeTone: "success" | "neutral" | "primary" | "danger";
  recommended3P: Action3PType;
  actionHint: string;
}

export const ASSET_CONDITIONS: readonly AssetConditionMeta[] = [
  {
    code: "BAIK",
    label: "Baik",
    shortLabel: "Baik",
    rangeLabel: "80–100%",
    minPct: 80,
    maxPct: 100,
    defaultPct: 90,
    badgeTone: "success",
    recommended3P: "PERAWATAN",
    actionHint: "Perawatan berkala terjadwal",
  },
  {
    code: "PERLU_PERAWATAN",
    label: "Perlu Perawatan / Maintenance",
    shortLabel: "Perlu Perawatan",
    rangeLabel: "60–79%",
    minPct: 60,
    maxPct: 79,
    defaultPct: 70,
    badgeTone: "neutral",
    recommended3P: "PERAWATAN",
    actionHint: "Jadwalkan pemeliharaan / pembersihan",
  },
  {
    code: "PERLU_PERBAIKAN",
    label: "Perlu Perbaikan",
    shortLabel: "Perlu Perbaikan",
    rangeLabel: "30–59%",
    minPct: 30,
    maxPct: 59,
    defaultPct: 45,
    badgeTone: "neutral",
    recommended3P: "PERBAIKAN",
    actionHint: "Perlu servis atau penggantian suku cadang",
  },
  {
    code: "RUSAK",
    label: "Rusak",
    shortLabel: "Rusak",
    rangeLabel: "1–29%",
    minPct: 1,
    maxPct: 29,
    defaultPct: 15,
    badgeTone: "danger",
    recommended3P: "PERBAIKAN",
    actionHint: "Evaluasi perbaikan besar atau penghapusan",
  },
  {
    code: "MUSNAH_HILANG",
    label: "Musnah / Hilang",
    shortLabel: "Musnah / Hilang",
    rangeLabel: "0%",
    minPct: 0,
    maxPct: 0,
    defaultPct: 0,
    badgeTone: "danger",
    recommended3P: "PENGHAPUSAN",
    actionHint: "Ajukan penghapusan inventaris (berita acara)",
  },
] as const;

export const ASSET_STATUS_CATEGORIES: ReadonlyArray<{
  code: AssetStatusCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    code: "INVENTORY",
    label: "Inventory Aset",
    shortLabel: "INVENTORY",
    description: "Aset dengan usia manfaat jangka panjang dan nilai aset besar.",
  },
  {
    code: "HABIS_PAKAI",
    label: "Aset Habis Pakai",
    shortLabel: "HABIS PAKAI",
    description: "Aset dengan usia manfaat jangka pendek dan/atau habis terpakai.",
  },
] as const;

export const USEFUL_LIFE_BRACKETS: ReadonlyArray<{
  no: number;
  rangeLabel: string;
  maxPriceInclusive: number | null;
  years: number;
}> = [
  { no: 1, rangeLabel: "Rp 0 – Rp 500.000", maxPriceInclusive: 500_000, years: 1 },
  { no: 2, rangeLabel: "Rp 500.001 – Rp 1.000.000", maxPriceInclusive: 1_000_000, years: 2 },
  { no: 3, rangeLabel: "Rp 1.000.001 – Rp 3.000.000", maxPriceInclusive: 3_000_000, years: 3 },
  { no: 4, rangeLabel: "Rp 3.000.001 – Rp 4.000.000", maxPriceInclusive: 4_000_000, years: 5 },
  { no: 5, rangeLabel: "Rp 4.000.001 – Rp 8.000.000", maxPriceInclusive: 8_000_000, years: 7 },
  { no: 6, rangeLabel: "Rp 8.000.001 – Rp 30.000.000", maxPriceInclusive: 30_000_000, years: 10 },
  { no: 7, rangeLabel: "Rp 30.000.001 – Rp 100.000.000", maxPriceInclusive: 100_000_000, years: 15 },
  { no: 8, rangeLabel: "> Rp 100.000.000", maxPriceInclusive: null, years: 20 },
] as const;

export const DEFAULT_LOCATIONS: readonly string[] = [
  "Ruang Utama Masjid",
  "Serambi / Teras",
  "Tempat Wudhu",
  "Sekretariat DKM",
  "Perpustakaan",
  "Gudang Masjid",
  "Dapur / Pantry",
  "Pelataran / Parkir",
  "Ruang TPA Al Uswah",
  "Menara / Atap",
] as const;

export function getAssetGroupByCode(code: AssetGroupCode): AssetGroupMeta {
  return ASSET_GROUPS.find((g) => g.code === code) ?? ASSET_GROUPS[0];
}

export function getConditionMeta(code: AssetConditionCode): AssetConditionMeta {
  return ASSET_CONDITIONS.find((c) => c.code === code) ?? ASSET_CONDITIONS[0];
}

export function resolveConditionFromPercent(percent: number): AssetConditionCode {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  if (clamped >= 80) return "BAIK";
  if (clamped >= 60) return "PERLU_PERAWATAN";
  if (clamped >= 30) return "PERLU_PERBAIKAN";
  if (clamped >= 1) return "RUSAK";
  return "MUSNAH_HILANG";
}

export function getProcurementSourceLabel(
  source: ProcurementSource,
  customLabel?: string,
): string {
  if (source === "LAINNYA" && customLabel?.trim()) {
    return `Lainnya: ${customLabel.trim()}`;
  }
  return PROCUREMENT_SOURCES.find((s) => s.code === source)?.label ?? source;
}

export function getSubGroupDisplay(
  item: Pick<AssetRecord, "subGroup" | "subGroupCustom">,
): string {
  if (item.subGroup === "LAINNYA" && item.subGroupCustom?.trim()) {
    return item.subGroupCustom.trim().toUpperCase();
  }
  return item.subGroup;
}

export function getStatusCategoryLabel(status: AssetStatusCategory): string {
  return (
    ASSET_STATUS_CATEGORIES.find((s) => s.code === status)?.label ?? status
  );
}
