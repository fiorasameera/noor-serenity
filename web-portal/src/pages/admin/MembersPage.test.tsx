import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSessionStore } from "../../store/useSessionStore";
import type { MosqueData } from "../../types/mosque";
import { MembersPage } from "./MembersPage";

const mockMembersSnap = vi.hoisted(() => ({
  members: {
    "sa-uid-1": {
      role: "superadmin",
      email: "ketua@example.com",
      displayName: "Ketua DKM",
      active: true,
    },
    "custom-uid-2": {
      role: "custom",
      permissions: {
        signage: false,
        kas: false,
        web_public: false,
        aset: true,
        administrasi: false,
      },
      email: "sarpras@example.com",
      displayName: "Koordinator Sarpras",
      active: true,
    },
  },
  invites: {},
}));

vi.mock("firebase/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/database")>();
  return {
    ...actual,
    ref: vi.fn((_db, path: string) => ({ path })),
    get: vi.fn(async (target: { path: string }) => {
      if (target.path.startsWith("members/")) {
        return { exists: () => true, val: () => mockMembersSnap.members };
      }
      return { exists: () => false, val: () => null };
    }),
    update: vi.fn(async () => undefined),
  };
});

const MOCK_MOSQUE: MosqueData = {
  meta: { syncVersion: 1, lastUpdated: 1794905000000 },
  config: {
    name: "Masjid Jami Royal Campaka",
    address: "Perumnas Royal Campaka",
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

function setupSuperadmin() {
  useSessionStore.setState({
    authReady: true,
    user: { uid: "sa-uid-1", email: "ketua@example.com", emailVerified: true } as never,
    memberships: [
      {
        mosqueId: "Masjid-royal-campaka",
        mosqueName: "Masjid Jami Royal Campaka",
        role: "superadmin",
        permissions: {
          signage: true,
          kas: true,
          web_public: true,
          aset: true,
          administrasi: true,
        },
        active: true,
      },
    ],
    activeMosqueId: "Masjid-royal-campaka",
    activeRole: "superadmin",
    activePermissions: {
      signage: true,
      kas: true,
      web_public: true,
      aset: true,
      administrasi: true,
    },
    activeMemberFlag: true,
    mosqueData: MOCK_MOSQUE,
    mosqueLoading: false,
    sessionError: null,
    pendingInviteNotice: null,
  });
}

afterEach(() => {
  cleanup();
});

describe("MembersPage checkbox-based authorization", () => {
  it("uses 5 checkboxes instead of role dropdowns, validates minimum 1 selection, and locks self administrasi", async () => {
    setupSuperadmin();
    render(
      <MemoryRouter initialEntries={["/pengurus"]}>
        <MembersPage />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("combobox")).toBeNull();

    // Invite section checkboxes & quick select all / clear
    const clearBtn = screen.getByRole("button", { name: /Kosongkan/i });
    fireEvent.click(clearBtn);
    fireEvent.change(screen.getByLabelText("Alamat Email Pengurus"), {
      target: { value: "baru@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Buat Undangan Pengurus/i }));
    expect(
      screen.getByText(/Centang minimal 1 hak akses menu untuk pengurus yang diundang/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Pilih Semua/i }));
    const invCheckboxAdmin = document.getElementById("inv-perm-administrasi") as HTMLInputElement;
    expect(invCheckboxAdmin.checked).toBe(true);

    // Wait for member list to load
    await waitFor(() => {
      expect(screen.getByText("Koordinator Sarpras")).toBeTruthy();
    });

    // Self administrasi checkbox is locked
    const selfAdminCheckbox = document.getElementById(
      "member-sa-uid-1-administrasi",
    ) as HTMLInputElement;
    expect(selfAdminCheckbox.disabled).toBe(true);
    expect(selfAdminCheckbox.checked).toBe(true);

    // Granular member shows only SIMANSET+ checked initially, and toggling reveals Simpan Hak Akses
    const sarprasKas = document.getElementById("member-custom-uid-2-kas") as HTMLInputElement;
    const sarprasAset = document.getElementById("member-custom-uid-2-aset") as HTMLInputElement;
    expect(sarprasAset.checked).toBe(true);
    expect(sarprasKas.checked).toBe(false);

    fireEvent.click(sarprasKas);
    expect(sarprasKas.checked).toBe(true);
    expect(screen.getByRole("button", { name: "Simpan Hak Akses" })).toBeTruthy();

    // Confirm dialog opens when clicking Simpan Hak Akses
    fireEvent.click(screen.getByRole("button", { name: "Simpan Hak Akses" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Simpan Perubahan Hak Akses?")).toBeTruthy();
  });
});
