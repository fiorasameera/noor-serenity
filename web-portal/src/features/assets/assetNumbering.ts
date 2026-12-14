import type { AssetGroupCode } from "../../types/assets";

export interface ParsedAssetNumber {
  sequencePart: number;
  groupCode: AssetGroupCode;
  yearShort: number;
  multiplier: number;
  globalSequence: number;
}

const VALID_GROUP_CODES = new Set<string>([
  "10",
  "20",
  "30",
  "40",
  "50",
  "60",
  "70",
  "80",
  "90",
]);

/**
 * Membentuk Nomor Aset 8 digit sesuai spesifikasi SIMANSET+:
 * [SSS][GG][YY][M]
 * - SSS: 3 digit nomor urut modulo 1000 (001-999, lalu 000 untuk kelipatan 1000)
 * - GG:  2 digit kode Kelompok Aset (10..90)
 * - YY:  2 digit akhir Tahun Pengadaan
 * - M:   1 digit kelipatan 1000 (0 untuk 1..999, 1 untuk 1000..1999, dst.)
 */
export function formatAssetNumber(
  sequenceNumber: number,
  groupCode: AssetGroupCode,
  acquisitionYear: number,
): string {
  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1 || sequenceNumber > 9999) {
    throw new Error("Nomor urut aset harus bilangan bulat antara 1 dan 9999.");
  }
  if (!VALID_GROUP_CODES.has(groupCode)) {
    throw new Error(`Kode kelompok aset tidak valid: ${groupCode}`);
  }
  if (!Number.isInteger(acquisitionYear) || acquisitionYear < 1970 || acquisitionYear > 2199) {
    throw new Error("Tahun pengadaan aset harus antara 1970 dan 2199.");
  }

  const seqPart = String(sequenceNumber % 1000).padStart(3, "0");
  const yearShort = String(acquisitionYear).slice(-2);
  const multiplier = String(Math.floor(sequenceNumber / 1000));

  return `${seqPart}${groupCode}${yearShort}${multiplier}`;
}

export function parseAssetNumber(assetNumber: string): ParsedAssetNumber | null {
  if (!/^[0-9]{8}$/.test(assetNumber)) return null;
  const seqPart = Number.parseInt(assetNumber.slice(0, 3), 10);
  const groupRaw = assetNumber.slice(3, 5);
  const yearShort = Number.parseInt(assetNumber.slice(5, 7), 10);
  const multiplier = Number.parseInt(assetNumber.slice(7, 8), 10);

  if (!VALID_GROUP_CODES.has(groupRaw)) return null;

  return {
    sequencePart: seqPart,
    groupCode: groupRaw as AssetGroupCode,
    yearShort,
    multiplier,
    globalSequence: multiplier * 1000 + seqPart,
  };
}
