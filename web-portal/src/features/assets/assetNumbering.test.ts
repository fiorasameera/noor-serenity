import { describe, expect, it } from "vitest";
import { formatAssetNumber, parseAssetNumber } from "./assetNumbering";

describe("SIMANSET+ assetNumbering", () => {
  it("formats 8-digit asset numbers matching all module examples", () => {
    expect(formatAssetNumber(1, "10", 2026)).toBe("00110260");
    expect(formatAssetNumber(798, "10", 2025)).toBe("79810250");
    expect(formatAssetNumber(1689, "60", 2026)).toBe("68960261");
    expect(formatAssetNumber(1105, "30", 2025)).toBe("10530251");
    expect(formatAssetNumber(1000, "10", 2026)).toBe("00010261");
    expect(formatAssetNumber(2001, "90", 2027)).toBe("00190272");
  });

  it("parses valid 8-digit asset numbers back to components", () => {
    expect(parseAssetNumber("68960261")).toEqual({
      sequencePart: 689,
      groupCode: "60",
      yearShort: 26,
      multiplier: 1,
      globalSequence: 1689,
    });
    expect(parseAssetNumber("12345")).toBeNull();
    expect(parseAssetNumber("00199260")).toBeNull();
  });

  it("rejects out-of-range sequence or invalid years", () => {
    expect(() => formatAssetNumber(0, "10", 2026)).toThrow();
    expect(() => formatAssetNumber(1, "10", 1960)).toThrow();
  });
});
