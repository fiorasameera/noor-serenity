import { describe, expect, it } from "vitest";
import { calculatePrayerPreview, getNextPrayerKey } from "./prayerPreview";

describe("prayerPreview (Meeus Purwakarta compat)", () => {
  it("computes consistent daily schedule and applies prayer minute offsets", () => {
    const zeroOffsets = { subuh: 0, terbit: 0, dhuha: 0, zuhur: 0, asar: 0, magrib: 0, isya: 0 };
    const slots = calculatePrayerPreview({
      isoDate: "2026-11-18",
      latitude: -6.5569,
      longitude: 107.4421,
      elevationM: 80,
      offsets: zeroOffsets,
    });

    expect(slots).toHaveLength(7);
    expect(slots[0].label).toBe("Subuh");
    expect(slots[3].label).toBe("Zuhur");

    // Chronological order during the day
    for (let i = 1; i < slots.length; i += 1) {
      expect(slots[i].finalMinutes).toBeGreaterThan(slots[i - 1].finalMinutes);
    }

    const withOffsets = calculatePrayerPreview({
      isoDate: "2026-11-20", // Friday
      latitude: -6.5569,
      longitude: 107.4421,
      elevationM: 80,
      offsets: { ...zeroOffsets, subuh: 2, zuhur: -1 },
    });
    expect(withOffsets[3].label).toBe("Jumat");
    expect(withOffsets[0].finalMinutes).toBe(withOffsets[0].baseMinutes + 2);
  });

  it("identifies next upcoming prayer slot or wraps to Subuh after Isya", () => {
    const slots = calculatePrayerPreview({
      isoDate: "2026-11-18",
      latitude: -6.5569,
      longitude: 107.4421,
      elevationM: 80,
      offsets: { subuh: 0, terbit: 0, dhuha: 0, zuhur: 0, asar: 0, magrib: 0, isya: 0 },
    });
    expect(getNextPrayerKey(slots, 3 * 60)).toBe("subuh");
    expect(getNextPrayerKey(slots, 12 * 60 + 30)).toBe("asar");
    expect(getNextPrayerKey(slots, 23 * 60)).toBe("subuh");
  });
});
