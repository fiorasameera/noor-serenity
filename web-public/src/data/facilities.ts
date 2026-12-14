export interface FacilityItem {
  id: string;
  index: string;
  name: string;
  subtitle: string;
  image: string;
  capacityOrSize: string;
  hours: string;
  description: string;
  highlights: string[];
}

export const MOSQUE_FACILITIES: FacilityItem[] = [
  {
    id: "ruang-utama",
    index: "01",
    name: "Ruang Sholat Utama",
    subtitle: "Kekhusyukan dalam Arsitektur Terbuka",
    image: "/images/fasilitas-ruang-utama.png",
    capacityOrSize: "750 Jamaah (Lantai 1 & Mezzanine)",
    hours: "Buka 24 Jam untuk Ibadah",
    description:
      "Dirancang dengan kisi mashrabiya tinggi agar cahaya alami dan sirkulasi udara Purwakarta yang sejuk mengalir lembut, dilengkapi karpet sajadah tebal, penyejuk ruangan, dan tata suara akustik jernih.",
    highlights: ["Akses Ramah Lansia & Kursi Roda", "Sistem Audio Array Jernih", "Ruang Sholat Akhwat Terpisah"],
  },
  {
    id: "tempat-wudhu",
    index: "02",
    name: "Tempat Wudhu Berbatu Alam",
    subtitle: "Bersih, Kering & Terjaga Privasi",
    image: "/images/fasilitas-wudhu-taman.png",
    capacityOrSize: "38 Keran Ikhwan & Akhwat Terpisah",
    hours: "03:30 – 22:00 WIB",
    description:
      "Area wudhu modern dengan lantai batu andesit anti-slip, aliran air jernih bertekanan stabil, serta pemisahan penuh antara area ikhwan dan akhwat beserta toilet ramah difabel.",
    highlights: ["Lantai Batu Anti-Slip", "Toilet Khusus Lansia/Difabel", "Cermin & Tempat Gantung Rapi"],
  },
  {
    id: "sekretariat",
    index: "03",
    name: "Ruang Sekretariat & Layanan",
    subtitle: "Pusat Informasi & Administrasi Umat",
    image: "/images/fasilitas-eksterior-parkir.png",
    capacityOrSize: "Ruang Kerja DKM, UPZ & Konsultasi",
    hours: "08:00 – 17:00 WIB (Senin–Ahad)",
    description:
      "Paviliun kaca di sisi serambi depan yang melayani konsultasi ZISWAF, penerimaan berkas peminjaman aset jamaah, pendaftaran TPA Al Uswah, dan pusat koordinasi pengurus DKM.",
    highlights: ["Meja Layanan Warga & UPZ", "Ruang Rapat Pengurus", "Pusat Arsip & Dokumentasi"],
  },
  {
    id: "perpustakaan",
    index: "04",
    name: "Perpustakaan Masjid",
    subtitle: "Oase Literasi & Bedah Buku",
    image: "/images/fasilitas-perpustakaan.png",
    capacityOrSize: "1.450+ Koleksi Buku & Ruang Baca Tenang",
    hours: "08:00 – 20:30 WIB",
    description:
      "Dilengkapi rak kayu jati hangat dengan koleksi tafsir, hadits, sirah nabawiyah, fikih muamalah, buku parenting Islami, serta pojok baca anak yang nyaman untuk keluarga.",
    highlights: ["1.450+ Judul Terkurasi", "Pojok Baca Anak TPA", "Wi-Fi Edukasi & Meja Diskusi"],
  },
  {
    id: "taman-refleksi",
    index: "05",
    name: "Taman & Kolam Refleksi",
    subtitle: "Kesejukan Alami di Pelataran",
    image: "/images/fasilitas-wudhu-taman.png",
    capacityOrSize: "Area Terbuka Hijau 420 m²",
    hours: "Terbuka Sepanjang Hari",
    description:
      "Taman asri yang ditanami pohon kamboja, zaitun hias, dan tanaman peneduh lengkap dengan gemericik kolam refleksi yang menenangkan sebelum memasuki ruang ibadah.",
    highlights: ["Area Duduk Keluarga", "Pencahayaan Taman Hangat Malam Hari", "Ramah Anak & Aman"],
  },
  {
    id: "area-parkir",
    index: "06",
    name: "Area Parkir Luas & Tertata",
    subtitle: "Aman, Teduh & Terawasi CCTV",
    image: "/images/fasilitas-eksterior-parkir.png",
    capacityOrSize: "45 Mobil & 140 Sepeda Motor",
    hours: "24 Jam • Keamanan & CCTV Aktif",
    description:
      "Pelataran parkir berpaving rapi dengan jalur keluar-masuk terpisah untuk kelancaran arus jamaah saat Sholat Jumat, kajian akbar, dan hari raya.",
    highlights: ["Jalur Keluar-Masuk Terpisah", "Kanopi Parkir Sepeda & Motor", "Petugas Keamanan Ramah"],
  },
  {
    id: "gudang-inventaris",
    index: "07",
    name: "Gudang Inventaris & Logistik",
    subtitle: "Penopang Operasional & Pinjaman Warga",
    image: "/images/fasilitas-eksterior-parkir.png",
    capacityOrSize: "Ruang Penyimpanan Terklasifikasi",
    hours: "Akses Melalui Petugas Sarpras",
    description:
      "Tempat penyimpanan terstandar bagi tenda lipat, ratusan kursi jamaah, sound system portable, perlengkapan qurban, hingga logistik kerja bakti yang siap dipinjamkan untuk kemaslahatan warga.",
    highlights: ["Sistem Label & Kode Inventaris", "Perawatan Rutin Bulanan", "Siap Pinjam untuk Hajat Warga"],
  },
];
