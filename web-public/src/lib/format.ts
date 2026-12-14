const idrNumberFormatter = new Intl.NumberFormat("id-ID");

/**
 * Format Rupiah sesuai EYD V / RX-CD-02 tanpa spasi setelah "Rp": contoh Rp1.250.000
 */
export function formatIdr(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const prefix = safe < 0 ? "-Rp" : "Rp";
  return `${prefix}${idrNumberFormatter.format(Math.abs(safe))}`;
}

/**
 * Format Rupiah ringkas untuk label sumbu grafik: contoh Rp46,9 jt / Rp500 rb
 */
export function formatCompactIdr(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);

  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000)
      .toFixed(1)
      .replace(/\.0$/, "")
      .replace(".", ",");
    return `${sign}Rp${val} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000)
      .toFixed(1)
      .replace(/\.0$/, "")
      .replace(".", ",");
    return `${sign}Rp${val} jt`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return `${sign}Rp${val} rb`;
  }
  return `${sign}Rp${abs}`;
}

export function formatInteger(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return idrNumberFormatter.format(safe);
}
