import { increment, push, ref, serverTimestamp, update } from "firebase/database";
import { db } from "../../lib/firebase";
import { buildPublicFinancePaths } from "../../lib/publicSiteSync";
import type {
  CustomDateRange,
  CycleMode,
  FinanceClosingRecord,
  FinanceSummary,
  LedgerTransaction,
} from "../../types/mosque";
import { computeBalanceUpToDate, computeWeeklySummary, isValidIsoDate } from "./financeCalculator";

export type NewTransactionInput = {
  type: "IN" | "OUT";
  date: string;
  category: string;
  title: string;
  amount: number;
};

async function commitLedgerAndSummary(
  mosqueId: string,
  ledgerUpdates: Record<string, unknown>,
  nextLedgerList: LedgerTransaction[],
  cycleMode: CycleMode,
  nextLedgerRev: number,
  nowMs: number,
  closings: FinanceClosingRecord[] = [],
  showOnWeb = true,
  customRange?: CustomDateRange,
): Promise<FinanceSummary> {
  const summary = computeWeeklySummary(nextLedgerList, cycleMode, nowMs, 0, nextLedgerRev, closings, customRange);
  const publicPaths = buildPublicFinancePaths(mosqueId, nextLedgerList, summary, showOnWeb, nowMs);

  const atomicUpdates: Record<string, unknown> = {
    ...ledgerUpdates,
    [`mosques/${mosqueId}/financeSummary`]: summary,
    [`mosques/${mosqueId}/meta/syncVersion`]: increment(1),
    [`mosques/${mosqueId}/meta/lastUpdated`]: serverTimestamp(),
    ...publicPaths,
  };

  await update(ref(db), atomicUpdates);
  return summary;
}

export async function saveTransactionAndSyncSummary(
  mosqueId: string,
  userEmail: string,
  txInput: NewTransactionInput,
  allLedgerItems: LedgerTransaction[],
  cycleMode: CycleMode,
  currentLedgerRev = 1,
  closings: FinanceClosingRecord[] = [],
  showOnWeb = true,
  customRange?: CustomDateRange,
): Promise<{ summary: FinanceSummary; transaction: LedgerTransaction }> {
  const txId = push(ref(db, `financeLedger/${mosqueId}`)).key;
  if (!txId) {
    throw new Error("Gagal membuat ID transaksi baru.");
  }
  const nowMs = Date.now();
  const newTx: LedgerTransaction = {
    ...txInput,
    id: txId,
    createdAt: nowMs,
    createdBy: userEmail,
    updatedAt: nowMs,
    updatedBy: userEmail,
  };

  const nextList = [...allLedgerItems.filter((item) => item.id !== txId), newTx];
  const summary = await commitLedgerAndSummary(
    mosqueId,
    { [`financeLedger/${mosqueId}/${txId}`]: newTx },
    nextList,
    cycleMode,
    currentLedgerRev + 1,
    nowMs,
    closings,
    showOnWeb,
    customRange,
  );
  return { summary, transaction: newTx };
}

export async function updateTransactionAndSyncSummary(
  mosqueId: string,
  userEmail: string,
  existingTx: LedgerTransaction,
  patch: NewTransactionInput,
  allLedgerItems: LedgerTransaction[],
  cycleMode: CycleMode,
  currentLedgerRev = 1,
  closings: FinanceClosingRecord[] = [],
  showOnWeb = true,
  customRange?: CustomDateRange,
): Promise<FinanceSummary> {
  const nowMs = Date.now();
  const updatedTx: LedgerTransaction = {
    ...existingTx,
    ...patch,
    updatedAt: nowMs,
    updatedBy: userEmail,
  };

  const nextList = allLedgerItems.map((item) => (item.id === existingTx.id ? updatedTx : item));
  return commitLedgerAndSummary(
    mosqueId,
    { [`financeLedger/${mosqueId}/${existingTx.id}`]: updatedTx },
    nextList,
    cycleMode,
    currentLedgerRev + 1,
    nowMs,
    closings,
    showOnWeb,
    customRange,
  );
}

export async function softDeleteTransactionAndSyncSummary(
  mosqueId: string,
  userEmail: string,
  targetTx: LedgerTransaction,
  allLedgerItems: LedgerTransaction[],
  cycleMode: CycleMode,
  currentLedgerRev = 1,
  closings: FinanceClosingRecord[] = [],
  showOnWeb = true,
  customRange?: CustomDateRange,
): Promise<FinanceSummary> {
  const nowMs = Date.now();
  const deletedTx: LedgerTransaction = {
    ...targetTx,
    deletedAt: nowMs,
    deletedBy: userEmail,
    updatedAt: nowMs,
    updatedBy: userEmail,
  };

  const nextList = allLedgerItems.map((item) => (item.id === targetTx.id ? deletedTx : item));
  return commitLedgerAndSummary(
    mosqueId,
    { [`financeLedger/${mosqueId}/${targetTx.id}`]: deletedTx },
    nextList,
    cycleMode,
    currentLedgerRev + 1,
    nowMs,
    closings,
    showOnWeb,
    customRange,
  );
}

export async function restoreTransactionAndSyncSummary(
  mosqueId: string,
  userEmail: string,
  targetTx: LedgerTransaction,
  allLedgerItems: LedgerTransaction[],
  cycleMode: CycleMode,
  currentLedgerRev = 1,
  closings: FinanceClosingRecord[] = [],
  showOnWeb = true,
  customRange?: CustomDateRange,
): Promise<FinanceSummary> {
  const nowMs = Date.now();
  const restoredTx: LedgerTransaction = {
    id: targetTx.id,
    type: targetTx.type,
    date: targetTx.date,
    category: targetTx.category,
    title: targetTx.title,
    amount: targetTx.amount,
    createdAt: targetTx.createdAt,
    createdBy: targetTx.createdBy,
    updatedAt: nowMs,
    updatedBy: userEmail,
  };

  const nextList = allLedgerItems.map((item) => (item.id === targetTx.id ? restoredTx : item));
  return commitLedgerAndSummary(
    mosqueId,
    { [`financeLedger/${mosqueId}/${targetTx.id}`]: restoredTx },
    nextList,
    cycleMode,
    currentLedgerRev + 1,
    nowMs,
    closings,
    showOnWeb,
    customRange,
  );
}

export async function createFinanceClosingAndSync(
  mosqueId: string,
  userEmail: string,
  cutoffDate: string,
  allLedgerItems: LedgerTransaction[],
  existingClosings: FinanceClosingRecord[],
  cycleMode: CycleMode,
  currentLedgerRev = 1,
  note?: string,
  showOnWeb = true,
  customRange?: CustomDateRange,
): Promise<{ closing: FinanceClosingRecord; summary: FinanceSummary }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoffDate)) {
    throw new Error("Format tanggal tutup buku harus YYYY-MM-DD.");
  }
  const latest = existingClosings.reduce<FinanceClosingRecord | null>(
    (acc, cur) => (!acc || cur.cutoffDate > acc.cutoffDate ? cur : acc),
    null,
  );
  if (latest && cutoffDate <= latest.cutoffDate) {
    throw new Error(`Tanggal tutup buku harus lebih baru dari tutup buku terakhir (${latest.cutoffDate}).`);
  }

  const nowMs = Date.now();
  const { closingBalance, transactionCount } = computeBalanceUpToDate(
    allLedgerItems,
    cutoffDate,
    existingClosings,
  );

  const closingRecord: FinanceClosingRecord = {
    id: cutoffDate,
    cutoffDate,
    closingBalance,
    transactionCount,
    closedAt: nowMs,
    closedBy: userEmail,
    ...(note?.trim() ? { note: note.trim() } : {}),
  };

  const nextClosings = [...existingClosings.filter((c) => c.id !== closingRecord.id), closingRecord];
  const summary = await commitLedgerAndSummary(
    mosqueId,
    { [`financeClosings/${mosqueId}/${closingRecord.id}`]: closingRecord },
    allLedgerItems,
    cycleMode,
    currentLedgerRev + 1,
    nowMs,
    nextClosings,
    showOnWeb,
    customRange,
  );

  return { closing: closingRecord, summary };
}

export async function updateFinanceDisplayAndRecalculate(
  mosqueId: string,
  showOnTv: boolean,
  cycleMode: CycleMode,
  allLedgerItems: LedgerTransaction[],
  currentLedgerRev = 1,
  existingExtra?: { chairmanName?: string; treasurerName?: string },
  closings: FinanceClosingRecord[] = [],
  showOnWeb = true,
  customRange?: CustomDateRange,
): Promise<FinanceSummary> {
  if (cycleMode === "CUSTOM_RANGE") {
    if (
      !customRange ||
      !isValidIsoDate(customRange.startDate) ||
      !isValidIsoDate(customRange.endDate) ||
      customRange.startDate > customRange.endDate
    ) {
      throw new Error("Pilih tanggal mulai dan tanggal akhir yang valid (Tanggal Mulai <= Tanggal Akhir).");
    }
  }

  const nowMs = Date.now();
  const summary = computeWeeklySummary(
    allLedgerItems,
    cycleMode,
    nowMs,
    0,
    currentLedgerRev + 1,
    closings,
    customRange,
  );
  const publicPaths = buildPublicFinancePaths(mosqueId, allLedgerItems, summary, showOnWeb, nowMs);

  await update(ref(db), {
    [`mosques/${mosqueId}/config/financeDisplay`]: {
      ...(existingExtra?.chairmanName ? { chairmanName: existingExtra.chairmanName } : {}),
      ...(existingExtra?.treasurerName ? { treasurerName: existingExtra.treasurerName } : {}),
      showOnTv,
      showOnWeb,
      cycleMode,
      ...(cycleMode === "CUSTOM_RANGE" && customRange
        ? { customStartDate: customRange.startDate, customEndDate: customRange.endDate }
        : {}),
    },
    [`mosques/${mosqueId}/config/sectionUpdatedAt/financeDisplay`]: nowMs,
    [`mosques/${mosqueId}/financeSummary`]: summary,
    [`mosques/${mosqueId}/meta/syncVersion`]: increment(1),
    [`mosques/${mosqueId}/meta/lastUpdated`]: serverTimestamp(),
    ...publicPaths,
  });

  return summary;
}
