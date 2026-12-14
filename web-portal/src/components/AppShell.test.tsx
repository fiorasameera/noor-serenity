import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatRupiah } from "../lib/emailKey";
import { toFriendlyError, isPopupCancelledError } from "../lib/friendlyError";
import { useSessionStore } from "../store/useSessionStore";
import { useThemeStore } from "../store/useThemeStore";
import type { MemberPermissions, MosqueData } from "../types/mosque";
import { AppShell } from "./AppShell";
import { FormField, NumberStepper, SwitchControl } from "./FormControls";
import { AnimatedDisclosure } from "./motion/AnimatedDisclosure";
import { AnimatedNumber } from "./motion/AnimatedNumber";
import { EmptyState, LoadingState } from "./StateViews";
import { ThemeToggle } from "./ThemeToggle";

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

function renderShellWithRole(
  role: "superadmin" | "manager" | "treasurer" | "content_admin" | "custom",
  initialPath = "/signage/profil",
  permissions: MemberPermissions | null = null,
) {
  useSessionStore.setState({
    authReady: true,
    user: { uid: "u1", email: "pengurus@example.com", emailVerified: true } as never,
    memberships: [
      {
        mosqueId: "Masjid-royal-campaka",
        mosqueName: "Masjid Royal Campaka",
        role,
        permissions: permissions ?? {
          signage: role !== "treasurer" && role !== "custom",
          kas: role === "superadmin" || role === "manager" || role === "treasurer",
          web_public: role === "superadmin" || role === "manager" || role === "content_admin",
          aset: role !== "custom",
          administrasi: role === "superadmin",
        },
        active: true,
      },
    ],
    activeMosqueId: "Masjid-royal-campaka",
    activeRole: role,
    activePermissions: permissions,
    activeMemberFlag: true,
    mosqueData: MOCK_MOSQUE,
    mosqueLoading: false,
    sessionError: null,
    pendingInviteNotice: null,
  });

  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/" element={<AppShell />}>
          <Route index element={<h1>Halaman Beranda</h1>} />
          <Route path="*" element={<h1>Halaman Fitur</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("AppShell, FormControls & friendlyError", () => {
  it("hides sidebar and bottom nav on Home (/) and category selection, showing them on feature pages", () => {
    renderShellWithRole("superadmin", "/");
    expect(screen.queryByRole("navigation", { name: "Menu Portal DKM" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Navigasi Cepat Seluler" })).toBeNull();
    expect(screen.getAllByText("Superadmin").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Keluar Akun/i })).toBeTruthy();

    cleanup();
    renderShellWithRole("superadmin", "/?kategori=signage");
    expect(screen.queryByRole("navigation", { name: "Menu Portal DKM" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Navigasi Cepat Seluler" })).toBeNull();

    cleanup();
    renderShellWithRole("superadmin", "/signage/siaga");
    expect(screen.getByRole("navigation", { name: "Menu Portal DKM" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Navigasi Cepat Seluler" })).toBeTruthy();
  });

  it("shows superadmin all navigation groups including Pengurus DKM and Perangkat TV", () => {
    renderShellWithRole("superadmin");
    expect(screen.getAllByText("Masjid Royal Campaka").length).toBeGreaterThan(0);
    const sidebarNav = screen.getByRole("navigation", { name: "Menu Portal DKM" });
    expect(within(sidebarNav).getByRole("link", { name: "Pengurus DKM" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Perangkat TV" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Catat Transaksi" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Profil & Logo" })).toBeTruthy();

    const subNav = screen.getByRole("navigation", { name: "Submenu Signage TV" });
    expect(within(subNav).getByRole("link", { name: "Profil & Logo" })).toBeTruthy();
    expect(within(subNav).getByRole("link", { name: "Galeri Media" })).toBeTruthy();
  });

  it("allows manager both Signage TV and Kas Keuangan while hiding Administrasi", () => {
    renderShellWithRole("manager");
    expect(screen.getAllByText("Admin Signage & Kas").length).toBeGreaterThan(0);
    const sidebarNav = screen.getByRole("navigation", { name: "Menu Portal DKM" });
    expect(within(sidebarNav).getByRole("link", { name: "Profil & Logo" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Galeri Media" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Catat Transaksi" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Tampil Kas TV & Web" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Rekening & QRIS" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Informasi & Kontak" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Ringkasan SIMANSET+" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Daftar & Input Aset" })).toBeTruthy();
    expect(within(sidebarNav).queryByRole("link", { name: "Pengurus DKM" })).toBeNull();
    expect(within(sidebarNav).queryByRole("link", { name: "Perangkat TV" })).toBeNull();
  });

  it("restricts treasurer navigation to Kas Keuangan & SIMANSET+ with no Signage TV clutter", () => {
    renderShellWithRole("treasurer", "/kas/input");
    const sidebarNav = screen.getByRole("navigation", { name: "Menu Portal DKM" });
    expect(within(sidebarNav).getByRole("link", { name: "Catat Transaksi" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Tampil Kas TV & Web" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Rekening & QRIS" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Ringkasan SIMANSET+" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Daftar & Input Aset" })).toBeTruthy();
    expect(within(sidebarNav).queryByRole("link", { name: "Pengurus DKM" })).toBeNull();
    expect(within(sidebarNav).queryByRole("link", { name: "Profil & Logo" })).toBeNull();
    expect(within(sidebarNav).queryByRole("link", { name: "Informasi & Kontak" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Signage" })).toBeNull();

    const subNav = screen.getByRole("navigation", { name: "Submenu Kas Keuangan" });
    expect(within(subNav).getByRole("link", { name: "Ringkasan Pekan" })).toBeTruthy();
  });

  it("restricts content_admin navigation to Signage TV, Web Publik, and SIMANSET+", () => {
    renderShellWithRole("content_admin");
    const sidebarNav = screen.getByRole("navigation", { name: "Menu Portal DKM" });
    expect(within(sidebarNav).getByRole("link", { name: "Profil & Logo" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Galeri Media" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Informasi & Kontak" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Pengurus di Balik Masjid" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Ringkasan SIMANSET+" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Daftar & Input Aset" })).toBeTruthy();
    expect(within(sidebarNav).queryByRole("link", { name: "Catat Transaksi" })).toBeNull();
    expect(within(sidebarNav).queryByRole("link", { name: "Pengurus DKM" })).toBeNull();
  });

  it("supports granular checkbox permissions (e.g. SIMANSET+ and Web Publik only)", () => {
    renderShellWithRole("custom", "/aset/ringkasan", {
      signage: false,
      kas: false,
      web_public: true,
      aset: true,
      administrasi: false,
    });
    const sidebarNav = screen.getByRole("navigation", { name: "Menu Portal DKM" });
    expect(within(sidebarNav).getByRole("link", { name: "Ringkasan SIMANSET+" })).toBeTruthy();
    expect(within(sidebarNav).getByRole("link", { name: "Informasi & Kontak" })).toBeTruthy();
    expect(within(sidebarNav).queryByRole("link", { name: "Profil & Logo" })).toBeNull();
    expect(within(sidebarNav).queryByRole("link", { name: "Catat Transaksi" })).toBeNull();
    expect(within(sidebarNav).queryByRole("link", { name: "Pengurus DKM" })).toBeNull();
  });

  it("opens mobile dialog drawer from Lainnya button and closes on Escape key", () => {
    renderShellWithRole("superadmin");
    const moreBtn = screen.getByRole("button", { name: /Lainnya/i });
    expect(moreBtn.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(moreBtn);
    expect(moreBtn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "Tutup menu navigasi" })).toBeTruthy();

    const drawerDialog = document.getElementById("mobile-nav-drawer");
    expect(drawerDialog).toBeTruthy();
    fireEvent(drawerDialog!, new Event("cancel", { cancelable: true }));
    expect(moreBtn.getAttribute("aria-expanded")).toBe("false");
  });

  it("toggles SwitchControl aria-checked and visible text state", () => {
    const onChange = vi.fn();
    render(
      <SwitchControl id="sw-test" label="Tarhim Subuh" checked={false} onChange={onChange} />,
    );
    const sw = screen.getByRole("switch", { name: "Tarhim Subuh" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(sw.textContent).toContain("Nonaktif");

    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("automatically wires aria-describedby and aria-invalid from FormField to input", () => {
    render(
      <FormField id="f-test" label="Nama Masjid" hint="Minimal 3 karakter" error="Wajib diisi">
        <input id="f-test" type="text" />
      </FormField>,
    );
    const input = screen.getByLabelText("Nama Masjid");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("f-test-hint f-test-error");
  });

  it("maps Firebase errors to plain Indonesian and detects cancelled Google popup", () => {
    expect(isPopupCancelledError({ code: "auth/popup-closed-by-user" })).toBe(true);
    expect(toFriendlyError({ code: "auth/too-many-requests", message: "Firebase: Error (auth/too-many-requests)." })).toContain(
      "Terlalu banyak percobaan",
    );
    expect(toFriendlyError(new Error("PERMISSION_DENIED: Permission denied"))).toContain("tidak memiliki hak akses");
  });

  it("shows Kirim Email Verifikasi and Periksa Undangan Ulang when email is unverified", async () => {
    const sendVerificationMock = vi.fn().mockResolvedValue("Email terkirim.");
    useSessionStore.setState({
      authReady: true,
      user: { uid: "u-unverified", email: "maintainer@example.com", emailVerified: false } as never,
      memberships: [],
      activeMosqueId: null,
      activeRole: null,
      activeMemberFlag: false,
      mosqueData: null,
      mosqueLoading: false,
      sessionError: null,
      pendingInviteNotice:
        "Email Anda belum terverifikasi. Verifikasi email terlebih dahulu untuk mengklaim undangan DKM.",
      sendVerificationEmail: sendVerificationMock,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route index element={<h1>Halaman Beranda</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Belum Terhubung ke Masjid")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Periksa Undangan Ulang" })).toBeTruthy();
    const verifyBtn = screen.getByRole("button", { name: "Kirim Email Verifikasi" });
    expect(verifyBtn).toBeTruthy();
    fireEvent.click(verifyBtn);
    expect(sendVerificationMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Email terkirim.")).toBeTruthy();
  });

  it("steps values within bounds on NumberStepper, toggles Obsidian Night Mode, and renders Mihrab EmptyState & Skeleton", () => {
    const onStep = vi.fn();
    render(
      <NumberStepper
        id="step-test"
        value={2}
        min={-2}
        max={2}
        unit="hari"
        ariaLabelTarget="koreksi Hijriyah"
        onStep={onStep}
        inputProps={{ value: 2, onChange: () => undefined }}
      />,
    );
    const incBtn = screen.getByRole("button", { name: "Tambah koreksi Hijriyah" }) as HTMLButtonElement;
    const decBtn = screen.getByRole("button", { name: "Kurangi koreksi Hijriyah" }) as HTMLButtonElement;
    expect(incBtn.disabled).toBe(true);
    expect(decBtn.disabled).toBe(false);
    fireEvent.click(decBtn);
    expect(onStep).toHaveBeenCalledWith(1);

    cleanup();
    useThemeStore.getState().setTheme("light");
    render(<ThemeToggle />);
    const toggleBtn = screen.getByRole("button", { name: /tema malam/i });
    expect(toggleBtn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggleBtn);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: /tema siang/i }).getAttribute("aria-pressed")).toBe("true");
    cleanup();
    useThemeStore.getState().setTheme("light");
    const { container } = render(
      <>
        <EmptyState title="Kosong" description="Belum ada data." />
        <LoadingState variant="cards" label="Memuat ringkasan..." />
      </>,
    );
    expect(container.querySelector("svg")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Memuat ringkasan...");
  });

  it("toggles AnimatedDisclosure state and formats AnimatedNumber values", () => {
    render(
      <>
        <AnimatedDisclosure summary="Lihat panduan singkat">
          <p>Isi panduan lengkap.</p>
        </AnimatedDisclosure>
        <AnimatedNumber value={15100000} format={formatRupiah} />
      </>,
    );

    const disclosureBtn = screen.getByRole("button", { name: "Lihat panduan singkat" });
    expect(disclosureBtn.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Isi panduan lengkap.")).toBeNull();

    fireEvent.click(disclosureBtn);
    expect(disclosureBtn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Isi panduan lengkap.")).toBeTruthy();

    fireEvent.click(disclosureBtn);
    expect(disclosureBtn.getAttribute("aria-expanded")).toBe("false");

    expect(screen.getByText(/Rp\s*15\.100\.000/)).toBeTruthy();
  });
});
