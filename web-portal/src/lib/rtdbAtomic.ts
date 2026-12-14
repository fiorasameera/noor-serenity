import { increment, ref, serverTimestamp, update } from "firebase/database";
import { db } from "./firebase";

export type ConfigSectionKey = "identity" | "prayer" | "audio" | "standby" | "financeDisplay" | "aiQuotes";

/**
 * Mengirim multi-path update atomik ke /mosques/{mosqueId} sambil menaikkan syncVersion
 * dan stempel lastUpdated agar polling TV mendeteksi pembaruan dalam satu transaksi jaringan.
 */
export async function commitMosqueUpdate(
  mosqueId: string,
  paths: Record<string, unknown>,
  sectionKey?: ConfigSectionKey,
): Promise<void> {
  const payload: Record<string, unknown> = {
    ...paths,
    [`mosques/${mosqueId}/meta/syncVersion`]: increment(1),
    [`mosques/${mosqueId}/meta/lastUpdated`]: serverTimestamp(),
  };

  if (sectionKey) {
    payload[`mosques/${mosqueId}/config/sectionUpdatedAt/${sectionKey}`] = Date.now();
  }

  await update(ref(db), payload);
}
