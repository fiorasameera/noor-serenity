export type AssetGroupCode = "10" | "20" | "30" | "40" | "50" | "60" | "70" | "80" | "90";

export type ProcurementSource = "KAS" | "WAKAF" | "HIBAH" | "LAINNYA";

export type AssetConditionCode =
  | "BAIK"
  | "PERLU_PERAWATAN"
  | "PERLU_PERBAIKAN"
  | "RUSAK"
  | "MUSNAH_HILANG";

export type AssetStatusCategory = "INVENTORY" | "HABIS_PAKAI";

export type Action3PType = "PERAWATAN" | "PERBAIKAN" | "PENGHAPUSAN";

export interface AssetRecord {
  id: string;
  sequenceNumber: number;
  assetNumber: string; // 8 digit: [SSS][GG][YY][M]
  groupCode: AssetGroupCode;
  subGroup: string;
  subGroupCustom?: string;
  name: string;
  quantity: number;
  unit: string;
  acquisitionYear: number;
  acquisitionPricePerUnit: number;
  usefulLifeYearsOverride?: number;
  procurementSource: ProcurementSource;
  procurementSourceCustom?: string;
  condition: AssetConditionCode;
  conditionPercent: number;
  statusCategory: AssetStatusCategory;
  location: string;
  notes?: string;
  stickerVerified: boolean;
  stickerVerifiedAt?: number;
  stickerVerifiedBy?: string;
  lastInspectedAt?: number;
  lastInspectedBy?: string;
  disposedAt?: number;
  disposedBy?: string;
  disposalReason?: string;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
}

export interface AssetAction3PRecord {
  id: string;
  assetId: string;
  assetNumber: string;
  assetName: string;
  actionType: Action3PType;
  date: string; // YYYY-MM-DD (WIB)
  description: string;
  cost?: number;
  conditionBefore: AssetConditionCode;
  conditionAfter: AssetConditionCode;
  recordedAt: number;
  recordedBy: string;
}

export interface AssetInventoryMeta {
  nextSequence?: number;
  lastAuditAt?: number;
  lastAuditBy?: string;
  updatedAt?: number;
}

export interface AssetInventorySnapshot {
  meta?: AssetInventoryMeta;
  items?: Record<string, Omit<AssetRecord, "id"> & { id?: string }>;
  actions3p?: Record<string, Omit<AssetAction3PRecord, "id"> & { id?: string }>;
}

export interface AssetDepreciationResult {
  usefulLifeYears: number;
  isUsefulLifeOverridden: boolean;
  residualValuePerUnit: number;
  annualDepreciationPerUnit: number;
  elapsedYears: number;
  accumulatedDepreciationPerUnit: number;
  bookValuePerUnit: number;
  totalAcquisitionValue: number;
  totalBookValue: number;
}

export interface AssetGroupSummary {
  groupCode: AssetGroupCode;
  groupName: string;
  shortName: string;
  totalPositions: number;
  totalUnits: number;
  totalAcquisitionValue: number;
  totalBookValue: number;
}

export interface AssetDashboardSummary {
  totalPositions: number;
  disposedPositions: number;
  totalUnits: number;
  totalAcquisitionValue: number;
  totalBookValue: number;
  stickerVerifiedCount: number;
  stickerPendingCount: number;
  needsAction3PCount: number;
  groupSummaries: AssetGroupSummary[];
  conditionCounts: Record<AssetConditionCode, number>;
  priorityActionItems: AssetRecord[];
}
