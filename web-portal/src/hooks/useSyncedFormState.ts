import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Menyelaraskan nilai awal form dari data RTDB hanya saat pertama dimuat atau ketika form belum diubah.
 * Jika pengguna sedang mengedit (isDirty) lalu pengurus lain mengubah data di server, form TIDAK di-reset;
 * sebagai gantinya muncul pemberitahuan untuk memuat ulang secara sadar.
 */
export function useSyncedFormState<T>(options: {
  snapshotKey: string;
  values: T | null;
  isDirty: boolean;
  reset: (values: T) => void;
}) {
  const { snapshotKey, values, isDirty, reset } = options;
  const [baseKey, setBaseKey] = useState<string>(snapshotKey);
  const [expectSelfUpdate, setExpectSelfUpdate] = useState(false);
  const lastResetKeyRef = useRef<string>("");

  // Standard React pattern: adjust baseKey during render only when clean or right after our own save.
  if (snapshotKey && snapshotKey !== baseKey) {
    if (!baseKey || !isDirty || expectSelfUpdate) {
      setBaseKey(snapshotKey);
      if (expectSelfUpdate) {
        setExpectSelfUpdate(false);
      }
    }
  }

  useEffect(() => {
    if (!values || !snapshotKey) return;
    if (snapshotKey !== baseKey) return;
    if (lastResetKeyRef.current === baseKey) return;
    lastResetKeyRef.current = baseKey;
    reset(values);
  }, [baseKey, snapshotKey, values, reset]);

  const remoteUpdatedWhileDirty = Boolean(
    snapshotKey && baseKey && snapshotKey !== baseKey && isDirty && !expectSelfUpdate,
  );

  const markSelfSaved = useCallback(() => {
    setExpectSelfUpdate(true);
  }, []);

  const reloadFromRemote = useCallback(() => {
    if (!values) return;
    setBaseKey(snapshotKey);
    setExpectSelfUpdate(false);
    lastResetKeyRef.current = snapshotKey;
    reset(values);
  }, [values, snapshotKey, reset]);

  return {
    remoteUpdatedWhileDirty,
    markSelfSaved,
    reloadFromRemote,
  };
}
