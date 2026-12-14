import type {
  AssetConditionCode,
  AssetDepreciationResult,
  AssetStatusCategory,
} from "../../types/assets";
import { USEFUL_LIFE_BRACKETS } from "./assetCatalog";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function getWibCurrentYear(nowMs = Date.now()): number {
  return new Date(nowMs + WIB_OFFSET_MS).getUTCFullYear();
}

export function resolveRecommendedUsefulLife(acquisitionPricePerUnit: number): number {
  const safePrice = Math.max(0, Number.isFinite(acquisitionPricePerUnit) ? acquisitionPricePerUnit : 0);
  for (const bracket of USEFUL_LIFE_BRACKETS) {
    if (bracket.maxPriceInclusive === null || safePrice <= bracket.maxPriceInclusive) {
      return bracket.years;
    }
  }
  return 20;
}

export interface DepreciationInput {
  acquisitionPricePerUnit: number;
  acquisitionYear: number;
  quantity: number;
  statusCategory: AssetStatusCategory;
  condition: AssetConditionCode;
  usefulLifeYearsOverride?: number;
  disposedAt?: number;
}

/**
 * Menghitung penyusutan garis lurus sesuai Modul SIMANSET+:
 * - Residu = 10% dari harga perolehan (untuk INVENTORY)
 * - Penyusutan per tahun = (Harga Perolehan - Nilai Residu) / Umur Ekonomis,
 *   dibulatkan ke Rp 1.000 terdekat (jika >= 500) sesuai contoh modul (687.857 -> 688.000).
 * - Aset Habis Pakai tidak disusutkan (nilai buku = harga perolehan selama masih aktif).
 * - Aset Musnah/Hilang atau sudah dihapusbukukan memiliki nilai buku 0.
 */
export function calculateAssetDepreciation(
  input: DepreciationInput,
  currentYearWib = getWibCurrentYear(),
): AssetDepreciationResult {
  const price = Math.max(0, Math.round(Number(input.acquisitionPricePerUnit) || 0));
  const qty = Math.max(0, Math.round(Number(input.quantity) || 0));
  const isUsefulLifeOverridden =
    typeof input.usefulLifeYearsOverride === "number" &&
    Number.isInteger(input.usefulLifeYearsOverride) &&
    input.usefulLifeYearsOverride >= 1;
  const usefulLifeYears = isUsefulLifeOverridden
    ? input.usefulLifeYearsOverride!
    : resolveRecommendedUsefulLife(price);

  const totalAcquisitionValue = price * qty;
  const isGone = input.condition === "MUSNAH_HILANG" || Boolean(input.disposedAt);

  if (isGone || price === 0) {
    return {
      usefulLifeYears,
      isUsefulLifeOverridden,
      residualValuePerUnit: 0,
      annualDepreciationPerUnit: 0,
      elapsedYears: 0,
      accumulatedDepreciationPerUnit: 0,
      bookValuePerUnit: 0,
      totalAcquisitionValue,
      totalBookValue: 0,
    };
  }

  if (input.statusCategory === "HABIS_PAKAI") {
    return {
      usefulLifeYears,
      isUsefulLifeOverridden,
      residualValuePerUnit: 0,
      annualDepreciationPerUnit: 0,
      elapsedYears: 0,
      accumulatedDepreciationPerUnit: 0,
      bookValuePerUnit: price,
      totalAcquisitionValue,
      totalBookValue: price * qty,
    };
  }

  const residualValuePerUnit = Math.round(price * 0.1);
  const rawAnnual = (price - residualValuePerUnit) / usefulLifeYears;
  const annualDepreciationPerUnit =
    rawAnnual >= 500 ? Math.round(rawAnnual / 1000) * 1000 : Math.round(rawAnnual);

  const elapsedYears = Math.min(
    usefulLifeYears,
    Math.max(0, currentYearWib - input.acquisitionYear),
  );
  const rawBookValue = price - annualDepreciationPerUnit * elapsedYears;
  const bookValuePerUnit = Math.max(residualValuePerUnit, rawBookValue);
  const accumulatedDepreciationPerUnit = Math.max(0, price - bookValuePerUnit);

  return {
    usefulLifeYears,
    isUsefulLifeOverridden,
    residualValuePerUnit,
    annualDepreciationPerUnit,
    elapsedYears,
    accumulatedDepreciationPerUnit,
    bookValuePerUnit,
    totalAcquisitionValue,
    totalBookValue: bookValuePerUnit * qty,
  };
}
