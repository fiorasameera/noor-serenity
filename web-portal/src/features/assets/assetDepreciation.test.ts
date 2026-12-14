import { describe, expect, it } from "vitest";
import { calculateAssetDepreciation, resolveRecommendedUsefulLife } from "./assetDepreciation";

describe("SIMANSET+ assetDepreciation", () => {
  it("matches the module AC Daikin 1 PK example exactly", () => {
    const result = calculateAssetDepreciation(
      {
        acquisitionPricePerUnit: 5_350_000,
        acquisitionYear: 2025,
        quantity: 2,
        statusCategory: "INVENTORY",
        condition: "BAIK",
      },
      2026,
    );

    expect(result.usefulLifeYears).toBe(7);
    expect(result.residualValuePerUnit).toBe(535_000);
    expect(result.annualDepreciationPerUnit).toBe(688_000);
    expect(result.elapsedYears).toBe(1);
    expect(result.bookValuePerUnit).toBe(4_662_000);
    expect(result.totalAcquisitionValue).toBe(10_700_000);
    expect(result.totalBookValue).toBe(9_324_000);
  });

  it("maps continuous price brackets across all 8 useful life tiers", () => {
    expect(resolveRecommendedUsefulLife(0)).toBe(1);
    expect(resolveRecommendedUsefulLife(500_000)).toBe(1);
    expect(resolveRecommendedUsefulLife(550_000)).toBe(2);
    expect(resolveRecommendedUsefulLife(1_000_000)).toBe(2);
    expect(resolveRecommendedUsefulLife(2_500_000)).toBe(3);
    expect(resolveRecommendedUsefulLife(3_500_000)).toBe(5);
    expect(resolveRecommendedUsefulLife(5_350_000)).toBe(7);
    expect(resolveRecommendedUsefulLife(15_000_000)).toBe(10);
    expect(resolveRecommendedUsefulLife(50_000_000)).toBe(15);
    expect(resolveRecommendedUsefulLife(250_000_000)).toBe(20);
  });

  it("clamps book value at 10% residual floor after useful life expires", () => {
    const result = calculateAssetDepreciation(
      {
        acquisitionPricePerUnit: 5_350_000,
        acquisitionYear: 2010,
        quantity: 1,
        statusCategory: "INVENTORY",
        condition: "PERLU_PERAWATAN",
      },
      2026,
    );

    expect(result.elapsedYears).toBe(7);
    expect(result.bookValuePerUnit).toBe(535_000);
  });

  it("does not depreciate HABIS_PAKAI active assets and zeroes MUSNAH_HILANG/disposed", () => {
    const consumable = calculateAssetDepreciation(
      {
        acquisitionPricePerUnit: 120_000,
        acquisitionYear: 2024,
        quantity: 10,
        statusCategory: "HABIS_PAKAI",
        condition: "BAIK",
      },
      2026,
    );
    expect(consumable.annualDepreciationPerUnit).toBe(0);
    expect(consumable.bookValuePerUnit).toBe(120_000);
    expect(consumable.totalBookValue).toBe(1_200_000);

    const disposed = calculateAssetDepreciation(
      {
        acquisitionPricePerUnit: 5_350_000,
        acquisitionYear: 2025,
        quantity: 1,
        statusCategory: "INVENTORY",
        condition: "MUSNAH_HILANG",
        disposedAt: 1794900000000,
      },
      2026,
    );
    expect(disposed.bookValuePerUnit).toBe(0);
    expect(disposed.totalBookValue).toBe(0);
  });
});
