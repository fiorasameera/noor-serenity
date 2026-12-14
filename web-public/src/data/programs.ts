export interface MosqueUnit {
  id: string;
  name: string;
  displayName: string;
  shortTag: string;
  tagline: string;
  description: string;
  schedule: string;
  stats: string;
  highlights: string[];
  image: string;
}

export interface KajianItem {
  id: string;
  day: string;
  time: string;
  title: string;
  speaker: string;
  category: "Kajian Rutin" | "Pelatihan" | "Upskilling";
  audience: string;
}

export interface FridayScheduleItem {
  week: string;
  date: string;
  khatib: string;
  theme: string;
  imam: string;
  muadzin: string;
}

export interface DailyImamItem {
  prayer: string;
  primaryImam: string;
  backupImam: string;
}

export interface AnnualAgendaItem {
  id: string;
  season: "Ramadhan" | "PHBI" | "Idul Adha";
  title: string;
  timing: string;
  description: string;
  coordinator: string;
}

export const MOSQUE_UNITS: MosqueUnit[] = [
  {
    id: "tpa-al-uswah",
    name: "TPA Al Uswah",
    displayName: "TPA AL USWAH",
    shortTag: "Pendidikan Al-Qur'an",
    tagline: "Membentuk generasi Qur'ani sejak usia dini",
    description:
      "Taman Pendidikan Al-Qur'an resmi di bawah Bidang Pendidikan DKM dengan kurikulum tahsin metode Tilawati/Ummi, hafalan juz 30, adab harian, serta praktik ibadah bagi anak usia 5–13 tahun.",
    schedule: "Senin – Jumat • 15:45 – 17:15 WIB",
    stats: "148 Santri Aktif • 9 Asatidz Pembimbing",
    highlights: ["Kelas Iqra & Al-Qur'an Bertingkat", "Program Wisuda Tahfidz Juz 30", "Laporan Perkembangan Orang Tua"],
    image: "/images/program-kajian-tpa.png",
  },
  {
    id: "upz-baznas",
    name: "Unit Pengumpul Zakat (UPZ) BAZNAS",
    displayName: "UPZ BAZNAS",
    shortTag: "Filantropi Resmi",
    tagline: "Menghimpun amanah, menyalurkan tepat sasaran",
    description:
      "Mitra resmi BAZNAS Kabupaten Purwakarta yang melayani penghitungan, penerimaan, dan penyaluran Zakat Maal, Zakat Fitrah, Infak, dan Sedekah secara terukur bagi mustahik di sekitar Campaka.",
    schedule: "Setiap Hari • Layanan Konsultasi Zakat 08:00 – 17:00 WIB",
    stats: "84 Mustahik Terbina • Beasiswa & Modal Usaha Mikro",
    highlights: ["Sertifikat & Bukti Setor Zakat Resmi", "Program Beasiswa Pelajar Royal Campaka", "Bantuan Sembako Lansia Bulanan"],
    image: "/images/fasilitas-eksterior-parkir.png",
  },
  {
    id: "rema",
    name: "Remaja Masjid (Rema) Royal Campaka",
    displayName: "REMAJA MASJID",
    shortTag: "Kepemudaan & Kreatif",
    tagline: "Muda, berakhlak, kreatif & aktif berdakwah",
    description:
      "Wadah pembinaan pemuda dan mahasiswa muslim di lingkungan Royal Campaka yang mengelola tim multimedia kajian, kepanitiaan Ramadhan, kegiatan olahraga Islami, dan aksi relawan sosial.",
    schedule: "Kumpul Pekanan: Sabtu Bakda Ashar",
    stats: "65 Anggota Aktif • Tim Media & Relawan",
    highlights: ["Dokumentasi Kajian & Media Dakwah Masjid", "Pelatihan Desain & Public Speaking", "Panitia Inti Pesantren Kilat & Qurban"],
    image: "/images/komunitas-aktivitas.png",
  },
];

export const LIBRARY_PROGRAM = {
  title: "Perpustakaan Masjid & Program Literasi Umat",
  subtitle: "Menghidupkan tradisi membaca di tengah keluarga muslim Purwakarta",
  hours: "Setiap Hari • 08:00 – 20:30 WIB",
  totalBooks: "1.450+ Judul Buku",
  activeMembers: "210 Kartu Anggota Keluarga",
  programs: [
    {
      name: "Peminjaman Buku Gratis Warga",
      detail: "Pinjam hingga 3 buku selama 14 hari dengan kartu anggota jamaah Royal Campaka.",
    },
    {
      name: "Sabtu Ceria: Dongeng Sahabat & Sirah",
      detail: "Sesi membaca bersama anak TPA Al Uswah setiap Sabtu pagi pukul 09:00 WIB.",
    },
    {
      name: "Bedah Buku & Resensi Bulanan",
      detail: "Diskusi buku pemikiran Islam, ekonomi syariah, dan ketahanan keluarga bersama Rema.",
    },
  ],
};

export const KAJIAN_SCHEDULE: KajianItem[] = [
  {
    id: "kaj-1",
    day: "Ahad (Pekan 1 & 3)",
    time: "05:00 – 06:15 WIB",
    title: "Tafsir Al-Qur'an Tematik & Tadabbur Pagi",
    speaker: "Ustadz H. Ahmad Fauzan, Lc.",
    category: "Kajian Rutin",
    audience: "Umum (Ikhwan & Akhwat)",
  },
  {
    id: "kaj-2",
    day: "Rabu Malam",
    time: "19:30 – 20:45 WIB",
    title: "Fikih Muamalah & Keluarga Sakinah",
    speaker: "Ustadz Dr. M. Syafi'i Anwar",
    category: "Kajian Rutin",
    audience: "Pasangan & Umum",
  },
  {
    id: "kaj-3",
    day: "Jumat Pagi (Muslimah)",
    time: "08:30 – 10:00 WIB",
    title: "Tahsin Al-Qur'an & Fiqih Wanita",
    speaker: "Ustadzah Hj. Fatimah Az-Zahra, S.Ag.",
    category: "Kajian Rutin",
    audience: "Khusus Akhwat / Ibu-ibu",
  },
  {
    id: "kaj-4",
    day: "Sabtu (Pekan 2)",
    time: "09:00 – 11:30 WIB",
    title: "Pelatihan Pemulasaraan Jenazah Sesuai Sunnah",
    speaker: "Tim Ibadah & Sosial DKM Purwakarta",
    category: "Pelatihan",
    audience: "Relawan & Warga Blok",
  },
  {
    id: "kaj-5",
    day: "Ahad Siang (Pekan 4)",
    time: "13:00 – 15:00 WIB",
    title: "Upskilling UMKM Halal: Pembukuan Digital & Foto Produk",
    speaker: "Komunitas Pengusaha Muslim Purwakarta",
    category: "Upskilling",
    audience: "Tenant Serambi Royal & Rema",
  },
];

export const FRIDAY_IMAM_SCHEDULE = {
  fridayList: [
    {
      week: "Jumat Pekan 1",
      date: "27 November 2026",
      khatib: "KH. Drs. Ridwanullah Al-Hafidz",
      theme: "Menjaga Amanah Harta dan Keberkahan Rezeki Keluarga",
      imam: "Ust. Abdurrahman Shaleh, Lc.",
      muadzin: "Sdr. Luthfi Hakim",
    },
    {
      week: "Jumat Pekan 2",
      date: "4 Desember 2026",
      khatib: "Ust. H. Ahmad Fauzan, Lc.",
      theme: "Masjid Sebagai Pilar Ketahanan Sosial Masyarakat",
      imam: "Ust. Bilal Al-Faruq",
      muadzin: "Bpk. Asep Saepudin",
    },
    {
      week: "Jumat Pekan 3",
      date: "11 Desember 2026",
      khatib: "Ust. Rahmat Hidayatulloh, M.Pd.I.",
      theme: "Mendidik Generasi Tangguh di Era Digital",
      imam: "Ust. Salman Al-Farisi",
      muadzin: "Sdr. Naufal Dzaky",
    },
    {
      week: "Jumat Pekan 4",
      date: "18 Desember 2026",
      khatib: "Ust. Dr. Cecep Hidayat, M.Ag.",
      theme: "Muhasabah Akhir Tahun & Kesiapan Bekal Akhirat",
      imam: "Ust. Abdurrahman Shaleh, Lc.",
      muadzin: "Sdr. Luthfi Hakim",
    },
  ] as FridayScheduleItem[],
  dailyImams: [
    { prayer: "Subuh", primaryImam: "Ust. Abdurrahman Shaleh, Lc.", backupImam: "Ust. Salman Al-Farisi" },
    { prayer: "Dzuhur", primaryImam: "Ust. Bilal Al-Faruq", backupImam: "Ust. Rahmat Hidayatulloh" },
    { prayer: "Ashar", primaryImam: "Ust. Salman Al-Farisi", backupImam: "H. Agus Salim" },
    { prayer: "Maghrib", primaryImam: "Ust. Abdurrahman Shaleh, Lc.", backupImam: "Ust. Bilal Al-Faruq" },
    { prayer: "Isya", primaryImam: "Ust. Bilal Al-Faruq", backupImam: "Ust. Salman Al-Farisi" },
  ] as DailyImamItem[],
};

export const ANNUAL_AGENDA: AnnualAgendaItem[] = [
  {
    id: "ag-bukber",
    season: "Ramadhan",
    title: "Buka Puasa Bersama & Berbagi Takjil 300 Porsi/Hari",
    timing: "1 – 29 Ramadhan • 17:15 – 18:15 WIB",
    description:
      "Penyediaan hidangan berbuka puasa gratis bagi jamaah, musafir, dan warga sekitar bekerja sama dengan tenant Serambi Royal serta donatur blok.",
    coordinator: "Panitia Ramadhan & Ibu-ibu Majelis Taklim",
  },
  {
    id: "ag-sanlat",
    season: "Ramadhan",
    title: "Pesantren Kilat (Sanlat) Generasi Royal Campaka",
    timing: "15 – 18 Ramadhan • 08:00 – 16:00 WIB",
    description:
      "Program pembinaan intensif liburan Ramadhan untuk jenjang SD & SMP mencakup tahfidz ceria, praktik sholat, kepemimpinan Islami, dan mabit remaja.",
    coordinator: "TPA Al Uswah & Remaja Masjid (Rema)",
  },
  {
    id: "ag-zakat",
    season: "Ramadhan",
    title: "Layanan Zakat Fitrah, Fidyah & Penyaluran Kado Lebaran",
    timing: "15 – 29 Ramadhan • Konter UPZ BAZNAS",
    description:
      "Penerimaan zakat fitrah beras maupun tunai, disertai distribusi serentak kepada mustahik, guru ngaji, marbot, dan yatim dhuafa sebelum malam takbiran.",
    coordinator: "UPZ BAZNAS Masjid Jami Royal Campaka",
  },
  {
    id: "ag-qurban",
    season: "Idul Adha",
    title: "Manajemen Ibadah Qurban Amanah & Ramah Lingkungan",
    timing: "10 – 12 Dzulhijjah",
    description:
      "Pelaksanaan sholat Idul Adha, penyembelihan hewan qurban terstandar JULEHA, kemasan besek bambu ramah lingkungan, dan distribusi merata ke wilayah Campaka.",
    coordinator: "Panitia Qurban & Bidang Sosial DKM",
  },
  {
    id: "ag-phbi",
    season: "PHBI",
    title: "Peringatan Hari Besar Islam (Muharram, Maulid & Isra Mi'raj)",
    timing: "Sesuai Kalender Hijriah",
    description:
      "Tabligh akbar, pawai obor anak sholeh, santunan yatim dhuafa, serta perlombaan Islami antar RT di kawasan Royal Campaka.",
    coordinator: "Bidang Ibadah & Dakwah DKM",
  },
];
