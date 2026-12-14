import { onValue, ref } from "firebase/database";
import { useEffect, useState } from "react";
import { db } from "../lib/firebase";
import { toFriendlyError } from "../lib/friendlyError";

interface NodeState<T> {
  loadedKey: string | null;
  data: T | null;
  error: string | null;
}

/**
 * Berlangganan satu sub-path di /publicSites/{mosqueId}/{subPath} secara realtime.
 */
export function usePublicSiteNode<T>(mosqueId: string | null, subPath: string) {
  const [retryTick, setRetryTick] = useState(0);
  const activeKey = mosqueId ? `${mosqueId}::${subPath}::${retryTick}` : null;
  const [state, setState] = useState<NodeState<T>>({
    loadedKey: null,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!mosqueId || !activeKey) return;

    const targetRef = ref(db, `publicSites/${mosqueId}/${subPath}`);
    const unsub = onValue(
      targetRef,
      (snap) => {
        setState({
          loadedKey: activeKey,
          data: snap.exists() ? (snap.val() as T) : null,
          error: null,
        });
      },
      (err) => {
        setState({
          loadedKey: activeKey,
          data: null,
          error: toFriendlyError(err, "Gagal memuat data Web Publik."),
        });
      },
    );

    return () => unsub();
  }, [mosqueId, subPath, activeKey]);

  const isLoadedForActive = activeKey !== null && state.loadedKey === activeKey;

  return {
    data: isLoadedForActive ? state.data : null,
    loading: activeKey !== null && !isLoadedForActive,
    error: isLoadedForActive ? state.error : null,
    retry: () => setRetryTick((prev) => prev + 1),
  };
}
