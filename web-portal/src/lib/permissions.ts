import type { MemberPermissions, MemberRole, PermissionKey } from "../types/mosque";

export const ALL_PERMISSION_KEYS: readonly PermissionKey[] = [
  "signage",
  "kas",
  "web_public",
  "aset",
  "administrasi",
] as const;

export interface PermissionOptionMeta {
  key: PermissionKey;
  label: string;
  shortLabel: string;
  description: string;
}

export const PERMISSION_OPTIONS: readonly PermissionOptionMeta[] = [
  {
    key: "signage",
    label: "Signage TV",
    shortLabel: "Signage TV",
    description: "Profil & Logo, Jadwal Sholat, Audio, Siaga Malam, Mutiara, Teks Berjalan, Petugas Jumat, Galeri Media.",
  },
  {
    key: "kas",
    label: "Kas Keuangan",
    shortLabel: "Kas Keuangan",
    description: "Catat Transaksi, Riwayat Mutasi, Ringkasan Pekan, Ekspor PNG, Rekening & QRIS, Tampil Kas TV & Web.",
  },
  {
    key: "web_public",
    label: "Web Publik",
    shortLabel: "Web Publik",
    description: "Informasi & Kontak Masjid serta susunan Pengurus di Balik Masjid.",
  },
  {
    key: "aset",
    label: "SIMANSET+ (Aset)",
    shortLabel: "SIMANSET+",
    description: "Ringkasan SIMANSET+, Daftar & Input Aset, Stiker Barcode, Perawatan & 3P, Laporan & Ekspor.",
  },
  {
    key: "administrasi",
    label: "Administrasi",
    shortLabel: "Administrasi",
    description: "Pengurus DKM, Hak Akses, Perangkat TV & PIN Admin lokal TV.",
  },
] as const;

export const EMPTY_PERMISSIONS: MemberPermissions = {
  signage: false,
  kas: false,
  web_public: false,
  aset: false,
  administrasi: false,
};

export const FULL_PERMISSIONS: MemberPermissions = {
  signage: true,
  kas: true,
  web_public: true,
  aset: true,
  administrasi: true,
};

export function permissionsFromLegacyRole(role?: MemberRole | null): MemberPermissions {
  switch (role) {
    case "superadmin":
      return { ...FULL_PERMISSIONS };
    case "manager":
      return {
        signage: true,
        kas: true,
        web_public: true,
        aset: true,
        administrasi: false,
      };
    case "treasurer":
      return {
        signage: false,
        kas: true,
        web_public: false,
        aset: true,
        administrasi: false,
      };
    case "content_admin":
      return {
        signage: true,
        kas: false,
        web_public: true,
        aset: true,
        administrasi: false,
      };
    default:
      return { ...EMPTY_PERMISSIONS };
  }
}

export function resolveMemberPermissions(
  record?: { role?: MemberRole | null; permissions?: Partial<MemberPermissions> | null } | null,
): MemberPermissions {
  if (record?.permissions && typeof record.permissions === "object") {
    return {
      signage: Boolean(record.permissions.signage),
      kas: Boolean(record.permissions.kas),
      web_public: Boolean(record.permissions.web_public),
      aset: Boolean(record.permissions.aset),
      administrasi: Boolean(record.permissions.administrasi),
    };
  }
  return permissionsFromLegacyRole(record?.role);
}

export function getEffectivePermissions(
  activePermissions: MemberPermissions | null | undefined,
  activeRole: MemberRole | null | undefined,
): MemberPermissions | null {
  if (activePermissions) return activePermissions;
  if (activeRole) return permissionsFromLegacyRole(activeRole);
  return null;
}

export function deriveCompatRole(perms: MemberPermissions): MemberRole {
  if (ALL_PERMISSION_KEYS.every((k) => perms[k])) {
    return "superadmin";
  }
  if (perms.signage && perms.kas && perms.web_public && perms.aset && !perms.administrasi) {
    return "manager";
  }
  if (!perms.signage && perms.kas && !perms.web_public && perms.aset && !perms.administrasi) {
    return "treasurer";
  }
  if (perms.signage && !perms.kas && perms.web_public && perms.aset && !perms.administrasi) {
    return "content_admin";
  }
  return "custom";
}

export function hasAnyPermission(perms: MemberPermissions | null | undefined): boolean {
  if (!perms) return false;
  return ALL_PERMISSION_KEYS.some((k) => perms[k]);
}

export function isFullSuperadmin(perms: MemberPermissions | null | undefined): boolean {
  if (!perms) return false;
  return ALL_PERMISSION_KEYS.every((k) => perms[k]);
}

export function formatPermissionsSummary(
  perms: MemberPermissions | null | undefined,
  fallbackRole?: MemberRole | null,
): string {
  const effective = getEffectivePermissions(perms, fallbackRole);
  if (!effective || !hasAnyPermission(effective)) {
    return "Belum ada akses";
  }
  if (isFullSuperadmin(effective)) {
    return "Superadmin (Akses Penuh)";
  }
  const activeLabels = PERMISSION_OPTIONS.filter((opt) => effective[opt.key]).map(
    (opt) => opt.shortLabel,
  );
  return activeLabels.join(", ");
}

export function arePermissionsEqual(a: MemberPermissions, b: MemberPermissions): boolean {
  return ALL_PERMISSION_KEYS.every((k) => Boolean(a[k]) === Boolean(b[k]));
}
