import { onValue, ref } from "firebase/database";
import { useEffect, useState } from "react";
import { db } from "../lib/firebase";
import { toFriendlyError } from "../lib/friendlyError";
import type {
  AssetAction3PRecord,
  AssetInventoryMeta,
  AssetInventorySnapshot,
  AssetRecord,
} from "../types/assets";

interface AssetsState {
  loadedKey: string | null;
  items: AssetRecord[];
  actions3p: AssetAction3PRecord[];
  meta: AssetInventoryMeta;
  error: string | null;
}

export function useAssetsInventory(mosqueId: string | null) {
  const [retryTick, setRetryTick] = useState(0);
  const activeKey = mosqueId ? `${mosqueId}::${retryTick}` : null;
  const [state, setState] = useState<AssetsState>({
    loadedKey: null,
    items: [],
    actions3p: [],
    meta: {},
    error: null,
  });

  useEffect(() => {
    if (!mosqueId || !activeKey) return;

    const targetRef = ref(db, `assetsInventory/${mosqueId}`);
    const unsub = onValue(
      targetRef,
      (snap) => {
        const val = (snap.exists() ? snap.val() : null) as AssetInventorySnapshot | null;
        const rawItems = val?.items ?? {};
        const items: AssetRecord[] = Object.entries(rawItems)
          .map(([id, record]) => ({
            ...record,
            id: record.id ?? id,
          }))
          .sort((a, b) => a.sequenceNumber - b.sequenceNumber || a.createdAt - b.createdAt);

        const rawActions = val?.actions3p ?? {};
        const actions3p: AssetAction3PRecord[] = Object.entries(rawActions)
          .map(([id, record]) => ({
            ...record,
            id: record.id ?? id,
          }))
          .sort((a, b) => b.date.localeCompare(a.date) || b.recordedAt - a.recordedAt);

        setState({
          loadedKey: activeKey,
          items,
          actions3p,
          meta: val?.meta ?? {},
          error: null,
        });
      },
      (err) => {
        setState({
          loadedKey: activeKey,
          items: [],
          actions3p: [],
          meta: {},
          error: toFriendlyError(err, "Gagal memuat data inventaris SIMANSET+."),
        });
      },
    );

    return () => unsub();
  }, [mosqueId, activeKey]);

  const isLoaded = activeKey !== null && state.loadedKey === activeKey;

  return {
    items: isLoaded ? state.items : [],
    actions3p: isLoaded ? state.actions3p : [],
    meta: isLoaded ? state.meta : {},
    loading: activeKey !== null && !isLoaded,
    error: isLoaded ? state.error : null,
    retry: () => setRetryTick((prev) => prev + 1),
  };
}
