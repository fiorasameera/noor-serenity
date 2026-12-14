import { push, ref, runTransaction, update } from "firebase/database";
import { db } from "../../lib/firebase";
import type {
  Action3PType,
  AssetAction3PRecord,
  AssetConditionCode,
  AssetGroupCode,
  AssetRecord,
  AssetStatusCategory,
  ProcurementSource,
} from "../../types/assets";
import { formatAssetNumber } from "./assetNumbering";
import { buildPublicAssetsPaths } from "./assetSummary";

export interface AssetFormInput {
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
}

export interface Action3PInput {
  actionType: Action3PType;
  date: string;
  description: string;
  cost?: number;
  conditionAfter: AssetConditionCode;
  conditionPercentAfter: number;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean as T;
}

function normalizeAssetFields(input: AssetFormInput): Omit<
  AssetRecord,
  | "id"
  | "sequenceNumber"
  | "assetNumber"
  | "stickerVerified"
  | "stickerVerifiedAt"
  | "stickerVerifiedBy"
  | "lastInspectedAt"
  | "lastInspectedBy"
  | "disposedAt"
  | "disposedBy"
  | "disposalReason"
  | "createdAt"
  | "createdBy"
  | "updatedAt"
  | "updatedBy"
> {
  const subGroupCustom =
    input.subGroup === "LAINNYA" && input.subGroupCustom?.trim()
      ? input.subGroupCustom.trim()
      : undefined;
  const procurementSourceCustom =
    input.procurementSource === "LAINNYA" && input.procurementSourceCustom?.trim()
      ? input.procurementSourceCustom.trim()
      : undefined;
  const notes = input.notes?.trim() ? input.notes.trim() : undefined;
  const usefulLifeYearsOverride =
    typeof input.usefulLifeYearsOverride === "number" &&
    Number.isInteger(input.usefulLifeYearsOverride) &&
    input.usefulLifeYearsOverride >= 1
      ? input.usefulLifeYearsOverride
      : undefined;

  return stripUndefined({
    groupCode: input.groupCode,
    subGroup: input.subGroup.trim(),
    subGroupCustom,
    name: input.name.trim(),
    quantity: Math.max(0, Math.round(input.quantity)),
    unit: input.unit.trim() || "Unit",
    acquisitionYear: Math.round(input.acquisitionYear),
    acquisitionPricePerUnit: Math.max(0, Math.round(input.acquisitionPricePerUnit)),
    usefulLifeYearsOverride,
    procurementSource: input.procurementSource,
    procurementSourceCustom,
    condition: input.condition,
    conditionPercent: Math.max(0, Math.min(100, Math.round(input.conditionPercent))),
    statusCategory: input.statusCategory,
    location: input.location.trim(),
    notes,
  });
}

export async function createAssetAtomic(
  mosqueId: string,
  userEmail: string,
  input: AssetFormInput,
  allItems: AssetRecord[],
): Promise<AssetRecord> {
  const itemId = push(ref(db, `assetsInventory/${mosqueId}/items`)).key;
  if (!itemId) {
    throw new Error("Gagal membuat ID aset baru.");
  }

  const maxExistingSeq = allItems.reduce(
    (max, item) => Math.max(max, Number(item.sequenceNumber) || 0),
    0,
  );
  const seqRef = ref(db, `assetsInventory/${mosqueId}/meta/nextSequence`);
  let assignedSequence = maxExistingSeq + 1;

  const txResult = await runTransaction(seqRef, (currentVal) => {
    const currentNum = typeof currentVal === "number" && Number.isInteger(currentVal) ? currentVal : 1;
    const base = Math.max(currentNum, maxExistingSeq + 1);
    assignedSequence = base;
    return base + 1;
  });

  if (!txResult.committed) {
    throw new Error("Gagal mengamankan nomor urut aset otomatis.");
  }

  const nowMs = Date.now();
  const fields = normalizeAssetFields(input);
  const assetNumber = formatAssetNumber(
    assignedSequence,
    fields.groupCode,
    fields.acquisitionYear,
  );

  const newAsset: AssetRecord = stripUndefined({
    ...fields,
    id: itemId,
    sequenceNumber: assignedSequence,
    assetNumber,
    stickerVerified: false,
    createdAt: nowMs,
    createdBy: userEmail,
    updatedAt: nowMs,
    updatedBy: userEmail,
  });

  const nextItems = [...allItems.filter((item) => item.id !== itemId), newAsset];
  await update(ref(db), {
    [`assetsInventory/${mosqueId}/items/${itemId}`]: newAsset,
    [`assetsInventory/${mosqueId}/meta/updatedAt`]: nowMs,
    ...buildPublicAssetsPaths(mosqueId, nextItems, nowMs),
  });

  return newAsset;
}

export async function updateAssetAtomic(
  mosqueId: string,
  userEmail: string,
  existing: AssetRecord,
  input: AssetFormInput,
  allItems: AssetRecord[],
): Promise<AssetRecord> {
  const nowMs = Date.now();
  const fields = normalizeAssetFields(input);

  const updatedAsset: AssetRecord = stripUndefined({
    id: existing.id,
    sequenceNumber: existing.sequenceNumber,
    assetNumber: existing.assetNumber, // Immutable agar tetap cocok dengan stiker fisik
    ...fields,
    stickerVerified: existing.stickerVerified,
    stickerVerifiedAt: existing.stickerVerifiedAt,
    stickerVerifiedBy: existing.stickerVerifiedBy,
    lastInspectedAt: existing.lastInspectedAt,
    lastInspectedBy: existing.lastInspectedBy,
    disposedAt: existing.disposedAt,
    disposedBy: existing.disposedBy,
    disposalReason: existing.disposalReason,
    createdAt: existing.createdAt,
    createdBy: existing.createdBy,
    updatedAt: nowMs,
    updatedBy: userEmail,
  });

  const nextItems = allItems.map((item) => (item.id === existing.id ? updatedAsset : item));
  await update(ref(db), {
    [`assetsInventory/${mosqueId}/items/${existing.id}`]: updatedAsset,
    [`assetsInventory/${mosqueId}/meta/updatedAt`]: nowMs,
    ...buildPublicAssetsPaths(mosqueId, nextItems, nowMs),
  });

  return updatedAsset;
}

export async function batchVerifyStickersAtomic(
  mosqueId: string,
  userEmail: string,
  assetIds: string[],
  verified: boolean,
  allItems: AssetRecord[],
): Promise<void> {
  if (assetIds.length === 0) return;
  const targetSet = new Set(assetIds);
  const nowMs = Date.now();
  const updates: Record<string, unknown> = {
    [`assetsInventory/${mosqueId}/meta/updatedAt`]: nowMs,
  };

  const nextItems = allItems.map((item) => {
    if (!targetSet.has(item.id)) return item;
    const updated: AssetRecord = stripUndefined({
      ...item,
      stickerVerified: verified,
      stickerVerifiedAt: verified ? nowMs : undefined,
      stickerVerifiedBy: verified ? userEmail : undefined,
      updatedAt: nowMs,
      updatedBy: userEmail,
    });
    updates[`assetsInventory/${mosqueId}/items/${item.id}`] = updated;
    return updated;
  });

  Object.assign(updates, buildPublicAssetsPaths(mosqueId, nextItems, nowMs));
  await update(ref(db), updates);
}

export async function recordPeriodicInspectionAtomic(
  mosqueId: string,
  userEmail: string,
  asset: AssetRecord,
  patch: {
    quantity: number;
    condition: AssetConditionCode;
    conditionPercent: number;
    notes?: string;
  },
  allItems: AssetRecord[],
): Promise<AssetRecord> {
  const nowMs = Date.now();
  const nextNotes = patch.notes?.trim() ? patch.notes.trim() : asset.notes;

  const updated: AssetRecord = stripUndefined({
    ...asset,
    quantity: Math.max(0, Math.round(patch.quantity)),
    condition: patch.condition,
    conditionPercent: Math.max(0, Math.min(100, Math.round(patch.conditionPercent))),
    notes: nextNotes,
    lastInspectedAt: nowMs,
    lastInspectedBy: userEmail,
    updatedAt: nowMs,
    updatedBy: userEmail,
  });

  const nextItems = allItems.map((item) => (item.id === asset.id ? updated : item));
  await update(ref(db), {
    [`assetsInventory/${mosqueId}/items/${asset.id}`]: updated,
    [`assetsInventory/${mosqueId}/meta/lastAuditAt`]: nowMs,
    [`assetsInventory/${mosqueId}/meta/lastAuditBy`]: userEmail,
    [`assetsInventory/${mosqueId}/meta/updatedAt`]: nowMs,
    ...buildPublicAssetsPaths(mosqueId, nextItems, nowMs),
  });

  return updated;
}

export async function recordAction3PAtomic(
  mosqueId: string,
  userEmail: string,
  asset: AssetRecord,
  input: Action3PInput,
  allItems: AssetRecord[],
): Promise<{ updatedAsset: AssetRecord; actionRecord: AssetAction3PRecord }> {
  const actionId = push(ref(db, `assetsInventory/${mosqueId}/actions3p`)).key;
  if (!actionId) {
    throw new Error("Gagal membuat ID riwayat tindakan 3P.");
  }

  const nowMs = Date.now();
  const isDisposal = input.actionType === "PENGHAPUSAN";
  const nextCondition: AssetConditionCode = isDisposal ? "MUSNAH_HILANG" : input.conditionAfter;
  const nextPercent = isDisposal
    ? 0
    : Math.max(0, Math.min(100, Math.round(input.conditionPercentAfter)));

  const actionRecord: AssetAction3PRecord = stripUndefined({
    id: actionId,
    assetId: asset.id,
    assetNumber: asset.assetNumber,
    assetName: asset.name,
    actionType: input.actionType,
    date: input.date,
    description: input.description.trim(),
    cost:
      typeof input.cost === "number" && Number.isFinite(input.cost) && input.cost > 0
        ? Math.round(input.cost)
        : undefined,
    conditionBefore: asset.condition,
    conditionAfter: nextCondition,
    recordedAt: nowMs,
    recordedBy: userEmail,
  });

  const updatedAsset: AssetRecord = stripUndefined({
    ...asset,
    condition: nextCondition,
    conditionPercent: nextPercent,
    quantity: isDisposal ? 0 : asset.quantity,
    disposedAt: isDisposal ? nowMs : asset.disposedAt,
    disposedBy: isDisposal ? userEmail : asset.disposedBy,
    disposalReason: isDisposal ? input.description.trim() : asset.disposalReason,
    lastInspectedAt: nowMs,
    lastInspectedBy: userEmail,
    updatedAt: nowMs,
    updatedBy: userEmail,
  });

  const nextItems = allItems.map((item) => (item.id === asset.id ? updatedAsset : item));
  await update(ref(db), {
    [`assetsInventory/${mosqueId}/actions3p/${actionId}`]: actionRecord,
    [`assetsInventory/${mosqueId}/items/${asset.id}`]: updatedAsset,
    [`assetsInventory/${mosqueId}/meta/updatedAt`]: nowMs,
    ...buildPublicAssetsPaths(mosqueId, nextItems, nowMs),
  });

  return { updatedAsset, actionRecord };
}

export async function restoreDisposedAssetAtomic(
  mosqueId: string,
  userEmail: string,
  asset: AssetRecord,
  restoredQuantity: number,
  restoredCondition: AssetConditionCode,
  restoredPercent: number,
  allItems: AssetRecord[],
): Promise<AssetRecord> {
  const nowMs = Date.now();
  const baseCopy: Record<string, unknown> = { ...asset };
  delete baseCopy.disposedAt;
  delete baseCopy.disposedBy;
  delete baseCopy.disposalReason;

  const restoredAsset: AssetRecord = stripUndefined({
    ...(baseCopy as unknown as AssetRecord),
    quantity: Math.max(1, Math.round(restoredQuantity)),
    condition: restoredCondition,
    conditionPercent: Math.max(1, Math.min(100, Math.round(restoredPercent))),
    updatedAt: nowMs,
    updatedBy: userEmail,
  });

  const nextItems = allItems.map((item) => (item.id === asset.id ? restoredAsset : item));
  await update(ref(db), {
    [`assetsInventory/${mosqueId}/items/${asset.id}`]: restoredAsset,
    [`assetsInventory/${mosqueId}/meta/updatedAt`]: nowMs,
    ...buildPublicAssetsPaths(mosqueId, nextItems, nowMs),
  });

  return restoredAsset;
}
