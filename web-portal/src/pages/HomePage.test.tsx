import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { AppShell } from "../components/AppShell";
import { permissionsFromLegacyRole } from "../lib/permissions";
import { useSessionStore } from "../store/useSessionStore";
import type { MemberRole, MosqueData } from "../types/mosque";
import { HomePage } from "./HomePage";

const MOCK_MOSQUE: MosqueData = {
  meta: { syncVersion: 12, lastUpdated: 1794905000000 },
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

function renderHomeWithRole(role: MemberRole) {
  useSessionStore.setState({
    authReady: true,
    user: { uid: "u1", email: "pengurus@example.com", emailVerified: true } as never,
    memberships: [
      {
        mosqueId: "Masjid-royal-campaka",
        mosqueName: "Masjid Royal Campaka",
        role,
        permissions: permissionsFromLegacyRole(role),
        active: true,
      },
    ],
    activeMosqueId: "Masjid-royal-campaka",
    activeRole: role,
    activePermissions: null,
    activeMemberFlag: true,
    mosqueData: MOCK_MOSQUE,
    mosqueLoading: false,
    sessionError: null,
    pendingInviteNotice: null,
  });

  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="signage/siaga" element={<h1>Siaga Malam Layar TV</h1>} />
          <Route path="kas/input" element={<h1>Catat Transaksi Kas</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("HomePage menu selection, progressive sidebar & RBAC", () => {
  it("renders Home as clean category selection without sidebar or Aksi Cepat for superadmin", () => {
    renderHomeWithRole("superadmin");
    expect(screen.queryByRole("navigation", { name: "Menu Portal DKM" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Navigasi Cepat Seluler" })).toBeNull();
    expect(screen.queryByText("Aksi Cepat")).toBeNull();
    expect(screen.getByRole("button", { name: /Keluar Akun/i })).toBeTruthy();

    const categoryRegion = screen.getByRole("region", { name: "Pilih Kategori Portal" });
    expect(within(categoryRegion).getByRole("link", { name: /Signage TV/i })).toBeTruthy();
    expect(within(categoryRegion).getByRole("link", { name: /Kas Keuangan/i })).toBeTruthy();
    expect(within(categoryRegion).getByRole("link", { name: /Web Publik/i })).toBeTruthy();
    expect(within(categoryRegion).getByRole("link", { name: /SIMANSET\+/i })).toBeTruthy();
    expect(within(categoryRegion).getByRole("link", { name: /Administrasi/i })).toBeTruthy();

    const summaryRegion = screen.getByRole("region", { name: "Ringkasan Hari Ini" });
    expect(within(summaryRegion).getByText("Jadwal Sholat Hari Ini")).toBeTruthy();
    expect(within(summaryRegion).getByText(/Berikutnya:/)).toBeTruthy();
    expect(within(summaryRegion).getByText("Saldo Kas Saat Ini")).toBeTruthy();
  });

  it("shows Kas Keuangan and SIMANSET+ on Home for treasurer without Signage TV, Web Publik, or Administrasi", () => {
    renderHomeWithRole("treasurer");
    expect(screen.queryByRole("navigation", { name: "Menu Portal DKM" })).toBeNull();
    expect(screen.queryByText("Aksi Cepat")).toBeNull();

    const categoryRegion = screen.getByRole("region", { name: "Pilih Kategori Portal" });
    expect(within(categoryRegion).getByRole("link", { name: /Kas Keuangan/i })).toBeTruthy();
    expect(within(categoryRegion).getByRole("link", { name: /SIMANSET\+/i })).toBeTruthy();
    expect(within(categoryRegion).queryByRole("link", { name: /Signage TV/i })).toBeNull();
    expect(within(categoryRegion).queryByRole("link", { name: /Web Publik/i })).toBeNull();
    expect(within(categoryRegion).queryByRole("link", { name: /Administrasi/i })).toBeNull();
  });

  it("shows Signage TV, Web Publik, and SIMANSET+ on Home for content_admin without Kas Keuangan or Administrasi", () => {
    renderHomeWithRole("content_admin");
    expect(screen.queryByRole("navigation", { name: "Menu Portal DKM" })).toBeNull();
    expect(screen.queryByText("Aksi Cepat")).toBeNull();

    const categoryRegion = screen.getByRole("region", { name: "Pilih Kategori Portal" });
    expect(within(categoryRegion).getByRole("link", { name: /Signage TV/i })).toBeTruthy();
    expect(within(categoryRegion).getByRole("link", { name: /Web Publik/i })).toBeTruthy();
    expect(within(categoryRegion).getByRole("link", { name: /SIMANSET\+/i })).toBeTruthy();
    expect(within(categoryRegion).queryByRole("link", { name: /Kas Keuangan/i })).toBeNull();
    expect(within(categoryRegion).queryByRole("link", { name: /Administrasi/i })).toBeNull();
  });

  it("keeps sidebar hidden on level-2 category choices and reveals sidebar when Siaga Malam is clicked", () => {
    renderHomeWithRole("superadmin");
    const mainRegion = screen.getByRole("main");
    const categoryRegion = within(mainRegion).getByRole("region", { name: "Pilih Kategori Portal" });
    fireEvent.click(within(categoryRegion).getByRole("link", { name: /Signage TV/i }));

    expect(screen.queryByRole("navigation", { name: "Menu Portal DKM" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Navigasi Cepat Seluler" })).toBeNull();
    expect(within(mainRegion).getByRole("link", { name: /Kembali ke Beranda/i })).toBeTruthy();
    expect(within(mainRegion).getByRole("link", { name: /Profil & Logo/i })).toBeTruthy();
    expect(within(mainRegion).getByRole("link", { name: /Jadwal & Durasi/i })).toBeTruthy();

    fireEvent.click(within(mainRegion).getByRole("link", { name: /Siaga Malam/i }));

    expect(screen.getByRole("heading", { name: "Siaga Malam Layar TV" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Menu Portal DKM" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Navigasi Cepat Seluler" })).toBeTruthy();
  });
});
