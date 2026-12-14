import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

export function encodeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/\./g, ",");
}

export function formatRupiah(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatWibDateTime(epochMs?: number): string {
  if (!epochMs) return "Belum ada data";
  // Shift by UTC+7 into a UTC view so browser timezone differences do not shift WIB output.
  const wibDate = new Date(epochMs + 7 * 60 * 60 * 1000);
  const yyyy = wibDate.getUTCFullYear();
  const mm = wibDate.getUTCMonth();
  const dd = wibDate.getUTCDate();
  const hh = String(wibDate.getUTCHours()).padStart(2, "0");
  const min = String(wibDate.getUTCMinutes()).padStart(2, "0");
  const displayDate = new Date(yyyy, mm, dd);
  return `${format(displayDate, "dd MMM yyyy", { locale: idLocale })}, ${hh}:${min} WIB`;
}

export function getWibTodayIso(nowMs = Date.now()): string {
  const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getNearestFridayIso(nowMs = Date.now()): string {
  const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
  const day = wib.getUTCDay();
  const delta = (5 - day + 7) % 7;
  const fridayUtc = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + delta));
  return fridayUtc.toISOString().slice(0, 10);
}
