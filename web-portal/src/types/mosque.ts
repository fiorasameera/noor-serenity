export type MemberRole = "superadmin" | "manager" | "treasurer" | "content_admin" | "custom";

export type PermissionKey = "signage" | "kas" | "web_public" | "aset" | "administrasi";

export type MemberPermissions = Record<PermissionKey, boolean>;

export type PrayerKey = "subuh" | "terbit" | "dhuha" | "zuhur" | "asar" | "magrib" | "isya";
export type FardhuPrayerKey = "subuh" | "zuhur" | "asar" | "magrib" | "isya";
export type CycleMode = "FRIDAY_TO_THURSDAY" | "MONDAY_TO_SUNDAY" | "CUSTOM_RANGE";
export type PrayerSourceMode = "AUTO" | "INTERNAL" | "API";
export type FridayDisplayRule = "EVERYDAY" | "THU_FRI";

export interface CustomDateRange {
  startDate: string;
  endDate: string;
}

export interface PrayerOffsets {
  subuh: number;
  terbit: number;
  dhuha: number;
  zuhur: number;
  asar: number;
  magrib: number;
  isya: number;
}

export interface PhaseDurationsSec {
  preAdhanSubuh: number;
  preAdhanDefault: number;
  adhan: number;
  iqamah: Record<FardhuPrayerKey, number>;
  prayer: number;
  khutbahQuiet: number;
}

export interface AudioSettings {
  tarhim: Record<FardhuPrayerKey, boolean>;
  beep: Record<FardhuPrayerKey, boolean>;
}

export interface StandbyConfig {
  enabled: boolean;
  startTime: string;
  endTime: string;
  wakeEarlyMinutes: number;
}

export interface FinanceDisplayConfig {
  showOnTv: boolean;
  showOnWeb?: boolean;
  cycleMode: CycleMode;
  customStartDate?: string;
  customEndDate?: string;
  chairmanName?: string;
  treasurerName?: string;
}

export type AiQuoteKind = "QURAN" | "HADITH_SHAHIH";
export type AiQuotePrayerSlot = "SUBUH" | "ZUHUR" | "ASAR" | "MAGRIB" | "ISYA";

export interface AiQuotesConfig {
  enabled: boolean;
  maxActiveAiQuotes: number;
  allowedKinds: AiQuoteKind[];
  lastGeneratedAt?: number;
  lastModel?: string;
  validFrom?: string;
  validUntil?: string;
}

export interface AiQuoteEntry {
  corpusId: string;
  kind: AiQuoteKind;
  text: string;
  source: string;
}

export type AiQuoteDaySchedule = Partial<Record<AiQuotePrayerSlot, AiQuoteEntry[]>>;

export interface MosqueConfig {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  logoUrl: string;
  logoStoragePath: string;
  logoSha256: string;
  hijriOffsetDays: number;
  prayerOffsets: PrayerOffsets;
  phaseDurationsSec: PhaseDurationsSec;
  audioSettings: AudioSettings;
  standby: StandbyConfig;
  financeDisplay: FinanceDisplayConfig;
  aiQuotes?: AiQuotesConfig;
  slideIntervalSec: number;
  prayerSource: PrayerSourceMode;
  myquranCityId: string;
  myquranCityName?: string;
  sectionUpdatedAt?: Record<string, number>;
}

export interface UpcomingFridayOfficer {
  date: string;
  imamKhatib: string;
  muadzin: string;
  theme?: string;
}

export interface FridayOfficers {
  date: string;
  imamKhatib: string;
  muadzin: string;
  theme?: string;
  displayRule: FridayDisplayRule;
  upcoming?: Record<string, UpcomingFridayOfficer>;
}

export interface QuoteItem {
  id: string;
  text: string;
  source: string;
  order: number;
  active: boolean;
}

export interface RunningTextItem {
  id: string;
  text: string;
  order: number;
  active: boolean;
}

export interface MediaItem {
  id: string;
  type: "IMAGE" | "VIDEO";
  url: string;
  storagePath: string;
  sha256: string;
  sizeBytes: number;
  durationSec: number;
  order: number;
  title?: string;
  expiresAt?: string;
}

export interface RecentTransactionPreview {
  date: string;
  type: "IN" | "OUT";
  title: string;
  amount: number;
}

export interface FinanceSummary {
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  cycleMode: CycleMode;
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  closingBalance: number;
  recentTransactions?: RecentTransactionPreview[];
  computedAt: number;
  ledgerRev: number;
}

export interface MosqueMeta {
  syncVersion: number;
  lastUpdated?: number;
}

export interface MosqueData {
  meta: MosqueMeta;
  config: MosqueConfig;
  fridayOfficers?: FridayOfficers;
  quotes?: Record<string, Omit<QuoteItem, "id">>;
  aiQuoteSchedule?: Record<string, AiQuoteDaySchedule>;
  runningTexts?: Record<string, Omit<RunningTextItem, "id">>;
  mediaItems?: Record<string, Omit<MediaItem, "id">>;
  financeSummary?: FinanceSummary;
}

export interface LedgerTransaction {
  id: string;
  type: "IN" | "OUT";
  date: string;
  category: string;
  title: string;
  amount: number;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
  deletedAt?: number;
  deletedBy?: string;
}

export interface FinanceClosingRecord {
  id: string;
  cutoffDate: string; // YYYY-MM-DD (inklusif)
  closingBalance: number;
  transactionCount: number;
  closedAt: number;
  closedBy: string;
  note?: string;
}

export interface MemberRecord {
  uid: string;
  role: MemberRole;
  permissions?: MemberPermissions;
  email: string;
  displayName: string;
  active: boolean;
  addedBy?: string;
  addedAt?: number;
}

export interface InviteRecord {
  emailKey: string;
  email: string;
  role: MemberRole;
  permissions?: MemberPermissions;
  mosqueName: string;
  invitedBy: string;
  invitedAt: number;
}

export interface MosqueDevice {
  uid: string;
  label: string;
  pairedAt: number;
  pairedBy: string;
}

export interface DeviceHealth {
  uid: string;
  appVersion?: string;
  pssMb?: number;
  freeStorageMb?: number;
  lastSyncAt?: number;
  ts?: number;
}
