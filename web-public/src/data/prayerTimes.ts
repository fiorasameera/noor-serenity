export interface PrayerTimeItem {
  id: string;
  name: string;
  arabicName: string;
  adzanTime: string; // HH:mm WIB
  iqamahOffsetMinutes: number | null;
  note?: string;
}

export interface HeroHighlightItem {
  id: string;
  category: "Kajian" | "PHBI" | "Gotong Royong";
  badge: string;
  title: string;
  schedule: string;
  location: string;
  targetChapter: string;
}

export const PRAYER_LOCATION = {
  city: "Kab. Purwakarta & Sekitarnya",
  region: "Kec. Campaka, Jawa Barat",
  timezone: "WIB (UTC+7)",
  hijriDateDummy: "16 Jumadil Akhir 1448 H",
};

export const PRAYER_SCHEDULE: PrayerTimeItem[] = [
  {
    id: "subuh",
    name: "Subuh",
    arabicName: "الفجر",
    adzanTime: "04:21",
    iqamahOffsetMinutes: 15,
    note: "Dilanjutkan dzikir pagi & kajian akhir pekan",
  },
  {
    id: "terbit",
    name: "Terbit / Dhuha",
    arabicName: "الشروق",
    adzanTime: "05:38",
    iqamahOffsetMinutes: null,
    note: "Awal waktu sholat sunnah Isyraq & Dhuha",
  },
  {
    id: "dzuhur",
    name: "Dzuhur",
    arabicName: "الظهر",
    adzanTime: "11:46",
    iqamahOffsetMinutes: 12,
    note: "Kultum singkat bakda dzuhur Senin & Kamis",
  },
  {
    id: "ashar",
    name: "Ashar",
    arabicName: "العصر",
    adzanTime: "15:08",
    iqamahOffsetMinutes: 12,
    note: "Sebelum jam operasional sore TPA Al Uswah",
  },
  {
    id: "maghrib",
    name: "Maghrib",
    arabicName: "المغرب",
    adzanTime: "17:52",
    iqamahOffsetMinutes: 10,
    note: "Buka puasa sunnah Senin–Kamis di Serambi Royal",
  },
  {
    id: "isya",
    name: "Isya",
    arabicName: "العشاء",
    adzanTime: "19:04",
    iqamahOffsetMinutes: 12,
    note: "Kajian tematik malam Sabtu bakda Isya",
  },
];

export const HERO_HIGHLIGHTS: HeroHighlightItem[] = [
  {
    id: "hl-kajian",
    category: "Kajian",
    badge: "Kajian Subuh Pekan Ini",
    title: "Tafsir Surah Al-Mulk & Tadabbur Kehidupan Berkeluarga",
    schedule: "Ahad, 05:00 – 06:15 WIB • Ustadz H. Ahmad Fauzan, Lc.",
    location: "Ruang Utama Masjid Jami Royal Campaka",
    targetChapter: "#chapter-5",
  },
  {
    id: "hl-phbi",
    category: "PHBI",
    badge: "Agenda PHBI Terdekat",
    title: "Tabligh Akbar & Santunan 60 Anak Yatim Royal Campaka",
    schedule: "Sabtu Mendatang, 19:30 WIB • Bersama UPZ BAZNAS",
    location: "Pelataran & Ruang Utama Masjid",
    targetChapter: "#chapter-5",
  },
  {
    id: "hl-kerjabakti",
    category: "Gotong Royong",
    badge: "Kerja Bakti Jamaah",
    title: "Aksi Bersih Masjid, Taman Refleksi & Area Serambi Royal",
    schedule: "Sabtu Pagi, 06:30 – 09:00 WIB • Sarapan Bersama",
    location: "Seluruh Area Masjid Jami Royal Campaka",
    targetChapter: "#chapter-8",
  },
];
