import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FULL_PERMISSIONS } from "../../lib/permissions";
import { useSessionStore } from "../../store/useSessionStore";
import type { AssetRecord } from "../../types/assets";
import type { MosqueData } from "../../types/mosque";
import { AssetsInventoryPage } from "./AssetsInventoryPage";

const mockInventoryState = vi.hoisted(() => ({
  items: [] as AssetRecord[],
  actions3p: [],
  meta: { nextSequence: 1 },
  loading: false,
  error: null as string | null,
  retry: vi.fn(),
}));

vi.mock("../../hooks/useAssetsInventory", () => ({
  useAssetsInventory: () => mockInventoryState,
}));

const MOCK_MOSQUE: MosqueData = {
  meta: { syncVersion: 1, lastUpdated: 1794905000000 },
  config: {
    name: "Masjid Jami Royal Campaka",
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

function setupStore() {
  useSessionStore.setState({
    authReady: true,
    user: { uid: "u1", email: "admin@example.com", emailVerified: true } as never,
    memberships: [
      {
        mosqueId: "Masjid-royal-campaka",
        mosqueName: "Masjid Jami Royal Campaka",
        role: "superadmin",
        permissions: FULL_PERMISSIONS,
        active: true,
      },
    ],
    activeMosqueId: "Masjid-royal-campaka",
    activeRole: "superadmin",
    activeMemberFlag: true,
    mosqueData: MOCK_MOSQUE,
    mosqueLoading: false,
    sessionError: null,
    pendingInviteNotice: null,
  });
}

function renderPage(initialPath = "/aset/inventaris") {
  setupStore();
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/aset/inventaris" element={<AssetsInventoryPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  mockInventoryState.items = [];
});

describe("AssetsInventoryPage (SIMANSET+)", () => {
  it("renders honest empty state with zero dummy items when database is empty", () => {
    mockInventoryState.items = [];
    renderPage();
    expect(screen.getByText("Belum ada aset di database SIMANSET+")).toBeTruthy();
    expect(screen.queryByText(/Karpet Sajadah Turki/i)).toBeNull();
  });

  it("renders items with 8-digit code, barcode SVG, depreciation, and working group filter", () => {
    mockInventoryState.items = [
      {
        id: "ast-1",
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
        id: "ast-2",
        sequenceNumber: 2,
        assetNumber: "00230260",
        groupCode: "30",
        subGroup: "AL-QURAN",
        name: "Al-Quran Wakaf Mushaf Utsmani",
        quantity: 50,
        unit: "Exemplar",
        acquisitionYear: 2026,
        acquisitionPricePerUnit: 85_000,
        procurementSource: "WAKAF",
        condition: "BAIK",
        conditionPercent: 100,
        statusCategory: "INVENTORY",
        location: "Perpustakaan",
        stickerVerified: false,
        createdAt: 1794900001000,
        createdBy: "admin@example.com",
        updatedAt: 1794900001000,
        updatedBy: "admin@example.com",
      },
    ];

    renderPage();
    expect(screen.getAllByText("AC DAIKIN 1 PK STANDART").length).toBeGreaterThan(0);
    expect(screen.getAllByText("00110250").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/4\.662\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("img", { name: "Barcode 00110250" }).length).toBeGreaterThan(0);

    // Filter to group 30 hides AC DAIKIN
    fireEvent.change(screen.getByLabelText("Filter Kelompok Aset"), { target: { value: "30" } });
    expect(screen.queryByText("AC DAIKIN 1 PK STANDART")).toBeNull();
    expect(screen.getAllByText("Al-Quran Wakaf Mushaf Utsmani").length).toBeGreaterThan(0);
  });

  it("cascades sub-group options when changing group in the input form", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Tambah Aset" }));
    const groupSelect = screen.getByLabelText(/1\. Kelompok Aset/i) as HTMLSelectElement;
    const subSelect = screen.getByLabelText(/2\. Sub Kelompok Aset/i) as HTMLSelectElement;

    expect(subSelect.value).toBe("AIR CONDITIONER (AC)");
    fireEvent.change(groupSelect, { target: { value: "90" } });
    expect(subSelect.value).toBe("GOLOK");
  });
});
