import { describe, expect, it } from "vitest";
import type { AssetRecord } from "../../types/assets";
import { buildPublicAssetsPayload, computeAssetDashboardSummary } from "./assetSummary";

const SAMPLE_ITEMS: AssetRecord[] = [
  {
    id: "a1",
    sequenceNumber: 1,
    assetNumber: "00110250",
    groupCode: "10",
    subGroup: "AIR CONDITIONER (AC)",
    name: "AC DAIKIN 1 PK STANDART",
    quantity: 2,
    unit: "Unit",
    acquisitionYear: 2025,
    acquisitionPricePerUnit: 5_350_000,
    procurementSource: "KAS",
    condition: "BAIK",
    conditionPercent: 90,
    statusCategory: "INVENTORY",
    location: "Ruang Utama Masjid",
    stickerVerified: true,
    createdAt: 1794900000000,
    createdBy: "admin@example.com",
    updatedAt: 1794900000000,
    updatedBy: "admin@example.com",
  },
  {
    id: "a2",
    sequenceNumber: 2,
    assetNumber: "00290260",
    groupCode: "90",
    subGroup: "GOLOK",
    name: "Golok Sembelih Baja Per",
    quantity: 3,
    unit: "Bilahan",
    acquisitionYear: 2026,
    acquisitionPricePerUnit: 350_000,
    procurementSource: "WAKAF",
    condition: "PERLU_PERAWATAN",
    conditionPercent: 72,
    statusCategory: "INVENTORY",
    location: "Gudang Masjid",
    stickerVerified: false,
    createdAt: 1794900001000,
    createdBy: "admin@example.com",
    updatedAt: 1794900001000,
    updatedBy: "admin@example.com",
  },
  {
    id: "a3",
    sequenceNumber: 3,
    assetNumber: "00340220",
    groupCode: "40",
    subGroup: "KURSI",
    name: "Kursi Kayu Lama",
    quantity: 0,
    unit: "Unit",
    acquisitionYear: 2022,
    acquisitionPricePerUnit: 400_000,
    procurementSource: "HIBAH",
    condition: "MUSNAH_HILANG",
    conditionPercent: 0,
    statusCategory: "INVENTORY",
    location: "Gudang Masjid",
    stickerVerified: false,
    disposedAt: 1794905000000,
    disposedBy: "admin@example.com",
    disposalReason: "Lapuk dan dimusnahkan",
    createdAt: 1794900002000,
    createdBy: "admin@example.com",
    updatedAt: 1794905000000,
    updatedBy: "admin@example.com",
  },
];

describe("SIMANSET+ assetSummary & public projection", () => {
  it("always aggregates all 9 asset groups and excludes disposed items from active totals", () => {
    const summary = computeAssetDashboardSummary(SAMPLE_ITEMS, 2026);
    expect(summary.totalPositions).toBe(2);
    expect(summary.disposedPositions).toBe(1);
    expect(summary.totalUnits).toBe(5);
    expect(summary.groupSummaries).toHaveLength(9);
    expect(summary.groupSummaries.find((g) => g.groupCode === "10")?.totalUnits).toBe(2);
    expect(summary.groupSummaries.find((g) => g.groupCode === "90")?.totalUnits).toBe(3);
    expect(summary.groupSummaries.find((g) => g.groupCode === "40")?.totalUnits).toBe(0);
    expect(summary.needsAction3PCount).toBe(1);
    expect(summary.stickerVerifiedCount).toBe(1);
    expect(summary.stickerPendingCount).toBe(1);
  });

  it("builds clean schema v2 public payload without internal audit emails or disposed items", () => {
    const now2026 = Date.UTC(2026, 11, 1, 5, 0, 0);
    const pub = buildPublicAssetsPayload(SAMPLE_ITEMS, now2026);
    expect(pub.schemaVersion).toBe(2);
    expect(pub.totalPositions).toBe(2);
    expect(pub.totalUnits).toBe(5);
    expect(pub.items).toHaveLength(2);
    const serialized = JSON.stringify(pub);
    expect(serialized).not.toContain("admin@example.com");
    expect(serialized).not.toContain("Kursi Kayu Lama");
  });
});
