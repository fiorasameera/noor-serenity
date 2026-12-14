export interface MissionPillar {
  id: string;
  arabicLabel: string;
  title: string;
  field: string;
  points: string[];
}

export interface VisionSegment {
  text: string;
  emphasis?: boolean;
}

export interface HistoryMilestone {
  stepNum: string;
  year: string;
  hijriDate: string;
  title: string;
  summary: string;
}

export interface DkmMember {
  role: string;
  name: string;
  focus?: string;
  image?: string;
  index?: string;
  initials?: string;
}

export interface DkmDivision {
  id: string;
  name: string;
  coordinator: string;
  members: string[];
  mandate: string;
}

export const MOSQUE_MOTTO = {
  arabic: "مُؤَثِّرٌ، مُمَكَّنٌ، وَفِي خِدْمَةِ الأُمَّةِ",
  transliteration: "Mu’atstsirun, Mumakkinun, wa fii Khidmatil Ummah",
  meaning: "Berdampak, Berdaya, dan Melayani Umat",
};

export const VISION_MISSION = {
  visionManifesto:
    "Menjadikan Masjid Jami Royal Campaka sebagai pusat peradaban yang berdampak, berdaya, dan melayani umat dengan penuh keikhlasan.",
  visionSegments: [
    {
      text: "Menjadikan Masjid Jami Royal Campaka sebagai pusat peradaban yang ",
      emphasis: false,
    },
    {
      text: "berdampak, berdaya, dan melayani umat",
      emphasis: true,
    },
    {
      text: " dengan penuh keikhlasan.",
      emphasis: false,
    },
  ] as VisionSegment[],
  missions: [
    {
      id: "misi-1",
      arabicLabel: "مُؤَثِّرٌ",
      title: "Berdampak",
      field: "Bidang Ibadah & Dakwah",
      points: [
        "Memakmurkan masjid dengan sholat berjamaah, kajian rutin, dan tahsin Al-Qur'an.",
        "Menghadirkan dakwah yang sejuk, mencerahkan, dan relevan untuk semua generasi.",
      ],
    },
    {
      id: "misi-2",
      arabicLabel: "مُمَكَّنٌ",
      title: "Berdaya",
      field: "Bidang Ekonomi & Pendidikan",
      points: [
        "Memberdayakan jamaah melalui pelatihan, UMKM, dan koperasi masjid.",
        "Mendidik generasi muda melalui TPA, TPQ, dan beasiswa tahfidz.",
      ],
    },
    {
      id: "misi-3",
      arabicLabel: "خِدْمَةُ الأُمَّةِ",
      title: "Melayani Umat",
      field: "Bidang Sosial & Kemanusiaan",
      points: [
        "Melayani jamaah dengan santun, cepat, dan amanah.",
        "Menyalurkan ZISWAF secara transparan untuk membantu fakir miskin, yatim dhuafa, dan musafir.",
      ],
    },
  ] as MissionPillar[],
};

export const HISTORY_TIMELINE: HistoryMilestone[] = [
  {
    stepNum: "01",
    year: "Desember 2022",
    hijriDate: "Jumadil Ula 1444 H",
    title: "Awal Pengajian Rutin",
    summary:
      "Pengajian rutin malam Jumat perdana di rumah warga menjadi cikal bakal kebersamaan jamaah.",
  },
  {
    stepNum: "02",
    year: "Desember 2022",
    hijriDate: "Jumadil Akhir 1444 H",
    title: "Gagasan Tempat Ibadah",
    summary:
      "Forum pengajian melahirkan inisiatif membangun tempat ibadah untuk menunjang Ramadan 1444 H.",
  },
  {
    stepNum: "03",
    year: "Januari 2023",
    hijriDate: "Jumadil Akhir 1444 H",
    title: "Pembentukan Panitia",
    summary:
      "Sekitar 27 jamaah membentuk panitia pembangunan mushola berbasis gotong royong dan iuran warga.",
  },
  {
    stepNum: "04",
    year: "Februari 2023",
    hijriDate: "Sya'ban 1444 H",
    title: "Peletakan Batu Pertama",
    summary:
      "Peletakan batu pertama Mushola Perintis dilaksanakan bergotong royong oleh lebih dari 35 KK.",
  },
  {
    stepNum: "05",
    year: "Maret 2023",
    hijriDate: "Sya'ban 1444 H",
    title: "Peresmian Mushola Perintis",
    summary:
      "Mushola Perintis resmi dibuka dan mulai digunakan jamaah menjelang Ramadan 1444 H.",
  },
  {
    stepNum: "06",
    year: "September 2025",
    hijriDate: "Rabiul Awal 1447 H",
    title: "Pembangunan Masjid Royal Campaka",
    summary:
      "Proses konstruksi Masjid Jami Royal Campaka resmi dimulai untuk kapasitas jamaah lebih luas.",
  },
  {
    stepNum: "07",
    year: "Desember 2025",
    hijriDate: "Rajab 1447 H",
    title: "Peresmian Masjid Royal Campaka",
    summary:
      "Masjid Jami Royal Campaka resmi dibuka dan difungsikan sepenuhnya untuk ibadah jamaah.",
  },
];

export const DKM_STRUCTURE = {
  period: "Masa Khidmat 2025 – 2028",
  protectors: [
    { role: "Pelindung", name: "Kepala Desa Campaka", focus: "Pembinaan Wilayah & Sinergi Masyarakat" },
    { role: "Pelindung", name: "Ketua RW 08 Perumahan Royal Campaka", focus: "Dukungan Lingkungan & Ketertiban" },
  ] as DkmMember[],
  advisors: [
    { role: "Penasehat", name: "KH. Drs. Ridwanullah Al-Hafidz", focus: "Dewan Syariah & Kebijakan Dakwah" },
    { role: "Penasehat", name: "Ir. H. Bambang Sutrisno", focus: "Pengembangan Aset & Arsitektur" },
    { role: "Penasehat", name: "H. Dedi Kurniawan, M.M.", focus: "Tata Kelola Organisasi & Kemitraan" },
  ] as DkmMember[],
  coreExecutives: [
    {
      index: "01",
      role: "Ketua DKM",
      name: "H. Muhammad Irfan Hakim, S.T.",
      focus: "Koordinasi Umum & Visi Strategis",
      initials: "MI",
      image: "/images/dkm-ketua.png",
    },
    {
      index: "02",
      role: "Wakil Ketua",
      name: "Ust. Rahmat Hidayatulloh, M.Pd.I.",
      focus: "Operasional Program & Lembaga",
      initials: "RH",
    },
    {
      index: "03",
      role: "Sekretaris",
      name: "Fajar Ramadhan Putra, S.Kom.",
      focus: "Administrasi, Peminjaman Aset & Media",
      initials: "FR",
    },
    {
      index: "04",
      role: "Wakil Sekretaris",
      name: "Naufal Dzaky Pratama",
      focus: "Kesekretariatan & Arsip Jamaah",
      initials: "ND",
      image: "/images/dkm-wakil-sekretaris.png",
    },
    {
      index: "05",
      role: "Bendahara",
      name: "H. Hendra Wijaya Kusuma, S.E.",
      focus: "Transparansi Kas, QRIS & Audit Aset",
      initials: "HW",
      image: "/images/dkm-bendahara.png",
    },
    {
      index: "06",
      role: "Wakil Bendahara",
      name: "Ibu Hj. Siti Maryam, Ak.",
      focus: "Pembukuan Program Khusus & ZIS",
      initials: "SM",
    },
  ] as DkmMember[],
  divisions: [
    {
      id: "ibadah",
      name: "Seksi / Bidang Ibadah & Dakwah",
      coordinator: "Ust. Abdurrahman Shaleh, Lc.",
      members: ["Ust. Bilal Al-Faruq", "H. Agus Salim", "Sdr. Luthfi Hakim"],
      mandate: "Mengatur jadwal imam rawatib, khatib Jumat, kajian rutin, muadzin, serta ketertiban ibadah harian.",
    },
    {
      id: "pendidikan",
      name: "Seksi / Bidang Pendidikan & Pemuda",
      coordinator: "Ustadzah Nurul Aini, S.Pd.",
      members: ["Ust. Salman Al-Farisi", "Sdri. Aulia Rahma (Rema)", "Ibu Dewi Kartika"],
      mandate: "Membina TPA Al Uswah, Perpustakaan Masjid, Remaja Masjid (Rema), dan program literasi/upskilling.",
    },
    {
      id: "sosial",
      name: "Seksi / Bidang Sosial & ZISWAF",
      coordinator: "H. Taufik Hidayat",
      members: ["Bpk. Suryana (UPZ BAZNAS)", "Ibu Ratna Juwita", "Tim Sosial & Santunan"],
      mandate: "Mengelola UPZ BAZNAS, santunan yatim dhuafa, qurban, serta program tanggap musibah warga.",
    },
    {
      id: "sarpras",
      name: "Seksi / Bidang Sarana & Prasarana",
      coordinator: "Bpk. Yudi Hermawan, S.T.",
      members: ["Bpk. Asep Saepudin", "Bpk. Maman Abdurahman", "Tim Kebersihan & Taman"],
      mandate: "Merawat fisik masjid, tempat wudhu, taman, parkir, audio multimedia, Serambi Royal, dan inventaris pinjaman.",
    },
  ] as DkmDivision[],
};
