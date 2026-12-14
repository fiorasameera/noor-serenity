import type {
  AssetConditionCode,
  AssetGroupCode,
  AssetStatusCategory,
} from "./assets";
import type {
  FardhuPrayerKey,
  PrayerOffsets,
  PrayerSourceMode,
  UpcomingFridayOfficer,
} from "./mosque";

export interface PublicSiteProfile {
  name: string;
  address: string;
  logoUrl: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  myquranCityId: string;
  myquranCityName?: string;
  prayerSource: PrayerSourceMode;
  prayerOffsets: PrayerOffsets;
  hijriOffsetDays: number;
  iqamahDurationsSec: Record<FardhuPrayerKey, number>;
  updatedAt: number;
}

export interface PublicSiteFriday {
  date: string;
  imamKhatib: string;
  muadzin: string;
  theme?: string;
  upcoming?: Record<string, UpcomingFridayOfficer>;
  updatedAt: number;
}

export interface PublicMonthlyCashflowPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  kotakAmal: number;
  infakDonasi: number;
  operationalNote: string;
}

export interface PublicLedgerItem {
  id: string;
  date: string;
  type: "Pemasukan" | "Pengeluaran";
  category: string;
  description: string;
  amount: number;
}

export interface PublicSiteFinance {
  enabled: boolean;
  periodLabel: string;
  generalCashBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  weeklyOpeningBalance: number;
  weeklyIncome: number;
  weeklyExpense: number;
  monthlyCashflow: PublicMonthlyCashflowPoint[];
  recentTransactions: PublicLedgerItem[];
  updatedAt: number;
}

export interface PublicContactInfo {
  whatsappNumber: string;
  phoneDisplay: string;
  email: string;
  instagramHandle: string;
  instagramUrl: string;
  addressLine1: string;
  addressLine2: string;
  secretariatHours: string;
  mapLandmarkNote?: string;
  googleMapsUrl?: string;
  updatedAt: number;
}

export type DkmMemberCategory = "inti" | "seksi" | "pendukung";

export interface PublicDkmMemberItem {
  id: string;
  category: DkmMemberCategory;
  role: string;
  name: string;
  focus: string;
  imageUrl?: string;
  imageStoragePath?: string;
  members?: string[];
  order: number;
}

export interface PublicDkmOrg {
  period: string;
  members: PublicDkmMemberItem[];
  updatedAt: number;
}

export interface PublicBankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  purpose: string;
}

export interface PublicQrisConfig {
  merchantName: string;
  nmid: string;
  city: string;
  imageUrl?: string;
  imageStoragePath?: string;
}

export interface PublicAccountsAndQris {
  primaryBank: PublicBankAccount;
  primaryQris: PublicQrisConfig;
  baznasBank: PublicBankAccount;
  baznasQris: PublicQrisConfig;
  treasurerName: string;
  treasurerWhatsapp: string;
  updatedAt: number;
}

export interface PublicAssetGroupSummary {
  groupCode: AssetGroupCode;
  groupName: string;
  shortName: string;
  totalPositions: number;
  totalUnits: number;
  totalAcquisitionValue: number;
  totalBookValue: number;
}

export interface PublicAssetItem {
  id: string;
  assetNumber: string;
  groupCode: AssetGroupCode;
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
  condition: AssetConditionCode;
  conditionLabel: string;
  conditionPercent: number;
  statusCategory: AssetStatusCategory;
  statusLabel: string;
  location: string;
  notes?: string;
}

export interface PublicAssetsData {
  schemaVersion: 2;
  totalPositions: number;
  totalUnits: number;
  totalAcquisitionValue: number;
  totalBookValue: number;
  groupSummaries: PublicAssetGroupSummary[];
  items: PublicAssetItem[];
  updatedAt: number;
}

export interface PublicSiteSnapshot {
  profile?: PublicSiteProfile;
  fridayOfficers?: PublicSiteFriday;
  financePublic?: PublicSiteFinance;
  cms?: {
    contact?: PublicContactInfo;
    dkmOrg?: PublicDkmOrg;
  };
  cmsFinance?: {
    accountsAndQris?: PublicAccountsAndQris;
  };
  cmsAssets?: PublicAssetsData;
  updatedAt?: number;
}
