import type {
  AssetConditionCode,
  AssetDashboardSummary,
  AssetGroupCode,
  AssetGroupSummary,
  AssetRecord,
} from "../../types/assets";
import type { PublicAssetItem, PublicAssetsData } from "../../types/publicSite";
import {
  ASSET_GROUPS,
  getAssetGroupByCode,
  getConditionMeta,
  getProcurementSourceLabel,
  getStatusCategoryLabel,
  getSubGroupDisplay,
} from "./assetCatalog";
import { calculateAssetDepreciation, getWibCurrentYear } from "./assetDepreciation";

export function isAssetActive(item: AssetRecord): boolean {
  return !item.disposedAt;
}

export function computeAssetDashboardSummary(
  items: AssetRecord[],
  currentYearWib = getWibCurrentYear(),
): AssetDashboardSummary {
  const groupMap = new Map<AssetGroupCode, AssetGroupSummary>();
  for (const g of ASSET_GROUPS) {
    groupMap.set(g.code, {
      groupCode: g.code,
      groupName: g.name,
      shortName: g.shortName,
      totalPositions: 0,
      totalUnits: 0,
      totalAcquisitionValue: 0,
      totalBookValue: 0,
    });
  }

  const conditionCounts: Record<AssetConditionCode, number> = {
    BAIK: 0,
    PERLU_PERAWATAN: 0,
    PERLU_PERBAIKAN: 0,
    RUSAK: 0,
    MUSNAH_HILANG: 0,
  };

  let totalPositions = 0;
  let disposedPositions = 0;
  let totalUnits = 0;
  let totalAcquisitionValue = 0;
  let totalBookValue = 0;
  let stickerVerifiedCount = 0;
  let stickerPendingCount = 0;
  const priorityActionItems: AssetRecord[] = [];

  for (const item of items) {
    if (item.disposedAt) {
      disposedPositions += 1;
      continue;
    }

    totalPositions += 1;
    const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
    totalUnits += qty;

    const dep = calculateAssetDepreciation(item, currentYearWib);
    totalAcquisitionValue += dep.totalAcquisitionValue;
    totalBookValue += dep.totalBookValue;

    const bucket = groupMap.get(item.groupCode);
    if (bucket) {
      bucket.totalPositions += 1;
      bucket.totalUnits += qty;
      bucket.totalAcquisitionValue += dep.totalAcquisitionValue;
      bucket.totalBookValue += dep.totalBookValue;
    }

    conditionCounts[item.condition] = (conditionCounts[item.condition] ?? 0) + 1;

    if (item.stickerVerified) {
      stickerVerifiedCount += 1;
    } else {
      stickerPendingCount += 1;
    }

    if (item.condition !== "BAIK") {
      priorityActionItems.push(item);
    }
  }

  const severityOrder: Record<AssetConditionCode, number> = {
    MUSNAH_HILANG: 0,
    RUSAK: 1,
    PERLU_PERBAIKAN: 2,
    PERLU_PERAWATAN: 3,
    BAIK: 4,
  };
  priorityActionItems.sort(
    (a, b) =>
      severityOrder[a.condition] - severityOrder[b.condition] ||
      a.conditionPercent - b.conditionPercent ||
      a.assetNumber.localeCompare(b.assetNumber),
  );

  return {
    totalPositions,
    disposedPositions,
    totalUnits,
    totalAcquisitionValue,
    totalBookValue,
    stickerVerifiedCount,
    stickerPendingCount,
    needsAction3PCount: priorityActionItems.length,
    groupSummaries: ASSET_GROUPS.map((g) => groupMap.get(g.code)!),
    conditionCounts,
    priorityActionItems,
  };
}

/**
 * Membangun payload bersih untuk /publicSites/{mosqueId}/cmsAssets (skema v2 SIMANSET+).
 * Tidak menyertakan email pengurus, UID, riwayat 3P internal, maupun aset yang sudah dihapusbukukan.
 */
export function buildPublicAssetsPayload(
  items: AssetRecord[],
  nowMs = Date.now(),
): PublicAssetsData {
  const currentYearWib = getWibCurrentYear(nowMs);
  const summary = computeAssetDashboardSummary(items, currentYearWib);

  const publicItems: PublicAssetItem[] = items
    .filter((item) => !item.disposedAt)
    .slice()
    .sort((a, b) => a.groupCode.localeCompare(b.groupCode) || a.assetNumber.localeCompare(b.assetNumber))
    .map((item) => {
      const group = getAssetGroupByCode(item.groupCode);
      const conditionMeta = getConditionMeta(item.condition);
      const dep = calculateAssetDepreciation(item, currentYearWib);
      const notes = item.notes?.trim();

      return {
        id: item.id,
        assetNumber: item.assetNumber,
        groupCode: item.groupCode,
        groupName: group.name,
        subGroup: getSubGroupDisplay(item),
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        acquisitionYear: item.acquisitionYear,
        acquisitionPricePerUnit: item.acquisitionPricePerUnit,
        annualDepreciationPerUnit: dep.annualDepreciationPerUnit,
        bookValuePerUnit: dep.bookValuePerUnit,
        totalBookValue: dep.totalBookValue,
        procurementSourceLabel: getProcurementSourceLabel(
          item.procurementSource,
          item.procurementSourceCustom,
        ),
        condition: item.condition,
        conditionLabel: conditionMeta.shortLabel,
        conditionPercent: item.conditionPercent,
        statusCategory: item.statusCategory,
        statusLabel: getStatusCategoryLabel(item.statusCategory),
        location: item.location,
        ...(notes ? { notes } : {}),
      };
    });

  return {
    schemaVersion: 2,
    totalPositions: summary.totalPositions,
    totalUnits: summary.totalUnits,
    totalAcquisitionValue: summary.totalAcquisitionValue,
    totalBookValue: summary.totalBookValue,
    groupSummaries: summary.groupSummaries,
    items: publicItems,
    updatedAt: nowMs,
  };
}

export function buildPublicAssetsPaths(
  mosqueId: string,
  items: AssetRecord[],
  nowMs = Date.now(),
): Record<string, unknown> {
  return {
    [`publicSites/${mosqueId}/cmsAssets`]: buildPublicAssetsPayload(items, nowMs),
    [`publicSites/${mosqueId}/updatedAt`]: nowMs,
  };
}
