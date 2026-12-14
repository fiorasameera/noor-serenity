# DESIGN.md — Sistem Desain Masjid Jami Royal Campaka

Dokumen ini adalah **Single Source of Truth** desain visual, tipografi, palet warna, irama tata letak, matriks 5-state interaktif, dan standar gerak untuk portal resmi **Masjid Jami Royal Campaka**, Purwakarta.

---

## 1. Konteks Produk & Klasifikasi Dual-Track

- **Nama Resmi:** Masjid Jami Royal Campaka (*Berdampak, Berdaya, dan Melayani Umat*)
- **Lokasi:** Kawasan Perumahan Royal Campaka, Kec. Campaka, Kab. Purwakarta, Jawa Barat
- **Track B — Place / Portal Arsitektur Masjid:**
  - *Trade:* `place` (Masjid & Pusat Peradaban Komunitas).
  - *Arahan Visual:* Nol WebGL (`0` canvas shader berat), dipimpin fotografi arsitektur autentik, aksara Arab sans-serif modern (`Noto Sans Arabic`), serta kontras permukaan datar bergantian antara **Hijau Zamrud Malam** (bab ganjil & footer) dan **Krem Batu Kapur Hangat** (bab genap).
  - *Nada Emosional:* Tenang, khusyuk, berwibawa, jujur, dan mudah dipindai oleh jamaah dari berbagai rentang usia (termasuk lansia).
- **Track A — Alat Interaktif Jamaah (Embedded SaaS/Utility):**
  - Mencakup **Jadwal & Hitung Mundur Sholat Real-time (WIB)**, **Dasbor Transparansi Kas & Aset**, **Direktori Tenant Serambi Royal**, **Filter Galeri Dokumentasi**, serta **Laci Formulir Peminjaman Aset & Pendaftaran Kegiatan**.

> [!IMPORTANT]
> **Kejujuran Produk & Data Prototipe:** Seluruh angka kas/aset keuangan, nomor rekening bank, kode QRIS, jadwal sementara, dan nomor kontak WhatsApp/email saat ini berstatus **data simulasi prototipe lokal** sebelum pengisian data resmi oleh DKM. Sistem secara eksplisit tidak menampilkan klaim fasilitas yang belum dimiliki masjid (seperti layanan ambulans masjid).

---

## 2. Token Warna (Cream, Hijau & Gold — Terverifikasi WCAG 2.1 AA/AAA)

Palet mempertahankan identitas **Cream / Limestone**, **Emerald Green**, dan **Muted Gold**, dengan kalibrasi kehalusan luminansi pada teks aksen & teks sekunder agar seluruh pasangan mencapai **≥ 4.5:1** (normal text) dan **≥ 3.0:1** (large text).

| Kategori | Token CSS | Nilai Hex | Peran & Pemakaian |
| :--- | :--- | :--- | :--- |
| **Latar Gelap Utama** | `--color-emerald-deep` | `#071E19` | Latar bab ganjil (Bab 01, 03, 05, 07) & Footer |
| **Permukaan Gelap Terangkat** | `--color-obsidian` | `#0D2B24` | Kartu & panel interaktif di atas latar gelap |
| **Latar Gelap Dalam** | `--color-emerald-nocturnal` | `#051612` | Recessed area (grafik kas, backdrop foto, scrollbar track) |
| **Latar Krem Utama** | `--color-limestone` | `#F6F2EA` | Latar bab genap (Bab 02, 04, 06, 08) |
| **Permukaan Krem Terangkat** | `--color-paper` | `#FAF8F4` | Kartu, tab bar, dan drawer di atas latar terang |
| **Permukaan Krem Hangat** | `--color-sand` | `#ECE5D8` | Badge kategori, chip netral & highlight lembut |
| **Tinta Utama (Terang)** | `--color-forest` | `#14231D` | Teks judul & konten utama di atas `#F6F2EA` / `#FAF8F4` |
| **Tinta Sekunder (Terang)** | `--color-muted-sage` | `#43544D` | Deskripsi isi & metadata sekunder di atas latar krem |
| **Aksen Hijau Zamrud** | `--color-emerald-accent` | `#0F4C3A` | Kurva *Jejak Sejarah*, penanda milestone aktif & aksen hijau |
| **Emas Utama (Brand)** | `--color-gold` | `#C8A253` | Tombol CTA primer gelap, titik aksen & border aktif |
| **Emas Terang (Teks Gelap)** | `--color-gold-light` | `#E5C77F` | Eyebrow, aksen teks, waktu sholat & kaligrafi di latar gelap |
| **Emas Tinta (Teks Krem)** | `--color-gold-ink` | `#734D14` | Eyebrow, sub-label bidang, tautan & penekanan di latar krem |

### Tabel Kontras WCAG 2.1 Terverifikasi

| Pasangan Warna (`Teks` / `Latar`) | Rasio Kontras | Standar | Status |
| :--- | :---: | :---: | :--- |
| `#F6F2EA` di atas `#071E19` (`limestone` / `emerald-deep`) | **15.56 : 1** | AAA (≥7.0) | Lulus |
| `#F6F2EA` di atas `#0D2B24` (`limestone` / `obsidian`) | **13.55 : 1** | AAA (≥7.0) | Lulus |
| `#E5C77F` di atas `#071E19` (`gold-light` / `emerald-deep`) | **10.60 : 1** | AAA (≥7.0) | Lulus |
| `#E5C77F` di atas `#0D2B24` (`gold-light` / `obsidian`) | **9.23 : 1** | AAA (≥7.0) | Lulus |
| `#071E19` di atas `#C8A253` (`emerald-deep` / `gold`) | **7.24 : 1** | AAA (≥7.0) | Lulus |
| `#14231D` di atas `#F6F2EA` (`forest` / `limestone`) | **14.60 : 1** | AAA (≥7.0) | Lulus |
| `#14231D` di atas `#FAF8F4` (`forest` / `paper`) | **15.37 : 1** | AAA (≥7.0) | Lulus |
| `#43544D` di atas `#F6F2EA` (`muted-sage` / `limestone`) | **7.20 : 1** | AAA (≥7.0) | Lulus |
| `#43544D` di atas `#FAF8F4` (`muted-sage` / `paper`) | **7.57 : 1** | AAA (≥7.0) | Lulus |
| `#734D14` di atas `#F6F2EA` (`gold-ink` / `limestone`) | **6.72 : 1** | AA+ (≥4.5) | Lulus |
| `#734D14` di atas `#FAF8F4` (`gold-ink` / `paper`) | **7.07 : 1** | AAA (≥7.0) | Lulus |
| `#734D14` di atas `#ECE5D8` (`gold-ink` / `sand`) | **5.99 : 1** | AA+ (≥4.5) | Lulus |
| `#0F4C3A` di atas `#F6F2EA` (`emerald-accent` / `limestone`) | **8.89 : 1** | AAA (≥7.0) | Lulus |
| `#0F4C3A` di atas `#FAF8F4` (`emerald-accent` / `paper`) | **9.36 : 1** | AAA (≥7.0) | Lulus |

### Token Semantik Status

| Status | Latar Terang (`Limestone/Paper`) | Latar Gelap (`Emerald/Obsidian`) |
| :--- | :--- | :--- |
| **Success (Amanah / Terkonfirmasi)** | Teks `#0F5132` di `#D1E7DD` | Teks `#86EFAC` di `#052E16` |
| **Warning (Menuju Adzan / Perlu Perhatian)** | Teks `#734D14` di `#FEF3C7` | Teks `#E5C77F` di `#2B210B` |
| **Danger (Error Validasi)** | Teks `#991B1B` di `#FEF2F2` (border `#FCA5A5`) | Teks `#FECACA` di `#450A0A` |

---

## 3. Sistem Tipografi Modular (5 Font — Terkecil ke Terbesar)

Untuk menjaga skor performa (*LCP / FCP / font payload*), sistem dibatasi maksimal **5 keluarga Google Fonts** yang terpakai nyata (`Noto Sans Arabic`, `Public Sans`, `Outfit`, `Lora`, dan `IBM Plex Mono`) dengan `display: "swap"` dan rasio modular **Major Third (~1.25×)**. Seluruh hirarki disusun berurutan dari **ukuran terkecil ke terbesar**:

### 3.1 Skala Tipografi Latin (Terkecil → Terbesar)

| Tingkatan | Kelas / Selector | Keluarga Font | Ukuran Mobile | Ukuran Desktop (PC) | Berat & Gaya | Line Height | Letter Spacing | Penggunaan |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **T1** | `.typo-bab` / Meta (**Floor ≥12px**) | `Public Sans` / `IBM Plex Mono` | `12px` | `12px` | `500–600` | `1.45` | `0.18em` | Penanda bab, eyebrow modal, kode (`MJRC`/`SR`/`01–07`), rekening, label sumbu & countdown (`font-mono-tech tabular-nums-strict`) |
| **T2** | Kontrol UI, Tab & Tombol | `Public Sans` | `13px` (`<input>` wajib `16px`) | `14px` | `600 SemiBold` | `1.35` | `0.01em` | Label tombol aksi, tab navigasi, butir daftar ringkas (`<input>`, `<select>`, `<textarea>` wajib `text-base` di mobile agar Safari iOS tidak auto-zoom) |
| **T3** | `.typo-isi` (Body Copy Utama) | `Public Sans` | `15px` | `17px` | `400 Regular` | `1.50` / `1.62` | `-0.005em` | Seluruh paragraf isi, deskripsi kartu, modal/drawer & poin misi (lebar ideal `48–68ch`) |
| **T4** | Aksen Motto & Kutipan Italic | `Lora` (`font-editorial italic`) | `17px–22px` | `18px–26px` | `400 Italic` | `1.42` | `-0.01em` | Khusus terjemahan motto (*Preloader*, *Hero*, *Footer*) & frasa penekanan manifesto |
| **T5** | Judul Kartu & Artikel (`h4`) | `Outfit` (`font-head`) | `18px` | `20px–22px` | `600 SemiBold` | `1.24` | `-0.018em` | Judul kartu komunitas, kajian, artikel, tenant & fasilitas |
| **T6** | Heading Pilar, Sejarah, Panel & Modal (`.typo-panel`) | `Outfit` (`font-head`) | `20px` | `clamp(22px, 2.2vw, 28px)` | `700 Bold` | `1.16` | `-0.022em` | Pilar Misi, tonggak *Jejak Sejarah*, judul panel fitur & header pop-up/drawer |
| **T7** | Angka Monumental & KPI (`.typo-num`) | `Outfit` (`lining-nums tabular-nums`) | `20px–26px` | `24px–34px` | `700 Bold` | `1.08` | `-0.025em` | Jam adzan, saldo kas, nilai aset, jumlah pos, nomor ruang `01–07`, langkah `01–03` & indeks bab `01–08` |
| **T8** | Manifesto Visi (Bab 02) | `Outfit` + `Lora` | `24px` | `clamp(28px, 2.8vw, 40px)` | `500` + `italic` | `1.20` | `-0.028em` | Pernyataan manifesto Visi Bab 02 dengan italic emas hangat |
| **T9** | `.typo-subbab` (`h2`/`h3`) | `Outfit` (`font-head`) | `clamp(26px, 7.2vw, 34px)` | `clamp(30px, 4vw, 50px)` | `700 Bold` | `1.05` | `-0.032em` | Judul utama setiap bab & sub-bab (Bab 02–08) |
| **T10** | `h1` (Hero Display Monumental) | `Outfit` (`font-head`) | `clamp(38px, 8.8vw, 46px)` | `clamp(48px, 5vw, 68px)` | `800 ExtraBold` | `1.02` | `-0.038em` | Judul utama *Masjid Jami Royal Campaka* di Bab 01 |

> [!NOTE]
> **Konsistensi Pop-up, Drawer & Formulir:** Seluruh overlay (`ActionFormsDrawer`, `SerambiDrawer`, `FinanceAssetsDrawer`, `QrisModal`, `MediaModals`, `DkmDrawer`, serta `Indeks 8 Bab`) wajib menggunakan `font-head` / `.typo-panel` (`Outfit`) untuk judul, `.typo-bab` untuk eyebrow, `.typo-isi` untuk deskripsi, `.typo-num` untuk angka indeks/hitungan, dan `font-mono-tech tabular-nums-strict` untuk kode/rekening/nominal teknis.

> [!CAUTION]
> **Aturan Keras Ukuran Minimal:** Tidak ada satu pun elemen teks di seluruh aplikasi yang boleh berukuran di bawah **`12px`**. Input formulir mobile wajib **`>= 16px` (`text-base`)** untuk mencegah *auto-zoom* pada Safari iOS.

### 3.2 Skala Tipografi Arab (`Noto Sans Arabic`, `lang="ar" dir="rtl"`, Terkecil → Terbesar)

Seluruh teks Arab menggunakan kelas semantik terstandar dengan `font-family: var(--font-arabic), sans-serif; direction: rtl; unicode-bidi: isolate;` tanpa font Arab tambahan:

| Tingkatan | Kelas CSS | Ukuran Mobile | Ukuran Desktop (PC) | Berat | Line Height | Lokasi Pemakaian |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **A1** | `.typo-ar-pillar` | `22px` | `26px` | `600` | `1.55` | Penanda Arab 3 Pilar Misi (`مُؤَثِّرٌ`, `مُمَكَّنٌ`, `خِدْمَةُ الأُمَّةِ`) di Bab 02 |
| **A2** | `.typo-ar-footer` | `24px` | `clamp(24px, 2.4vw, 32px)` | `600` | `1.60` | Kaligrafi motto penutup di Footer |
| **A3** | `.typo-ar-preloader` | `24px` | `clamp(24px, 2.8vw, 38px)` | `700` | `1.60` | Kaligrafi pembuka di Preloader |
| **A4** | `.typo-ar-display` | `26px` | `clamp(26px, 3.1vw, 42px)` | `700` | `1.50` | Kaligrafi motto utama di Hero Bab 01 |

---

## 4. Tata Letak, Spasi Vertikal & Aturan Garis Pemisah

- **Breakpoints Resmi:** `320px` (ponsel kecil), `390px` (ponsel standar), `768px` (tablet), `1024px` (laptop), `1440px` (desktop lebar).
- **Wadah Konten Seragam:** Seluruh 8 bab dibatasi seragam di `mx-auto max-w-7xl px-4 sm:px-6` (lebar konten desktop `1232px` pada `1440px`). Zero horizontal overflow (`overflow-x: clip` pada `body`).
- **Hirarki Spasi Vertikal (*Law of Proximity*):**
  - **L1 — Padding Bab (Atas & Bawah):** `py-16 sm:py-20 lg:py-24` (`64px` mobile → `96px` desktop).
  - **L2 — Perpindahan Sub-bab (dengan 1 garis `border-t`):** `mt-12 border-t pt-12 sm:mt-14 sm:pt-14` (`48px` mobile → `56px` simetris desktop).
  - **L3 — Antar Blok dalam 1 Sub-bab:** `mt-8 sm:mt-10` (`32px` → `40px`).
  - **L4 — Judul Bab / Sub-bab ke Konten Pertama:** `mt-6 sm:mt-8` (`24px` → `32px`).
- **Kaidah Heading (`heading-rhythm`):** Penanda bab `.typo-bab` ditempatkan di dalam elemen `<h2>` sebagai `<span className="typo-bab mb-2.5 block ...">` sehingga ruang di atas `<h2>` (`64–96px`) selalu jauh lebih besar daripada ruang ke konten di bawahnya (`24–32px`).
- **Aturan Garis Pemisah:**
  1. Perpindahan **Bab** (Dark ↔ Light) **tidak memakai garis horizontal lurus yang kaku** — setiap pergantian warna latar belakang antara bab menggunakan **gradient fade** vertikal halus (`bg-gradient-to-b`).
  2. Perpindahan **Sub-bab** dalam 1 bab memakai **tepat 1 garis `border-t`** sejajar batas dalam `max-w-7xl` (tidak pernah *full-bleed*).
  3. **Dilarang keras** memberi `border-b` tepat di bawah judul Bab / Sub-bab.
  4. **Dilarang `nested-cards`** (kotak kartu ber-border di dalam kartu lain): pisahkan sub-kolom/item internal dengan `divide-x` / `divide-y` garis rambut atau spasi, bukan kartu bertumpuk.

---

## 5. Matriks 5-State (Track A) & Cetak Biru Seksi (Track B)

### 5.1 Matriks 5-State Wajib (Komponen Interaktif Track A)

| Komponen | Default / Populated | Loading | Empty | Error | Offline / Edge Cases |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Jadwal Sholat Harian (Bab 01)** | Kartu terangkat (`bg-paper`) di dalam area hijau zamrud Bab 01 berisi 6 waktu sholat WIB (`14–15px` label Indonesia + `24–30px` angka `tabular-nums`, tanpa tulisan Arab/iqamah) + highlight waktu aktif | SSR langsung merender nilai jadwal tanpa lompatan tata letak (*0 CLS*) | Fallback ke waktu berikutnya (Subuh hari esok) bila seluruh waktu hari ini lewat | Waktu sholat aktif disorot tanpa mengubah tinggi kolom kartu | Teks panjang/zoom 200% memakai grid responsif `grid-cols-2 sm:grid-cols-3 lg:grid-cols-6` |
| **Dasbor Transparansi & Laci Kas (Bab 06)** | Tab Kas (Grafik Arus Kas 6 Bulan + Aktivitas Terbaru) & Program Khusus + KPI rolling counter | Tab berubah instan secara sinkron tanpa layout jump | `Buku Kas` / `Aset` filter kosong menampilkan penjelasan + tombol `"Reset Filter"` (`min-h-11`) | Gagal `navigator.clipboard` memunculkan toast berisi teks nomor rekening untuk disalin manual | Angka hingga miliaran Rupiah memakai `tabular-nums` dan scroll horizontal aman untuk grafik arus kas |
| **Galeri Dokumentasi (Bab 07)** | Grid foto kegiatan & perkembangan fisik + modal detail | `next/image` berasio tetap `aspect-[16/10]` mencegah CLS | Filter kosong menampilkan kotak status & tombol `"Tampilkan Semua Media"` | Modal tetap aman jika gambar gagal dimuat dengan latar `#051612` | Judul 2–3 baris dan modal scrollable `max-h-[90dvh]` |
| **Direktori Serambi Royal (Bab 04)** | Katalog 12 tenant + laci filter kategori | Instan dari data lokal | Kategori tanpa tenant menampilkan empty state + tombol `"Reset Filter"` | WhatsApp eksternal dibuka dengan `rel="noopener noreferrer"` | Nama panjang membungkus aman tanpa memotong tombol tutup |
| **Formulir Peminjaman & Pendaftaran (`ActionFormsDrawer`)** | Form validasi lengkap + riwayat 10 pengajuan terakhir di `localStorage` | Reset key per preset agar state form selalu bersih | Tanpa riwayat menampilkan pesan `"Belum ada riwayat pengajuan di perangkat ini."` | `noValidate` + `role="alert"` menampilkan pesan kesalahan bahasa manusia & menjaga input user tetap utuh | Bila `localStorage` diblokir (*private mode*), tetap lanjut membuat tautan WhatsApp dengan satu toast pemberitahuan; string 60+ karakter dilindungi `break-words` |
| **Peta Lokasi (Bab 08)** | Peta vektor arsitektur statis Campaka ber-zero-tracking sebagai default | Pergantian sketsa ↔ OpenStreetMap mempertahankan tinggi tetap `min-h-[300px]` | Selalu tersedia tombol `"Buka Google Maps"` | Jika iframe OSM disembunyikan di balik modal aktif (`hideIframeBehindOverlay`), mencegah tumpang-tindih fokus | Iframe dimuat *lazy* hanya atas klik pengguna |

### 5.2 Cetak Biru Seksi (Track B — Alur 8 Bab)
1. **Bab 01 (Gelap + Kartu Jadwal Krem):** Hero editorial dengan foto fasad masjid sebagai latar belakang penuh pada mobile dan split-bleed di sisi kanan pada desktop (teks rata kiri: *Masjid Jami Royal Campaka* + motto Arab `Noto Sans Arabic`, tanpa sorotan agenda, tombol `Kajian & Program` + `Salurkan Infaq & QRIS`), serta kartu `bg-paper` yang dinaikkan utuh di area zamrud Bab 01 berisi 6 waktu sholat harian (jam adzan + nama Indonesia diperbesar tanpa tulisan Arab & keterangan iqamah), ditutup transisi gradient fade menuju Bab 02.
2. **Bab 02 (Krem):** *Visi dan Misi* (manifesto scroll-highlight + 3 pilar bermakna Arab) → *Jejak Sejarah* (kurva hijau zamrud 7 tonggak 2022–2025 responsif PC & mobile) → *Pengurus di Balik Masjid* (tab 3 jajaran + stepped 5-slot carousel `1/4 — 1/2 — Full — 1/2 — 1/4` dengan nama & jabatan langsung pada kartu aktif tanpa keterangan tambahan).
3. **Bab 03 (Gelap):** *Ruang Amanah Masjid* (pinned horizontal track di desktop) → *Perpustakaan Masjid & Program Literasi Umat*.
4. **Bab 04 (Krem):** *Lembaga dan Organisasi* (3 kartu potong sudut khas TPA, UPZ, Rema) → *Komunitas & Serambi Royal* (bento grid asimetris `7:5` / `5:7` ber-overlay fotografi penuh yang menyatukan 4 komunitas + flagship UMKM Serambi Royal).
5. **Bab 05 (Gelap):** *Kajian dan Upskilling* (3 tab) → *Jejak Dakwah* (daftar artikel + pratinjau sticky) → *Link Kebaikan* (4 tautan resmi).
6. **Bab 06 (Krem):** *Transparansi Amanah Umat* (4 KPI, grafik kas, rekening & QRIS, rekap aset jujur tanpa ambulans).
7. **Bab 07 (Gelap):** *Galeri Dokumentasi Masjid* (filter 3 kategori + lightbox modal).
8. **Bab 08 (Krem) + Footer (Gelap):** *Melayani Umat Sepenuh Hati* (2 layanan ZISWAF & Santunan, Dual Form Hub, Alamat + Peta Sketsa/OSM) → *Footer Monumental*.

---

## 6. Standar Gerak, Mobile-Native & Anti-Pattern Terlarang

### 6.1 Aturan Gerak (*Emil Kowalski Motion Physics*)
- **Properti Terkomposisi GPU Saja:** Animasi UI wajib memakai `transform`, `opacity`, atau `clip-path`. Dilarang menganimasikan `height`, `width`, `top`, `left`, atau `box-shadow` (contoh: indikator aktif `ChapterRail` memakai `scale-y` via `transform` dan bilah progres gulir `Navbar` memakai `scaleX`).
- **Koreografi Tipografi & Seksi:**
  - *Typewriter Effect (`TypewriterText`)* diterapkan **khusus pada 13 judul Sub-bab (`.typo-subbab`)** — 7 sub-bab utama Bab 02–08 (*Visi dan Misi*, *Ruang Amanah Masjid*, *Lembaga dan Organisasi*, *Kajian dan Upskilling*, *Transparansi Amanah Umat*, *Dokumentasi Masjid*, *Melayani Umat Sepenuh Hati*) dan 6 sub-bab lanjutan (*Jejak Sejarah*, *Pengurus di Balik Masjid*, *Perpustakaan Masjid & Program Literasi Umat*, *Komunitas & Serambi Royal*, *Jejak Dakwah*, *Link Kebaikan*) — dengan lapisan ghost anti-CLS dan kursor memudar setelah selesai mengetik.
  - *RTL Calligraphy Reveal* membuka aksara Arab dari kanan ke kiri; tab Bab 05–07 memakai *sliding active pill* seragam dan transisi *crossfade*; jalur vektor Peta Sketsa Bab 08 digambar bertahap.
- **Kurva & Durasi:** `ease-out` / `cubic-bezier(0.22, 1, 0.36, 1)` untuk kemunculan drawer (`220ms`) dan modal (`180ms`); kontrol mikro `150ms–200ms`; *CTA sheen* halus hanya aktif di perangkat pointer presisi (`@media (hover: hover)`).
- **Aksesibilitas Gerak Sistem:** Wajib menghormati `@media (prefers-reduced-motion: reduce)` dari perangkat pengguna (seluruh animasi scroll/GSAP, Typewriter, dan Framer Motion otomatis langsung menuju kondisi akhir terbaca).

### 6.2 Standar Mobile-Native
- Efek `:hover` interaktif dikhususkan untuk pointer halus (`@media (hover: hover) and (pointer: fine)` bila menyebabkan sticky state) dan `-webkit-tap-highlight-color: transparent`.
- Target sentuh minimal **`44×44px` (`min-h-11 min-w-11`)** pada seluruh tombol, tab, dan tautan penting.
- Memakai `min-h-dvh` (bukan `100vh`) serta padding `env(safe-area-inset-top/bottom)`.

### 6.3 Daftar Larangan Mutlak (*Anti-Patterns*)
1. **Dilarang teks kontras rendah (`< 4.5:1`):** Elemen yang belum ter-scroll (seperti *Jejak Sejarah* sebelum garis menyentuh simpul atau kata Manifesto) **tidak boleh** diturunkan ke `opacity < 0.55` jika menjatuhkan kontras di bawah 4.5:1.
2. **Dilarang `nested-cards`:** Tidak menumpuk kartu ber-border di dalam kartu lain.
3. **Dilarang `transition-all`** maupun animasi CSS berulang tanpa henti (`animate-pulse` / `animate-bounce` / infinite CSS keyframes).
4. **Dilarang mengarang klaim palsu:** Tidak ada ambulans (masjid belum memilikinya), tidak ada tautan YouTube fiktif (masjid belum memiliki channel), tidak ada metrik kinerja atau promo rekayasa.

---

---

## Visual and motion language

```yaml
direction:
  id: royal-campaka-architectural-sanctuary
  name: Royal Campaka Architectural Sanctuary
  status: chosen
  philosophy: >-
    Ketenangan masjid yang berwibawa dan hangat: permukaan datar krem batu kapur (#F6F2EA) dan hijau zamrud malam (#071E19) berpadu aksen emas lembut (#C8A253 / #734D14) dengan keterbacaan WCAG AAA dan aksara Arab Noto Sans Arabic.
  colour:
    scheme: alternating-emerald-and-limestone
    palette: ["#071E19", "#0D2B24", "#051612", "#0F4C3A", "#F6F2EA", "#FAF8F4", "#ECE5D8", "#14231D", "#43544D", "#C8A253", "#E5C77F", "#734D14", "#991B1B", "#FEF2F2", "#FCA5A5"]
  type:
    families: ["Noto Sans Arabic", "Public Sans", "Outfit", "Lora", "IBM Plex Mono"]
    figures: tabular-nums
  shape:
    radius: [8, 12, 16, 20, 24, 28, 9999]
  motion:
    easing: cubic-bezier(0.22, 1, 0.36, 1)
    durations: [75, 180, 200, 220, 250, 300, 350, 500, 650, 700, 850, 900]
    reducedMotion: prefers-reduced-motion
  avoid: ["transition-all", "nested-cards", "low-contrast-opacity", "infinite-css-pulse", "sub-12px-text"]
```

---

## Learned Corrections

- **Hapus konten fiktif & klaim berlebih:** Hapus layanan ambulans & aset ambulans serta tautan YouTube karena masjid belum memilikinya.
- **Kesederhanaan kartu:** Hapus sub-teks redundant (estimasi *menit baca*, jumlah anggota komunitas, kapasitas/jam di *7 Ruang Amanah*, kaligrafi Arab dekoratif kanan Bab 04 & 06, serta bagan lengkap DKM).
- **Aturan garis & spasi:** Hapus seluruh `border-b` di bawah judul bab/sub-bab; tampilkan 1 garis pemisah hanya pada perpindahan sub-bab sejajar `max-w-7xl`; padatkan ruang kosong mati di Bab 02 Visi→Misi (`40px`), kurva *Jejak Sejarah*, dan *7 Ruang Amanah Masjid*.
- **Jejak Sejarah Hijau Zamrud:** Gunakan 7 tonggak sejarah asli (Desember 2022 – Desember 2025) dengan garis dan aksen tipografi hijau zamrud (`#0F4C3A`) yang serasi pada desktop maupun mobile.
- **Akurasi & Visibilitas ChapterRail:** Gunakan deteksi scroll berbasis viewport anchor agar bab ter-pin (Bab 03) terdeteksi akurat di atas wadah pil kontras tinggi dengan target sentuh 44×44px (`min-h-11 min-w-11`).
- **Audit Release Phase 5:** Bersihkan seluruh sisa referensi YouTube & ambulans di modal galeri, laporan kas/program, fasilitas, dan CSP; tambahkan halaman `/kebijakan-privasi`; validasi tanggal & kuantitas integer pada formulir; serta hilangkan `nested-cards` dan ketidaksesuaian `heading-hierarchy`.
- **Unifikasi Tipografi & Angka Menyeluruh:** Pindahkan seluruh judul & angka display/KPI/jadwal di Bab 01, Bab 05, Navbar/Footer, serta 6 pop-up/drawer (`ActionFormsDrawer`, `SerambiDrawer`, `FinanceAssetsDrawer`, `QrisModal`, `MediaModals`, `DkmDrawer`) dari `Cormorant Garamond` ke `Manrope` (`.typo-num` dengan `lining-nums tabular-nums` dan `font-head`), standar isi/eyebrow ke `Onest` (`.typo-isi` & `.typo-bab`), dan angka/kode teknis ke `JetBrains Mono` (`font-mono-tech tabular-nums-strict`), sementara `Cormorant Garamond` (`font-editorial italic`) dikhususkan pada 4 aksen motto italic & manifesto.
- **Penyempurnaan Hero, Bento Grid Bab 04, & Pertukaran Bab 05↔06:** Sub-bab *Komunitas & Serambi Royal* Bab 04 memakai 1 Bento Grid asimetris ber-overlay foto penuh (`7:5` + `5:7`); Bab 05 dan Bab 06 ditukar tema & urutannya (Bab 05 gelap = Kajian & Dakwah, Bab 06 terang = Transparansi Amanah); Hero Bab 01 memakai split-bleed arsitektur + kartu jadwal sholat terangkat di area zamrud; tombol manual Mode Tenang dihapus (otomatis mengikuti OS `prefers-reduced-motion`); seluruh font Arab beralih ke `Noto Sans Arabic`; dan motto Arab di Footer rata kiri.
- **Pembaruan Skala Tipografi Modular (Terkecil → Terbesar):** Bagian 3 `DESIGN.md` disusun ulang dari terkecil ke terbesar (**T1–T10** & **A1–A4**) menggunakan kombinasi baru **Outfit** (`500–800` untuk Hero Display, sub-bab, kartu, panel & angka `tabular-nums`), **Public Sans** (`15px/17px` isi dengan `line-height 1.62` serta tombol UI), **Lora** (aksen motto italic yang lebih tegas dibanding Cormorant), **IBM Plex Mono** (kode & nominal teknis), dan **Noto Sans Arabic** (`22px` → `42px`). Seluruh warna form & drawer (`bg-limestone`, `bg-paper`, `bg-sand`, serta token CSS semantik `--color-danger-*`) dan judul pop-up/drawer `.typo-panel` diseragamkan 100% sesuai `DESIGN.md`.
