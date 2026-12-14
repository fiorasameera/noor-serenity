export interface SocialServiceItem {
  id: string;
  title: string;
  tag: string;
  description: string;
  contactLabel: string;
  whatsappNumber: string;
}

export interface BorrowableAsset {
  id: string;
  name: string;
  availableUnits: string;
  maxDays: number;
  conditionNote: string;
}

export interface RegistrationOption {
  id: string;
  title: string;
  schedule: string;
  targetGroup: string;
}

export const SOCIAL_ZIS_SERVICES: SocialServiceItem[] = [
  {
    id: "srv-ziswaf",
    title: "Layanan Zakat, Infak, Sedekah & Wakaf (ZISWAF)",
    tag: "UPZ BAZNAS Resmi",
    description:
      "Penjemputan maupun konsultasi penghitungan zakat maal, wakaf sarana produktif, serta penyaluran infak terikat untuk beasiswa dan dhuafa.",
    contactLabel: "Konsultasi UPZ",
    whatsappNumber: "6281234567890",
  },
  {
    id: "srv-santunan",
    title: "Santunan Yatim, Dhuafa & Bantuan Musibah",
    tag: "Bidang Sosial DKM",
    description:
      "Program santunan rutin anak yatim lingkungan Royal Campaka, bantuan biaya berobat warga kurang mampu, dan tanggap darurat kebencanaan.",
    contactLabel: "Ajukan Rekomendasi Warga",
    whatsappNumber: "6281234567890",
  },
];

export const BORROWABLE_ASSETS: BorrowableAsset[] = [
  {
    id: "br-tenda",
    name: "Tenda Lipat 3×3m (Warna Putih-Hijau)",
    availableUnits: "6 Unit Tersedia",
    maxDays: 3,
    conditionNote: "Gratis bagi warga Royal Campaka untuk hajat/kegiatan sosial",
  },
  {
    id: "br-kursi",
    name: "Kursi Lipat Stainless",
    availableUnits: "150 Unit (Minimal pinjam 10)",
    maxDays: 3,
    conditionNote: "Wajib dikembalikan dalam keadaan bersih & terhitung",
  },
  {
    id: "br-sound",
    name: "Sound System Portable & 2 Mic Wireless",
    availableUnits: "2 Set",
    maxDays: 2,
    conditionNote: "Baterai terisi penuh, dilengkapi kabel AUX & tripod",
  },
  {
    id: "br-meja",
    name: "Meja Lipat Serbaguna",
    availableUnits: "12 Unit",
    maxDays: 3,
    conditionNote: "Cocok untuk pengajian blok, arisan warga, & acara keluarga",
  },
  {
    id: "br-proyektor",
    name: "Proyektor LCD & Layar Tripod",
    availableUnits: "1 Set",
    maxDays: 2,
    conditionNote: "Khusus kegiatan edukasi, rapat warga, atau majelis taklim",
  },
];

export const BORROWING_STEPS = [
  {
    step: "01",
    title: "Pilih Aset & Cek Ketersediaan",
    detail: "Tentukan jenis perlengkapan, jumlah, serta tanggal penggunaan melalui form daring.",
  },
  {
    step: "02",
    title: "Konfirmasi Sekretariat DKM",
    detail: "Sistem meneruskan ringkasan pengajuan Anda ke WhatsApp Sekretariat / Bidang Sarpras.",
  },
  {
    step: "03",
    title: "Serah Terima di Gudang Masjid",
    detail: "Pengambilan dan pengembalian dilakukan di ruang sekretariat dengan KTP/identitas warga.",
  },
];

export const REGISTRATION_PROGRAMS: RegistrationOption[] = [
  {
    id: "reg-tpa",
    title: "Pendaftaran Santri Baru TPA Al Uswah",
    schedule: "Senin – Jumat, 15:45 WIB",
    targetGroup: "Anak usia 5 – 13 tahun",
  },
  {
    id: "reg-upz",
    title: "Relawan & Sahabat UPZ BAZNAS",
    schedule: "Setiap Hari • Layanan ZISWAF 08:00 – 17:00 WIB",
    targetGroup: "Muzakki, Relawan & Warga Royal Campaka",
  },
  {
    id: "reg-kajian",
    title: "Pendaftaran Kajian Khusus & Pelatihan Upskilling",
    schedule: "Akhir Pekan / Sesuai Jadwal Kelas",
    targetGroup: "Jamaah Dewasa, Pasangan, & Pelaku UMKM",
  },
  {
    id: "reg-relawan",
    title: "Relawan Masjid, Rema & Panitia PHBI/Qurban",
    schedule: "Fleksibel Sesuai Kepanitiaan",
    targetGroup: "Pemuda, Mahasiswa & Warga Royal Campaka",
  },
];

export const LOCATION_CONTACT = {
  mosqueName: "Masjid Jami Royal Campaka",
  addressLine1: "Kawasan Perumahan Royal Campaka Blok Utama",
  addressLine2: "Kec. Campaka, Kab. Purwakarta, Jawa Barat 41181",
  secretariatHours: "Senin – Ahad • 08:00 – 17:00 WIB",
  phoneDisplay: "+62 812-3456-7890",
  whatsappNumber: "6281234567890",
  email: "dkm@masjidroyalcampaka.or.id",
  instagramHandle: "@masjidroyalcampaka",
  instagramUrl: "https://instagram.com/masjidroyalcampaka",
  googleMapsUrl: "https://maps.google.com/?q=-6.5112686,107.4869666",
  mapEmbedUrl:
    "https://www.openstreetmap.org/export/embed.html?bbox=107.4719666%2C-6.5212686%2C107.5019666%2C-6.5012686&layer=mapnik&marker=-6.5112686%2C107.4869666",
};
