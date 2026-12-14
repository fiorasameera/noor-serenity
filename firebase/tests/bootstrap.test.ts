import { pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildBootstrapUpdates, encodeEmailKey, hashTvPin } from "../scripts/bootstrap-mosque.js";

describe("bootstrap-mosque helpers", () => {
  it("normalizes all dots in email keys for RTDB paths", () => {
    expect(encodeEmailKey("sample.user@example.org")).toBe("sample,user@example,org");
    expect(encodeEmailKey("maintainer@example.com")).toBe("maintainer@example,com");
  });

  it("hashes 6-digit TV PIN in WebCrypto/Android-compatible pbkdf2_sha256 format", () => {
    const encoded = hashTvPin("123456");
    const parts = encoded.split("$");
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe("pbkdf2_sha256");
    expect(parts[1]).toBe("100000");
    expect(parts[2].endsWith("=")).toBe(false);
    expect(parts[3].endsWith("=")).toBe(false);

    const salt = Buffer.from(parts[2], "base64");
    const expected = Buffer.from(parts[3], "base64");
    const actual = pbkdf2Sync(Buffer.from("123456", "utf8"), salt, 100_000, 32, "sha256");
    expect(actual.equals(expected)).toBe(true);
  });

  it("rejects non-6-digit PINs", () => {
    expect(() => hashTvPin("12345")).toThrow();
    expect(() => hashTvPin("abcdef")).toThrow();
  });

  it("produces balanced weekly financeSummary consistent with financeLedger", () => {
    const fixedNow = Date.UTC(2026, 10, 17, 8, 0, 0); // 2026-11-17 15:00 WIB
    const updates = buildBootstrapUpdates(
      {
        mosqueId: "Masjid-royal-campaka",
        mosqueName: "Masjid Royal Campaka",
        address: "Perumnas Royal Campaka Purwakarta",
        superadminEmail: "maintainer@example.com",
        superadminDisplayName: "Ketua DKM",
        initialPin: "123456",
        latitude: -6.5569,
        longitude: 107.4421,
        elevationM: 80,
        myquranCityId: "38af86134b65d0f10fe33d30dd76442e",
        projectId: "signage-project-masjid2",
      },
      fixedNow,
    );

    const mosque = updates["mosques/Masjid-royal-campaka"] as {
      config: { name: string; address: string; myquranCityId: string };
      financeSummary: {
        openingBalance: number;
        totalIncome: number;
        totalExpense: number;
        closingBalance: number;
        periodStart: string;
        periodEnd: string;
      };
    };

    expect(mosque.config.name).toBe("Masjid Royal Campaka");
    expect(mosque.config.address).toBe("Perumnas Royal Campaka Purwakarta");
    expect(mosque.config.myquranCityId).toBe("38af86134b65d0f10fe33d30dd76442e");
    expect(mosque.financeSummary.periodStart).toBe("2026-11-13");
    expect(mosque.financeSummary.periodEnd).toBe("2026-11-19");
    expect(mosque.financeSummary.openingBalance).toBe(12_500_000);
    expect(mosque.financeSummary.totalIncome).toBe(3_250_000);
    expect(mosque.financeSummary.totalExpense).toBe(650_000);
    expect(mosque.financeSummary.closingBalance).toBe(15_100_000);
    expect(updates["invites/Masjid-royal-campaka/rizkiramadanidlj@gmail,com"]).toBeDefined();
  });
});
