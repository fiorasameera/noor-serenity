import { onValue, ref } from "firebase/database";
import { useEffect, useState } from "react";
import { db } from "../lib/firebase";
import { toFriendlyError } from "../lib/friendlyError";
import type { FinanceClosingRecord, LedgerTransaction } from "../types/mosque";

interface LedgerSnapshotState {
  loadedMosqueId: string | null;
  items: LedgerTransaction[];
  closings: FinanceClosingRecord[];
  error: string | null;
}

export function useFinanceLedger(mosqueId: string | null) {
  const [reloadTick, setReloadTick] = useState(0);
  const [state, setState] = useState<LedgerSnapshotState>({
    loadedMosqueId: null,
    items: [],
    closings: [],
    error: null,
  });

  useEffect(() => {
    if (!mosqueId) return;

    let latestItems: LedgerTransaction[] = [];
    let latestClosings: FinanceClosingRecord[] = [];
    let ledgerReady = false;
    let closingsReady = false;

    const commitIfReady = () => {
      if (!ledgerReady || !closingsReady) return;
      setState({
        loadedMosqueId: mosqueId,
        items: latestItems,
        closings: latestClosings,
        error: null,
      });
    };

    const unsubLedger = onValue(
      ref(db, `financeLedger/${mosqueId}`),
      (snapshot) => {
        if (!snapshot.exists()) {
          latestItems = [];
        } else {
          const raw = snapshot.val() as Record<string, Omit<LedgerTransaction, "id">>;
          latestItems = Object.entries(raw)
            .map(([id, tx]) => ({ id, ...tx }))
            .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
        }
        ledgerReady = true;
        commitIfReady();
      },
      (err) => {
        setState({
          loadedMosqueId: mosqueId,
          items: [],
          closings: [],
          error: toFriendlyError(err, "Gagal memuat catatan kas masjid."),
        });
      },
    );

    const unsubClosings = onValue(
      ref(db, `financeClosings/${mosqueId}`),
      (snapshot) => {
        if (!snapshot.exists()) {
          latestClosings = [];
        } else {
          const raw = snapshot.val() as Record<string, Omit<FinanceClosingRecord, "id">>;
          latestClosings = Object.entries(raw)
            .map(([id, rec]) => ({ id, ...rec }))
            .sort((a, b) => b.cutoffDate.localeCompare(a.cutoffDate));
        }
        closingsReady = true;
        commitIfReady();
      },
      () => {
        // Fallback aman: bila node financeClosings belum dapat dibaca, lanjutkan tanpa baseline closing.
        latestClosings = [];
        closingsReady = true;
        commitIfReady();
      },
    );

    return () => {
      unsubLedger();
      unsubClosings();
    };
  }, [mosqueId, reloadTick]);

  const retry = () => setReloadTick((n) => n + 1);

  if (!mosqueId) {
    return { items: [], closings: [] as FinanceClosingRecord[], latestClosing: null, loading: false, error: null, retry };
  }

  const resolvedClosings = state.loadedMosqueId === mosqueId ? state.closings : [];
  return {
    items: state.loadedMosqueId === mosqueId ? state.items : [],
    closings: resolvedClosings,
    latestClosing: resolvedClosings[0] ?? null,
    loading: state.loadedMosqueId !== mosqueId,
    error: state.loadedMosqueId === mosqueId ? state.error : null,
    retry,
  };
}
