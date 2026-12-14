export interface ArticleItem {
  id: string;
  category: "Catatan Kegiatan" | "Opini Dakwah" | "Dokumentasi Program";
  title: string;
  date: string;
  author: string;
  readTime: string;
  excerpt: string;
  image: string;
  paragraphs: string[];
}

export interface GalleryItem {
  id: string;
  type: "photo";
  title: string;
  category: "Kegiatan Jamaah" | "Perkembangan Fisik";
  date: string;
  image: string;
}

export interface GoodnessLink {
  id: string;
  title: string;
  source: string;
  description: string;
  url: string;
  badge: string;
}

export const ARTICLES: ArticleItem[] = [
  {
    id: "art-1",
    category: "Opini Dakwah",
    title: "Mengapa Masjid Modern Perlu Menjadi Rumah Kedua Bagi Keluarga",
    date: "20 November 2026",
    author: "Ust. Rahmat Hidayatulloh, M.Pd.I.",
    readTime: "4 menit baca",
    excerpt:
      "Masjid bukan hanya tempat menunaikan sholat lima waktu, melainkan ruang tumbuh bersama antara orang tua, remaja, dan anak-anak dalam suasana penuh kasih.",
    image: "/images/fasilitas-ruang-utama.png",
    paragraphs: [
      "Pada masa Rasulullah SAW, Masjid Nabawi berdiri sebagai pusat peradaban: tempat bermusyawarah, belajar membaca, menyantuni musafir, hingga merayakan kebersamaan warga Madinah. Semangat itulah yang terus kami ikhtiarkan di Masjid Jami Royal Campaka.",
      "Kehadiran ruang perpustakaan yang tenang, taman refleksi yang ramah anak, hingga area Serambi Royal adalah upaya menghadirkan masjid sebagai rumah kedua bagi setiap keluarga di Purwakarta.",
      "Ketika anak-anak merasa gembira melangkah ke TPA Al Uswah dan para pemuda aktif di Rema serta Masjid Runner, maka memakmurkan masjid bukan lagi beban kewajiban semata, melainkan kebutuhan hati.",
    ],
  },
  {
    id: "art-2",
    category: "Catatan Kegiatan",
    title: "Laporan Kerja Bakti & Peresmian 8 Keran Wudhu Ramah Lansia",
    date: "14 November 2026",
    author: "Bidang Sarana & Prasarana DKM",
    readTime: "3 menit baca",
    excerpt:
      "Lebih dari 85 warga dari Blok A hingga Blok F turun bersama membersihkan taman refleksi dan merapikan area wudhu sisi selatan.",
    image: "/images/fasilitas-wudhu-taman.png",
    paragraphs: [
      "Alhamdulillah, kerja bakti bulanan yang dilaksanakan pada Sabtu pagi berlangsung dengan penuh kehangatan. Bapak-bapak membersihkan saluran air dan memangkas pepohonan pelindung, sementara ibu-ibu menyiapkan hidangan sarapan di Serambi Royal.",
      "Pada kesempatan ini pula, delapan keran wudhu baru dengan bangku batu alam khusus jamaah lansia resmi diujicobakan agar jamaah sepuh lebih nyaman dan aman dari risiko terpeleset.",
    ],
  },
  {
    id: "art-3",
    category: "Dokumentasi Program",
    title: "Sinergi Serambi Royal & UPZ BAZNAS dalam Pemberdayaan UMKM Warga",
    date: "05 November 2026",
    author: "Tim Media Rema Royal Campaka",
    readTime: "5 menit baca",
    excerpt:
      "Bagaimana 6 pelaku usaha kuliner dan produk sunnah warga sekitar bertumbuh bersama ekosistem ekonomi masjid yang bersih dan amanah.",
    image: "/images/serambi-royal.png",
    paragraphs: [
      "Sejak diluncurkan pada 2024, Serambi Royal telah menjadi simpul perputaran ekonomi halal yang mempertemukan jamaah dengan pelaku UMKM lingkungan Royal Campaka.",
      "Melalui program upskilling bulanan yang difasilitasi bidang pendidikan bersama UPZ BAZNAS, para pedagang juga dibekali pendampingan pencatatan keuangan syariah, sertifikasi halal, serta manajemen kemasan ramah lingkungan.",
    ],
  },
  {
    id: "art-4",
    category: "Catatan Kegiatan",
    title: "Wisuda Tahfidz Juz 30 Angkatan ke-4 TPA Al Uswah",
    date: "27 Oktober 2026",
    author: "Ustadzah Nurul Aini, S.Pd.",
    readTime: "3 menit baca",
    excerpt:
      "Sebanyak 28 santri cilik mengkhatamkan hafalan Juz Amma di hadapan orang tua dan dewan penasehat DKM dengan penuh haru.",
    image: "/images/program-kajian-tpa.png",
    paragraphs: [
      "Ruang sholat utama dipenuhi lantunan ayat suci Al-Qur'an saat 28 santri TPA Al Uswah menjalani uji publik hafalan Juz 30. Para wali santri tampak menyimak dengan haru capaian putra-putri mereka.",
      "Ke depan, TPA Al Uswah menargetkan pembukaan kelas lanjutan Juz 29 dan kelas tahsin khusus orang tua agar orang tua dan anak dapat belajar bersama.",
    ],
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "gal-1",
    type: "photo",
    title: "Cahaya Senja di Fasad Masjid Jami Royal Campaka",
    category: "Perkembangan Fisik",
    date: "Nov 2026",
    image: "/images/hero-masjid.png",
  },
  {
    id: "gal-2",
    type: "photo",
    title: "Kajian Subuh: Tafsir Surah Al-Mulk & Ketenangan Hati",
    category: "Kegiatan Jamaah",
    date: "18 Nov 2026",
    image: "/images/program-kajian-tpa.png",
  },
  {
    id: "gal-3",
    type: "photo",
    title: "Suasana Khusyuk Sholat Jumat di Ruang Utama",
    category: "Kegiatan Jamaah",
    date: "Nov 2026",
    image: "/images/fasilitas-ruang-utama.png",
  },
  {
    id: "gal-4",
    type: "photo",
    title: "Latihan Pagi Komunitas Royal Campaka Archery",
    category: "Kegiatan Jamaah",
    date: "Okt 2026",
    image: "/images/komunitas-aktivitas.png",
  },
  {
    id: "gal-5",
    type: "photo",
    title: "Penataan Koleksi & Sudut Baca Perpustakaan Masjid",
    category: "Perkembangan Fisik",
    date: "09 Nov 2026",
    image: "/images/fasilitas-perpustakaan.png",
  },
  {
    id: "gal-6",
    type: "photo",
    title: "Kehangatan Sore Jamaah di Serambi Royal",
    category: "Kegiatan Jamaah",
    date: "Nov 2026",
    image: "/images/serambi-royal.png",
  },
];

export const GOODNESS_LINKS: GoodnessLink[] = [
  {
    id: "lk-ayat",
    title: "Al-Qur'an Online — Ayat (King Saud University / KSA)",
    source: "quran.ksu.edu.sa",
    description: "Mushaf Utsmani interaktif lengkap dengan tafsir, terjemahan Indonesia, dan murattal qari ternama.",
    url: "https://quran.ksu.edu.sa/index.php?l=id",
    badge: "Rekomendasi Utama",
  },
  {
    id: "lk-kemenag",
    title: "Qur'an Kemenag RI & Tafsir Tahlili",
    source: "quran.kemenag.go.id",
    description: "Portal Al-Qur'an resmi Kementerian Agama Republik Indonesia dengan terjemahan dan tafsir resmi.",
    url: "https://quran.kemenag.go.id/",
    badge: "Mushaf Nasional",
  },
  {
    id: "lk-zakat",
    title: "Kalkulator Zakat Maal & Profesi",
    source: "baznas.go.id",
    description: "Hitung nisab dan kewajiban zakat tahunan secara akurat sebelum disalurkan melalui UPZ BAZNAS masjid.",
    url: "https://baznas.go.id/kalkulatorzakat",
    badge: "Hitung Zakat",
  },
  {
    id: "lk-dzikir",
    title: "Hisnul Muslim & Dzikir Pagi Petang",
    source: "sunnah.com",
    description: "Kumpulan doa harian shahih serta bacaan dzikir pagi dan petang untuk menemani aktivitas jamaah.",
    url: "https://sunnah.com/hisn",
    badge: "Doa Harian",
  },
];
