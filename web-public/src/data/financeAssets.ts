export interface CashflowPeriod {
  label: string;
  income: number;
  expense: number;
  kotakAmal: number;
  infakDonasi: number;
  operationalNote: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: "Pemasukan" | "Pengeluaran";
  category: string;
  description: string;
  amount: number;
}

export interface SpecialProgramReport {
  id: string;
  name: string;
  status: "Berjalan" | "Selesai" | "Penggalangan";
  targetAmount: number;
  collectedAmount: number;
  spentAmount: number;
  summary: string;
  breakdown: { item: string; amount: number }[];
}

export interface BankAccountInfo {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  purpose: string;
}

export type SimansetGroupCode = "10" | "20" | "30" | "40" | "50" | "60" | "70" | "80" | "90";
export type SimansetConditionCode =
  | "BAIK"
  | "PERLU_PERAWATAN"
  | "PERLU_PERBAIKAN"
  | "RUSAK"
  | "MUSNAH_HILANG";

export interface SimansetGroupSummary {
  groupCode: SimansetGroupCode;
  groupName: string;
  shortName: string;
  totalPositions: number;
  totalUnits: number;
  totalAcquisitionValue: number;
  totalBookValue: number;
}

export interface MosqueAssetItem {
  id: string;
  assetNumber: string;
  groupCode: SimansetGroupCode;
  groupName: string;
  subGroup: string;
  name: string;
  quantity: number;
  unit: string;
  acquisitionYear: number;
  acquisitionPricePerUnit: number;
  annualDepreciationPerUnit: number;
  bookValuePerUnit: number;
  totalBookValue: number;
  procurementSourceLabel: string;
  condition: SimansetConditionCode;
  conditionLabel: string;
  conditionPercent: number;
  statusCategory: "INVENTORY" | "HABIS_PAKAI";
  statusLabel: string;
  location: string;
  notes?: string;
}

export const SIMANSET_ASSET_GROUPS: ReadonlyArray<{
  code: SimansetGroupCode;
  name: string;
  shortName: string;
}> = [
  { code: "10", name: "Barang Elektronik dan Penunjang", shortName: "Elektronik & Penunjang" },
  { code: "20", name: "Perlengkapan Ibadah", shortName: "Perlengkapan Ibadah" },
  { code: "30", name: "Kitab Suci dan Bahan Bacaan", shortName: "Kitab Suci & Bacaan" },
  { code: "40", name: "Fasilitas dan Mebel", shortName: "Fasilitas & Mebel" },
  { code: "50", name: "Barang Bergerak/ Penunjang Kegiatan", shortName: "Penunjang Kegiatan" },
  { code: "60", name: "Akomodasi Konsumsi/ Dapur", shortName: "Konsumsi & Dapur" },
  { code: "70", name: "Penunjang Inventory", shortName: "Penunjang Inventory" },
  { code: "80", name: "Alat Teknik/ Perkakas", shortName: "Alat Teknik & Perkakas" },
  { code: "90", name: "Perlengkapan Penunjang Kurban", shortName: "Penunjang Kurban" },
];

export const FINANCE_SUMMARY = {
  periodLabel: "November 2026 (Update 25 Nov 2026)",
  generalCashBalance: 148_750_000,
  monthlyIncome: 46_850_000,
  monthlyExpense: 29_420_000,
  totalAssetValue: 0,
};

export const WEEKLY_CASHFLOW: CashflowPeriod[] = [
  {
    label: "Pekan 1 Nov",
    income: 11_400_000,
    expense: 6_850_000,
    kotakAmal: 6_200_000,
    infakDonasi: 5_200_000,
    operationalNote: "Listrik, air bersih, honor marbot & kebersihan",
  },
  {
    label: "Pekan 2 Nov",
    income: 10_950_000,
    expense: 7_200_000,
    kotakAmal: 5_900_000,
    infakDonasi: 5_050_000,
    operationalNote: "Konsumsi kajian subuh, perawatan AC & taman",
  },
  {
    label: "Pekan 3 Nov",
    income: 12_600_000,
    expense: 8_120_000,
    kotakAmal: 6_450_000,
    infakDonasi: 6_150_000,
    operationalNote: "Bisyarah khatib/ustadz, operasional TPA Al Uswah",
  },
  {
    label: "Pekan 4 Nov",
    income: 11_900_000,
    expense: 7_250_000,
    kotakAmal: 6_100_000,
    infakDonasi: 5_800_000,
    operationalNote: "Perawatan sound system, ATK & logistik harian",
  },
];

export const MONTHLY_CASHFLOW: CashflowPeriod[] = [
  { label: "Jun 2026", income: 41_200_000, expense: 31_500_000, kotakAmal: 22_000_000, infakDonasi: 19_200_000, operationalNote: "Operasional & Idul Adha" },
  { label: "Jul 2026", income: 38_700_000, expense: 27_900_000, kotakAmal: 21_100_000, infakDonasi: 17_600_000, operationalNote: "Muharram & santunan anak" },
  { label: "Agu 2026", income: 42_500_000, expense: 28_400_000, kotakAmal: 23_400_000, infakDonasi: 19_100_000, operationalNote: "Pemeliharaan gedung & kajian" },
  { label: "Sep 2026", income: 44_100_000, expense: 30_200_000, kotakAmal: 24_000_000, infakDonasi: 20_100_000, operationalNote: "Maulid & bedah perpustakaan" },
  { label: "Okt 2026", income: 45_300_000, expense: 28_950_000, kotakAmal: 24_600_000, infakDonasi: 20_700_000, operationalNote: "Operasional rutin & pemeliharaan" },
  { label: "Nov 2026", income: 46_850_000, expense: 29_420_000, kotakAmal: 24_650_000, infakDonasi: 22_200_000, operationalNote: "Berjalan hingga 25 Nov" },
];

export const LEDGER_ENTRIES: LedgerEntry[] = [
  { id: "trx-1", date: "22 Nov 2026", type: "Pemasukan", category: "Kotak Amal Jumat", description: "Perolehan kotak amal sholat Jumat (Ikhwan & Akhwat)", amount: 6_100_000 },
  { id: "trx-2", date: "22 Nov 2026", type: "Pemasukan", category: "Infak QRIS", description: "Rekap QRIS masjid periode 15–22 November 2026", amount: 3_850_000 },
  { id: "trx-3", date: "23 Nov 2026", type: "Pengeluaran", category: "Operasional Ibadah", description: "Bisyarah khatib, imam rawatib & kajian subuh Ahad", amount: 2_650_000 },
  { id: "trx-4", date: "24 Nov 2026", type: "Pengeluaran", category: "Sarana & Utilitas", description: "Tagihan listrik masjid, pompa wudhu & servis 4 unit AC", amount: 3_420_000 },
  { id: "trx-5", date: "25 Nov 2026", type: "Pemasukan", category: "Donasi Transfer", description: "Infak jamaah Blok C & D untuk operasional TPA Al Uswah", amount: 1_950_000 },
  { id: "trx-6", date: "25 Nov 2026", type: "Pengeluaran", category: "Pendidikan TPA", description: "Pengadaan buku Tilawati & perlengkapan belajar santri", amount: 1_180_000 },
];

export const SPECIAL_PROGRAMS_REPORT: SpecialProgramReport[] = [
  {
    id: "prog-kanopi",
    name: "Renovasi Kanopi Pelataran & Penambahan Keran Wudhu",
    status: "Berjalan",
    targetAmount: 85_000_000,
    collectedAmount: 71_400_000,
    spentAmount: 54_200_000,
    summary:
      "Pemasangan kanopi baja ringan bernuansa kayu untuk melindungi jamaah dari hujan di jalur menuju tempat wudhu.",
    breakdown: [
      { item: "Material Rangka & Atap Peredam Panas", amount: 34_500_000 },
      { item: "Pekerjaan Batu Andesit & 8 Keran Baru", amount: 12_200_000 },
      { item: "Jasa Tukang & Instalasi Lampu Taman", amount: 7_500_000 },
    ],
  },
  {
    id: "prog-santunan",
    name: "Santunan 60 Anak Yatim & Paket Sembako Dhuafa",
    status: "Penggalangan",
    targetAmount: 45_000_000,
    collectedAmount: 36_900_000,
    spentAmount: 18_000_000,
    summary:
      "Program rutin triwulanan UPZ BAZNAS Masjid Jami Royal Campaka untuk anak yatim dan keluarga prasejahtera di Kec. Campaka.",
    breakdown: [
      { item: "Uang Saku & Perlengkapan Sekolah (Tahap 1)", amount: 12_000_000 },
      { item: "Paket Sembako 60 Kepala Keluarga", amount: 6_000_000 },
    ],
  },
  {
    id: "prog-audio",
    name: "Upgrade Audio Akustik & Kamera Live Streaming Kajian",
    status: "Selesai",
    targetAmount: 32_000_000,
    collectedAmount: 32_000_000,
    spentAmount: 31_450_000,
    summary:
      "Pengadaan mixer digital dan kamera PTZ untuk mendukung dokumentasi kajian dan arsip dakwah masjid.",
    breakdown: [
      { item: "Mixer Audio Digital & Mikrofon Imam Wireless", amount: 17_800_000 },
      { item: "Kamera Streaming Full-HD & Capture Card", amount: 13_650_000 },
    ],
  },
];

export const OFFICIAL_BANK_ACCOUNTS: BankAccountInfo[] = [
  {
    id: "bsi-operasional",
    bankName: "Bank Syariah Indonesia (BSI)",
    accountNumber: "7188 2026 01",
    accountHolder: "DKM Masjid Jami Royal Campaka",
    purpose: "Infak Operasional, Kotak Amal & Program Dakwah",
  },
  {
    id: "bsi-ziswaf",
    bankName: "Bank Syariah Indonesia (BSI) — UPZ",
    accountNumber: "7188 2026 99",
    accountHolder: "UPZ Masjid Jami Royal Campaka",
    purpose: "Zakat Maal, Zakat Fitrah, Wakaf & Santunan Yatim",
  },
];

export const QRIS_METADATA = {
  merchantName: "MASJID JAMI ROYAL CAMPAKA",
  nmid: "ID1020268841181",
  city: "KAB. PURWAKARTA",
  treasurerWhatsapp: "6281234567890",
  treasurerName: "H. Hendra Wijaya Kusuma (Bendahara DKM)",
};

export const MOSQUE_ASSETS_REPORT: MosqueAssetItem[] = [];
