import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSessionStore } from "../../store/useSessionStore";
import type { MosqueData } from "../../types/mosque";
import { QuotesPage } from "./QuotesPage";

const commitMosqueUpdateMock = vi.fn();
const triggerAiQuoteCuratorMock = vi.fn();

vi.mock("../../lib/rtdbAtomic", () => ({
  commitMosqueUpdate: (...args: unknown[]) => commitMosqueUpdateMock(...args),
}));

vi.mock("../../lib/supabase", () => ({
  triggerAiQuoteCurator: (...args: unknown[]) => triggerAiQuoteCuratorMock(...args),
}));

const MOCK_MOSQUE: MosqueData = {
  meta: { syncVersion: 14, lastUpdated: 1795050000000 },
  config: {
    name: "Masjid Royal Campaka",
    address: "Perumnas Royal Campaka Purwakarta",
    latitude: -6.5569,
    longitude: 107.4421,
    elevationM: 80,
    logoUrl: "",
    logoStoragePath: "",
    logoSha256: "",
    hijriOffsetDays: 0,
    prayerOffsets: { subuh: 0, terbit: 0, dhuha: 0, zuhur: 0, asar: 0, magrib: 0, isya: 0 },
    phaseDurationsSec: {
      preAdhanSubuh: 600,
      preAdhanDefault: 300,
      adhan: 210,
      iqamah: { subuh: 600, zuhur: 420, asar: 420, magrib: 300, isya: 420 },
      prayer: 600,
      khutbahQuiet: 2700,
    },
    audioSettings: {
      tarhim: { subuh: true, zuhur: false, asar: false, magrib: false, isya: false },
      beep: { subuh: true, zuhur: true, asar: true, magrib: true, isya: true },
    },
    standby: { enabled: true, startTime: "22:30", endTime: "03:00", wakeEarlyMinutes: 15 },
    financeDisplay: { showOnTv: true, cycleMode: "FRIDAY_TO_THURSDAY" },
    aiQuotes: {
      enabled: true,
      maxActiveAiQuotes: 2,
      allowedKinds: ["QURAN", "HADITH_SHAHIH"],
      validFrom: "2026-11-19",
      validUntil: "2026-11-25",
    },
    slideIntervalSec: 18,
    prayerSource: "AUTO",
    myquranCityId: "38af86134b65d0f10fe33d30dd76442e",
  },
  quotes: {
    q1: {
      text: "Sholat berjamaah lebih utama dua puluh tujuh derajat.",
      source: "HR. Bukhari & Muslim",
      order: 1,
      active: true,
    },
  },
  aiQuoteSchedule: {
    "2026-11-19": {
      SUBUH: [
        {
          corpusId: "qs-20-14",
          kind: "QURAN",
          text: "Sesungguhnya Aku adalah Allah, tidak ada tuhan selain Aku.",
          source: "QS. Taha: 14",
        },
      ],
      ZUHUR: [],
      ASAR: [],
      MAGRIB: [],
      ISYA: [],
    },
  },
};

beforeEach(() => {
  commitMosqueUpdateMock.mockReset();
  commitMosqueUpdateMock.mockResolvedValue(undefined);
  triggerAiQuoteCuratorMock.mockReset();
  triggerAiQuoteCuratorMock.mockResolvedValue({
    mosqueId: "Masjid-royal-campaka",
    status: "updated",
    validFrom: "2026-11-19",
    validUntil: "2026-11-25",
  });

  useSessionStore.setState({
    authReady: true,
    user: { uid: "u1", email: "pengurus@example.com", emailVerified: true } as never,
    activeMosqueId: "Masjid-royal-campaka",
    activeRole: "content_admin",
    activeMemberFlag: true,
    mosqueData: MOCK_MOSQUE,
    mosqueLoading: false,
  });
});

afterEach(() => {
  cleanup();
});

describe("QuotesPage AI Quote Curation controls", () => {
  it("renders auto-curated quote controls, toggles kill switch, and triggers manual refresh", async () => {
    render(
      <MemoryRouter initialEntries={["/signage/mutiara"]}>
        <QuotesPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Kurasi Mutiara Otomatis per Waktu Sholat" })).toBeTruthy();
    expect(screen.getByText(/19 Nov 2026 s\.d\. 25 Nov 2026/)).toBeTruthy();

    // Open collapsible preview to see verified Quran text
    fireEvent.click(screen.getByRole("button", { name: /Pratinjau Jadwal Mutiara Otomatis/i }));
    expect(screen.getByText(/Sesungguhnya Aku adalah Allah/i)).toBeTruthy();
    expect(screen.getByText("QS. Taha: 14")).toBeTruthy();

    // Trigger manual refresh
    fireEvent.click(screen.getByRole("button", { name: /Perbarui Jadwal Sekarang/i }));
    await waitFor(() => {
      expect(triggerAiQuoteCuratorMock).toHaveBeenCalledWith("Masjid-royal-campaka");
    });

    // Toggle kill switch off
    fireEvent.click(screen.getByRole("switch", { name: /Tampilkan Mutiara Otomatis di Layar TV/i }));
    await waitFor(() => {
      expect(commitMosqueUpdateMock).toHaveBeenCalledWith(
        "Masjid-royal-campaka",
        expect.objectContaining({
          "mosques/Masjid-royal-campaka/config/aiQuotes/enabled": false,
        }),
        "aiQuotes",
      );
    });
  });
});
