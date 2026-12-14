import { describe, expect, it } from "vitest";
import {
  arePermissionsEqual,
  deriveCompatRole,
  EMPTY_PERMISSIONS,
  formatPermissionsSummary,
  FULL_PERMISSIONS,
  getEffectivePermissions,
  permissionsFromLegacyRole,
  resolveMemberPermissions,
} from "./permissions";

describe("granular permissions helpers", () => {
  it("resolves legacy roles accurately when permissions object is absent", () => {
    expect(permissionsFromLegacyRole("superadmin")).toEqual(FULL_PERMISSIONS);
    expect(permissionsFromLegacyRole("manager")).toEqual({
      signage: true,
      kas: true,
      web_public: true,
      aset: true,
      administrasi: false,
    });
    expect(permissionsFromLegacyRole("treasurer")).toEqual({
      signage: false,
      kas: true,
      web_public: false,
      aset: true,
      administrasi: false,
    });
    expect(permissionsFromLegacyRole("content_admin")).toEqual({
      signage: true,
      kas: false,
      web_public: true,
      aset: true,
      administrasi: false,
    });
    expect(permissionsFromLegacyRole("custom")).toEqual(EMPTY_PERMISSIONS);
  });

  it("prefers explicit granular permissions over legacy role", () => {
    const resolved = resolveMemberPermissions({
      role: "superadmin",
      permissions: {
        signage: false,
        kas: false,
        web_public: false,
        aset: true,
        administrasi: false,
      },
    });
    expect(resolved).toEqual({
      signage: false,
      kas: false,
      web_public: false,
      aset: true,
      administrasi: false,
    });
  });

  it("derives compatible legacy role or custom for mixed checkboxes", () => {
    expect(deriveCompatRole(FULL_PERMISSIONS)).toBe("superadmin");
    expect(
      deriveCompatRole({
        signage: true,
        kas: true,
        web_public: true,
        aset: true,
        administrasi: false,
      }),
    ).toBe("manager");
    expect(
      deriveCompatRole({
        signage: false,
        kas: false,
        web_public: false,
        aset: true,
        administrasi: false,
      }),
    ).toBe("custom");
  });

  it("formats summaries and checks equality cleanly", () => {
    expect(formatPermissionsSummary(FULL_PERMISSIONS)).toBe("Superadmin (Akses Penuh)");
    expect(
      formatPermissionsSummary({
        signage: false,
        kas: true,
        web_public: false,
        aset: true,
        administrasi: false,
      }),
    ).toBe("Kas Keuangan, SIMANSET+");
    expect(formatPermissionsSummary(EMPTY_PERMISSIONS)).toBe("Belum ada akses");

    expect(getEffectivePermissions(null, "treasurer")?.kas).toBe(true);
    expect(arePermissionsEqual(FULL_PERMISSIONS, { ...FULL_PERMISSIONS })).toBe(true);
    expect(arePermissionsEqual(FULL_PERMISSIONS, EMPTY_PERMISSIONS)).toBe(false);
  });
});
