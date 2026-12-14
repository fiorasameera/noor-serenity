export interface RemotePublicSiteProfile {
  name?: string;
  address?: string;
  logoUrl?: string;
  latitude?: number;
  longitude?: number;
  elevationM?: number;
  myquranCityId?: string;
  myquranCityName?: string;
  prayerSource?: "AUTO" | "INTERNAL" | "API";
  prayerOffsets?: {
    subuh: number;
    terbit: number;
    dhuha: number;
    zuhur: number;
    asar: number;
    magrib: number;
    isya: number;
  };
  hijriOffsetDays?: number;
  iqamahDurationsSec?: {
    subuh: number;
    zuhur: number;
    asar: number;
    magrib: number;
    isya: number;
  };
  updatedAt?: number;
}

export interface RemotePublicSiteFriday {
  date?: string;
  imamKhatib?: string;
  muadzin?: string;
  theme?: string;
  upcoming?: Record<
    string,
    {
      date: string;
      imamKhatib: string;
      muadzin: string;
      theme?: string;
    }
  >;
  updatedAt?: number;
}

export interface RemotePublicSiteFinance {
  enabled?: boolean;
  periodLabel?: string;
  generalCashBalance?: number;
  monthlyIncome?: number;
  monthlyExpense?: number;
  weeklyOpeningBalance?: number;
  weeklyIncome?: number;
  weeklyExpense?: number;
  monthlyCashflow?: Array<{
    monthKey: string;
    label: string;
    income: number;
    expense: number;
    kotakAmal: number;
    infakDonasi: number;
    operationalNote: string;
  }>;
  recentTransactions?: Array<{
    id: string;
    date: string;
    type: "Pemasukan" | "Pengeluaran";
    category: string;
    description: string;
    amount: number;
  }>;
  updatedAt?: number;
}

export interface RemotePublicContactInfo {
  whatsappNumber?: string;
  phoneDisplay?: string;
  email?: string;
  instagramHandle?: string;
  instagramUrl?: string;
  addressLine1?: string;
  addressLine2?: string;
  secretariatHours?: string;
  mapLandmarkNote?: string;
  googleMapsUrl?: string;
  updatedAt?: number;
}

export interface RemoteDkmMemberItem {
  id: string;
  category: "inti" | "seksi" | "pendukung";
  role: string;
  name: string;
  focus: string;
  imageUrl?: string;
  members?: string[];
  order: number;
}

export interface RemoteAccountsAndQris {
  primaryBank?: {
    id: string;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    purpose: string;
  };
  primaryQris?: {
    merchantName: string;
    nmid: string;
    city: string;
    imageUrl?: string;
  };
  baznasBank?: {
    id: string;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    purpose: string;
  };
  baznasQris?: {
    merchantName: string;
    nmid: string;
    city: string;
    imageUrl?: string;
  };
  treasurerName?: string;
  treasurerWhatsapp?: string;
  updatedAt?: number;
}

export type RemoteAssetGroupCode = "10" | "20" | "30" | "40" | "50" | "60" | "70" | "80" | "90";
export type RemoteAssetConditionCode =
  | "BAIK"
  | "PERLU_PERAWATAN"
  | "PERLU_PERBAIKAN"
  | "RUSAK"
  | "MUSNAH_HILANG";
export type RemoteAssetStatusCategory = "INVENTORY" | "HABIS_PAKAI";

export interface RemoteAssetGroupSummary {
  groupCode: RemoteAssetGroupCode;
  groupName: string;
  shortName: string;
  totalPositions: number;
  totalUnits: number;
  totalAcquisitionValue: number;
  totalBookValue: number;
}

export interface RemoteAssetItem {
  id: string;
  assetNumber: string;
  groupCode: RemoteAssetGroupCode;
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
  condition: RemoteAssetConditionCode;
  conditionLabel: string;
  conditionPercent: number;
  statusCategory: RemoteAssetStatusCategory;
  statusLabel: string;
  location: string;
  notes?: string;
}

export interface RemotePublicSiteSnapshot {
  profile?: RemotePublicSiteProfile;
  fridayOfficers?: RemotePublicSiteFriday;
  financePublic?: RemotePublicSiteFinance;
  cms?: {
    contact?: RemotePublicContactInfo;
    dkmOrg?: {
      period?: string;
      members?: RemoteDkmMemberItem[];
      updatedAt?: number;
    };
  };
  cmsFinance?: {
    accountsAndQris?: RemoteAccountsAndQris;
  };
  cmsAssets?: {
    schemaVersion?: number;
    totalPositions?: number;
    totalUnits?: number;
    totalAcquisitionValue?: number;
    totalBookValue?: number;
    groupSummaries?: RemoteAssetGroupSummary[];
    items?: RemoteAssetItem[];
    updatedAt?: number;
  };
  updatedAt?: number;
}

const DEFAULT_RTDB_URL =
  "https://signage-project-masjid2-default-rtdb.asia-southeast1.firebasedatabase.app";
const DEFAULT_MOSQUE_ID = "Masjid-royal-campaka";

export async function fetchPublicSiteSnapshot(): Promise<RemotePublicSiteSnapshot | null> {
  const baseUrl = (process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || DEFAULT_RTDB_URL).replace(/\/+$/, "");
  const mosqueId = process.env.NEXT_PUBLIC_MOSQUE_ID || DEFAULT_MOSQUE_ID;

  try {
    const res = await fetch(`${baseUrl}/publicSites/${encodeURIComponent(mosqueId)}.json`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RemotePublicSiteSnapshot | null;
    if (!data || typeof data !== "object") return null;
    return data;
  } catch {
    return null;
  }
}
