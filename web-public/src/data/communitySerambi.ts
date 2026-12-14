export interface CommunityItem {
  id: string;
  name: string;
  category: string;
  schedule: string;
  meetingPoint: string;
  membersCount: string;
  description: string;
  coordinator: string;
  image: string;
}

export interface SerambiTenant {
  id: string;
  stallCode: string;
  name: string;
  category: "Kuliner Berat" | "Kopi & Minuman" | "Produk Sunnah" | "UMKM & Busana";
  specialty: string;
  hours: string;
  priceRange: string;
}

export const ISLAMIC_COMMUNITIES: CommunityItem[] = [
  {
    id: "masjid-runner",
    name: "Masjid Runner Royal Campaka",
    category: "Olahraga & Ukhuwah",
    schedule: "Ahad Pagi • 06:15 WIB (Bakda Kajian Subuh)",
    meetingPoint: "Taman Refleksi Masjid Jami Royal Campaka",
    membersCount: "72 Pelari Aktif",
    description:
      "Komunitas lari santai dan 5K bersama setelah Sholat Subuh berjamaah dan kajian pagi, menutup rute di Serambi Royal dengan sarapan sehat penuh keakraban.",
    coordinator: "Sdr. Bagus Prasetyo",
    image: "/images/komunitas-aktivitas.png",
  },
  {
    id: "archery",
    name: "Royal Campaka Archery",
    category: "Sunnah Sport",
    schedule: "Sabtu Pagi • 07:00 – 09:30 WIB",
    meetingPoint: "Lapangan Hijau Samping Timur Masjid",
    membersCount: "48 Pemanah (Anak & Dewasa)",
    description:
      "Latihan panahan berkuda & busur tradisional (horsebow) yang melatih fokus, ketenangan jiwa, dan kebugaran fisik bersama pelatih bersertifikat.",
    coordinator: "Coach Dani Kurnia",
    image: "/images/komunitas-aktivitas.png",
  },
  {
    id: "camp-islami",
    name: "Camp Islami Keluarga & Remaja",
    category: "Pembinaan Alam",
    schedule: "Triwulanan (Libur Sekolah)",
    meetingPoint: "Kawasan Wisata Alam Wanayasa / Situ Buleud",
    membersCount: "30+ Keluarga Peserta",
    description:
      "Program berkemah syar'i yang memadukan qiyamul lail di alam terbuka, api unggun kisah sahabat, games kekompakan ayah–anak, dan tadabbur ciptaan Allah.",
    coordinator: "Ust. Salman Al-Farisi & Rema",
    image: "/images/program-kajian-tpa.png",
  },
  {
    id: "petualangan",
    name: "Komunitas Petualangan & Tadabbur Alam",
    category: "Ekspedisi & Bakti Sosial",
    schedule: "Sebulan Sekali (Sabtu/Ahad)",
    meetingPoint: "Pelataran Parkir Utama Masjid",
    membersCount: "54 Pegiat Alam",
    description:
      "Menjelajahi jalur trekking perbukitan Purwakarta seperti Gunung Bongkok dan Parang sembari menyalurkan paket sembako dan Al-Qur'an ke musholla pelosok.",
    coordinator: "Bpk. Rizky Ramadhan",
    image: "/images/fasilitas-wudhu-taman.png",
  },
];

export const SERAMBI_ROYAL = {
  title: "Serambi Royal — Sentra Kuliner Halal & UMKM Umat",
  tagline: "Dari Jamaah, Oleh Jamaah, Untuk Kemakmuran Bersama",
  description:
    "Area food court dan lapak UMKM terkurasi di sisi selatan pelataran masjid. Menjaga standar kebersihan tinggi, kehalalan bahan, tanpa asap rokok, serta menyisihkan 5% infak kebersihan untuk operasional masjid.",
  operatingHours: "Setiap Hari • 06:00 – 21:00 WIB (Ramai saat Subuh Akhir Pekan & Sore)",
  image: "/images/serambi-royal.png",
  tenants: [
    {
      id: "sr-1",
      stallCode: "Kios A-01",
      name: "Kedai Kopi & Teh Tarik Al-Fajr",
      category: "Kopi & Minuman",
      specialty: "Kopi Arabika Gunung Burangrang, Teh Tarik Rempah, & Susu Kurma",
      hours: "05:30 – 21:00 WIB",
      priceRange: "Rp8.000 – Rp18.000",
    },
    {
      id: "sr-2",
      stallCode: "Kios A-02",
      name: "Nasi Uduk & Bubur Ayam Barokah",
      category: "Kuliner Berat",
      specialty: "Sarapan favorit jamaah bakda Subuh & komunitas Masjid Runner",
      hours: "05:30 – 11:00 WIB",
      priceRange: "Rp12.000 – Rp22.000",
    },
    {
      id: "sr-3",
      stallCode: "Kios A-03",
      name: "Dapur Sate Maranggi & Soto Campaka",
      category: "Kuliner Berat",
      specialty: "Sate Maranggi sapi empuk khas Purwakarta & soto bening",
      hours: "10:00 – 21:00 WIB",
      priceRange: "Rp20.000 – Rp35.000",
    },
    {
      id: "sr-4",
      stallCode: "Kios B-01",
      name: "Gerai Madu Hutan & Kurma Ajwa",
      category: "Produk Sunnah",
      specialty: "Kurma Ajwa Madinah, Madu Odeng asli, Habbatussauda & Minyak Zaitun",
      hours: "08:00 – 20:30 WIB",
      priceRange: "Rp25.000 – Rp150.000",
    },
    {
      id: "sr-5",
      stallCode: "Kios B-02",
      name: "Bakso Malang & Mie Ayam Halalan",
      category: "Kuliner Berat",
      specialty: "Bakso daging sapi bersertifikat halal & pangsit goreng renyah",
      hours: "11:00 – 21:00 WIB",
      priceRange: "Rp15.000 – Rp25.000",
    },
    {
      id: "sr-6",
      stallCode: "Kios B-03",
      name: "Galeri Busana Muslim & Perlengkapan Sholat",
      category: "UMKM & Busana",
      specialty: "Koko linen, mukena travel, peci rajut, dan sajadah saku karya warga",
      hours: "09:00 – 20:00 WIB",
      priceRange: "Rp35.000 – Rp220.000",
    },
  ] as SerambiTenant[],
};
