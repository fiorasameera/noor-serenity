import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSessionStore } from "../../store/useSessionStore";
import type { LedgerTransaction, MosqueData } from "../../types/mosque";
import { FinanceHistoryPage } from "./FinanceHistoryPage";

const MOCK_TXS: LedgerTransaction[] = [
  {
    id: "tx-2",
    type: "OUT",
    date: "2026-11-18",
    category: "Listrik & Air",
    title: "Token Listrik Masjid",
    amount: 200_000,
    createdAt: 2000,
    createdBy: "bendahara@example.com",
    updatedAt: 2000,
    updatedBy: "bendahara@example.com",
  },
  {
    id: "tx-1",
    type: "IN",
    date: "2026-11-17",
    category: "Infaq Jumat",
    title: "Kotak Amal Pekan Ini",
    amount: 1_000_000,
    createdAt: 1000,
    createdBy: "bendahara@example.com",
    updatedAt: 1000,
    updatedBy: "bendahara@example.com",
  },
];

vi.mock("../../hooks/useFinanceLedger", () => ({
  useFinanceLedger: () => ({
    items: MOCK_TXS,
    closings: [],
    latestClosing: null,
    loading: false,
    error: null,
    retry: vi.fn(),
  }),
}));

const MOCK_MOSQUE: MosqueData = {
  meta: { syncVersion: 1, lastUpdated: 1794905000000 },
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
    slideIntervalSec: 18,
    prayerSource: "AUTO",
    myquranCityId: "38af86134b65d0f10fe33d30dd76442e",
  },
};

afterEach(() => {
  cleanup();
});

describe("FinanceHistoryPage audit fixes", () => {
  it("shows running balance and renders validation errors inside the Koreksi dialog", () => {
    useSessionStore.setState({
      authReady: true,
      user: { uid: "u1", email: "bendahara@example.com", emailVerified: true } as never,
      activeMosqueId: "Masjid-royal-campaka",
      activeRole: "treasurer",
      activeMemberFlag: true,
      mosqueData: MOCK_MOSQUE,
      mosqueLoading: false,
      sessionError: null,
    });

    render(
      <MemoryRouter>
        <FinanceHistoryPage />
      </MemoryRouter>,
    );

    // Running balance after tx-1 (1.000.000) and tx-2 (-200.000 = 800.000)
    expect(screen.getAllByText(/Rp 800\.000/).length).toBeGreaterThan(0);

    // Open edit modal on tx-2
    fireEvent.click(screen.getByRole("button", { name: "Koreksi transaksi Token Listrik Masjid" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeTruthy();

    // Clear title & amount and submit inside dialog
    const titleInput = within(dialog).getByLabelText("Uraian");
    const amountInput = within(dialog).getByLabelText("Nominal (Rp)");
    fireEvent.change(titleInput, { target: { value: "ab" } });
    fireEvent.change(amountInput, { target: { value: "" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan Koreksi" }));

    // Field errors appear INSIDE the dialog, not behind it
    expect(within(dialog).getByText("Uraian minimal 3 karakter.")).toBeTruthy();
    expect(within(dialog).getByText("Nominal harus lebih besar dari Rp 0.")).toBeTruthy();
  });
});
