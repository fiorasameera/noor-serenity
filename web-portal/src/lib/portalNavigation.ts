import {
  Barcode,
  Boxes,
  Building2,
  CalendarClock,
  FileImage,
  FileSpreadsheet,
  Globe,
  Home,
  Images,
  Landmark,
  LayoutGrid,
  ListChecks,
  MessageSquareQuote,
  MonitorSmartphone,
  Moon,
  Package,
  PhoneCall,
  PlusCircle,
  QrCode,
  ReceiptText,
  ScrollText,
  ShieldCheck,
  Tv,
  Users,
  UsersRound,
  Volume2,
  WalletCards,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import type { MemberPermissions, MemberRole, PermissionKey } from "../types/mosque";
import { permissionsFromLegacyRole } from "./permissions";

export type CategoryId = "signage" | "kas" | "web_public" | "aset" | "administrasi";

export interface NavItem {
  to: string;
  label: string;
  pageTitle: string;
  description: string;
  roles: MemberRole[];
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

export interface NavGroup {
  id: CategoryId | "overview";
  heading: string;
  shortTitle: string;
  description: string;
  accentTone: "emerald" | "gold" | "sage";
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    heading: "Ringkasan",
    shortTitle: "Beranda DKM",
    description: "Ringkasan kondisi masjid hari ini dan pintasan tugas pengurus.",
    accentTone: "sage",
    icon: Home,
    items: [
      {
        to: "/",
        label: "Beranda DKM",
        pageTitle: "Beranda DKM",
        description: "Lihat jadwal sholat hari ini, hal yang perlu diperhatikan, dan pintasan cepat.",
        roles: ["superadmin", "manager", "treasurer", "content_admin"],
        icon: Home,
      },
    ],
  },
  {
    id: "signage",
    heading: "Signage TV",
    shortTitle: "Signage TV",
    description:
      "Atur tampilan layar TV masjid, jadwal sholat, audio tarhim, mutiara hadits, teks berjalan, petugas Jumat, dan galeri media.",
    accentTone: "emerald",
    icon: Tv,
    items: [
      {
        to: "/signage/profil",
        label: "Profil & Logo",
        pageTitle: "Profil & Logo Masjid",
        description: "Ubah nama, alamat, logo resmi masjid, dan lokasi jadwal sholat.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: Building2,
      },
      {
        to: "/signage/jadwal",
        label: "Jadwal & Durasi",
        pageTitle: "Jadwal Sholat & Durasi Fase",
        description: "Sesuaikan koreksi menit sholat, tanggal Hijriyah, dan durasi fase ibadah.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: CalendarClock,
      },
      {
        to: "/signage/audio",
        label: "Suara & Tarhim",
        pageTitle: "Suara & Tarhim",
        description: "Aktifkan lantunan Tarhim dan nada beep penanda waktu sholat.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: Volume2,
      },
      {
        to: "/signage/siaga",
        label: "Siaga Malam",
        pageTitle: "Siaga Malam Layar TV",
        description: "Jadwalkan layar redup hemat daya dan anti-burn-in di malam hari.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: Moon,
      },
      {
        to: "/signage/mutiara",
        label: "Mutiara & Hadits",
        pageTitle: "Mutiara & Hadits",
        description: "Kelola kutipan hadits dan nasihat adab pada slide utama TV.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: MessageSquareQuote,
      },
      {
        to: "/signage/running-text",
        label: "Teks Berjalan",
        pageTitle: "Teks Berjalan",
        description: "Tulis dan urutkan pengumuman berjalan di bagian bawah layar TV.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: ScrollText,
      },
      {
        to: "/signage/petugas-jumat",
        label: "Petugas Jumat",
        pageTitle: "Petugas Sholat Jumat",
        description: "Tetapkan Khatib, Imam, dan Muadzin untuk Sholat Jumat.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: ListChecks,
      },
      {
        to: "/signage/media",
        label: "Galeri Media",
        pageTitle: "Galeri Media Poster & Video",
        description: "Unggah poster kajian dan video kegiatan untuk ditayangkan di layar TV.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: Images,
      },
    ],
  },
  {
    id: "kas",
    heading: "Kas Keuangan",
    shortTitle: "Kas Keuangan",
    description:
      "Catat pemasukan dan pengeluaran kas masjid, cek riwayat mutasi, pantau ringkasan mingguan, atur tampil di TV, dan ekspor laporan.",
    accentTone: "gold",
    icon: WalletCards,
    items: [
      {
        to: "/kas/input",
        label: "Catat Transaksi",
        pageTitle: "Catat Transaksi Kas",
        description: "Input infaq masuk atau pengeluaran operasional secara cepat.",
        roles: ["superadmin", "manager", "treasurer"],
        icon: PlusCircle,
      },
      {
        to: "/kas/riwayat",
        label: "Riwayat Mutasi",
        pageTitle: "Riwayat Mutasi Kas",
        description: "Cari, saring per bulan, koreksi, dan audit seluruh catatan kas.",
        roles: ["superadmin", "manager", "treasurer"],
        icon: ReceiptText,
      },
      {
        to: "/kas/ringkasan",
        label: "Ringkasan Pekan",
        pageTitle: "Ringkasan Kas Mingguan",
        description: "Pantau saldo awal, pemasukan, pengeluaran, dan saldo akhir per pekan.",
        roles: ["superadmin", "manager", "treasurer"],
        icon: Landmark,
      },
      {
        to: "/kas/ekspor",
        label: "Ekspor PNG",
        pageTitle: "Ekspor Laporan Kas PNG",
        description: "Buat gambar laporan kas siap kirim ke grup WhatsApp jamaah.",
        roles: ["superadmin", "manager", "treasurer"],
        icon: FileImage,
      },
      {
        to: "/kas/rekening-qris",
        label: "Rekening & QRIS",
        pageTitle: "Rekening & QRIS Masjid",
        description: "Atur Rekening Utama, QRIS Utama, Rekening BAZNAS, dan QRIS BAZNAS untuk Web Publik.",
        roles: ["superadmin", "manager", "treasurer"],
        icon: QrCode,
      },
      {
        to: "/kas/tampil-tv",
        label: "Tampil Kas TV & Web",
        pageTitle: "Tampil Kas TV & Web",
        description: "Atur penayangan slide kas di TV, Web Publik, dan siklus tutup buku mingguan.",
        roles: ["superadmin", "manager", "treasurer"],
        icon: Tv,
      },
    ],
  },
  {
    id: "web_public",
    heading: "Web Publik",
    shortTitle: "Web Publik",
    description:
      "Kelola informasi kontak resmi masjid (WhatsApp, Email, Instagram) serta susunan Pengurus di Balik Masjid untuk halaman web publik.",
    accentTone: "emerald",
    icon: Globe,
    items: [
      {
        to: "/web/informasi-kontak",
        label: "Informasi & Kontak",
        pageTitle: "Informasi & Kontak Masjid",
        description: "Atur nomor WhatsApp Sekretariat, Email resmi, Instagram, jam layanan, dan alamat lengkap.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: PhoneCall,
      },
      {
        to: "/web/pengurus-masjid",
        label: "Pengurus di Balik Masjid",
        pageTitle: "Pengurus di Balik Masjid",
        description: "Tambah, ubah, unggah foto profil, atau kurangi susunan Pengurus DKM untuk Web Publik.",
        roles: ["superadmin", "manager", "content_admin"],
        icon: UsersRound,
      },
    ],
  },
  {
    id: "aset",
    heading: "SIMANSET+",
    shortTitle: "SIMANSET+",
    description:
      "Sistem Manajemen Aset Masjid — inventaris 9 kelompok, nomor aset 8 digit, penyusutan garis lurus, stiker barcode, tindakan 3P, dan laporan.",
    accentTone: "gold",
    icon: Package,
    items: [
      {
        to: "/aset/ringkasan",
        label: "Ringkasan SIMANSET+",
        pageTitle: "Ringkasan SIMANSET+",
        description: "Pantau total nilai buku aset, summary 9 kelompok, progres stiker, dan antrean 3P.",
        roles: ["superadmin", "manager", "content_admin", "treasurer"],
        icon: LayoutGrid,
      },
      {
        to: "/aset/inventaris",
        label: "Daftar & Input Aset",
        pageTitle: "Daftar & Input Aset (SIMANSET+)",
        description: "Catat 11 data identitas aset, penomoran otomatis 8 digit, penyusutan, dan update berkala.",
        roles: ["superadmin", "manager", "content_admin", "treasurer"],
        icon: Boxes,
      },
      {
        to: "/aset/stiker-barcode",
        label: "Stiker Barcode",
        pageTitle: "Verifikasi & Stiker Barcode",
        description: "Cetak stiker barcode Code 128 dan catat verifikasi penempelan fisik aset.",
        roles: ["superadmin", "manager", "content_admin", "treasurer"],
        icon: Barcode,
      },
      {
        to: "/aset/tindakan-3p",
        label: "Perawatan & 3P",
        pageTitle: "Pengelolaan Kondisi 3P",
        description: "Catat tindakan Perawatan, Perbaikan, dan Penghapusan aset berdasarkan kondisi.",
        roles: ["superadmin", "manager", "content_admin", "treasurer"],
        icon: Wrench,
      },
      {
        to: "/aset/ekspor",
        label: "Laporan & Ekspor",
        pageTitle: "Laporan & Ekspor SIMANSET+",
        description: "Unduh infografis PNG 4:5, spreadsheet CSV Excel, atau cetak laporan PDF resmi.",
        roles: ["superadmin", "manager", "content_admin", "treasurer"],
        icon: FileSpreadsheet,
      },
    ],
  },
  {
    id: "administrasi",
    heading: "Administrasi",
    shortTitle: "Administrasi",
    description:
      "Undang pengurus DKM baru, kelola hak akses peran, tautkan perangkat Android TV, dan ubah PIN admin lokal TV.",
    accentTone: "sage",
    icon: ShieldCheck,
    items: [
      {
        to: "/pengurus",
        label: "Pengurus DKM",
        pageTitle: "Pengurus DKM",
        description: "Kelola undangan pengurus, ubah peran akses, atau nonaktifkan akun.",
        roles: ["superadmin"],
        icon: Users,
      },
      {
        to: "/perangkat",
        label: "Perangkat TV",
        pageTitle: "Perangkat TV & PIN Admin",
        description: "Tautkan Android TV dengan kode 6 digit, pantau kondisi TV, dan ubah PIN TV.",
        roles: ["superadmin"],
        icon: MonitorSmartphone,
      },
    ],
  },
];

export function getVisibleGroupsForPermissions(permissions: MemberPermissions | null) {
  if (!permissions) return [];
  return NAV_GROUPS.filter((group) => {
    if (group.id === "overview") return true;
    return Boolean(permissions[group.id as PermissionKey]);
  });
}

export function getVisibleGroupsForRole(role: MemberRole | null) {
  return getVisibleGroupsForPermissions(role ? permissionsFromLegacyRole(role) : null);
}

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function getBreadcrumbsForPath(pathname: string): BreadcrumbItem[] {
  const normalized = pathname === "/signage/kas-tv" ? "/kas/tampil-tv" : pathname;
  for (const group of NAV_GROUPS) {
    const match = group.items.find((item) => item.to === normalized);
    if (match) {
      if (group.id === "overview") {
        return [{ label: "Beranda" }];
      }
      return [
        { label: "Beranda", to: "/" },
        { label: group.shortTitle, to: `/?kategori=${group.id}` },
        { label: match.label },
      ];
    }
  }
  return [{ label: "Beranda", to: "/" }];
}

export function getPageTitleForPath(pathname: string): string {
  const normalized = pathname === "/signage/kas-tv" ? "/kas/tampil-tv" : pathname;
  for (const group of NAV_GROUPS) {
    const match = group.items.find((item) => item.to === normalized);
    if (match) return match.pageTitle;
  }
  return "Portal DKM";
}

export function getActiveGroupForPath(
  pathname: string,
  role: MemberRole | null,
  permissions?: MemberPermissions | null,
): NavGroup | null {
  const normalized = pathname === "/signage/kas-tv" ? "/kas/tampil-tv" : pathname;
  const effectivePerms = permissions ?? (role ? permissionsFromLegacyRole(role) : null);
  const visibleGroups = getVisibleGroupsForPermissions(effectivePerms).filter(
    (g) => g.id !== "overview",
  );
  for (const group of visibleGroups) {
    if (group.items.some((item) => item.to === normalized)) {
      return group;
    }
  }
  return null;
}
