# Checklist Penerimaan Perangkat Keras & Pengujian Lapangan

Gunakan checklist ini sebelum pemasangan permanen unit Android TV / STB dan saat serah terima kepada DKM Masjid.

## 1. Spesifikasi Dasar & Uji Baterai RTC 10 Menit (Wajib)

- [ ] **Resolusi Output HDMI**: Terkunci pada Landscape 16:9 (`1280x720` atau `1920x1080`) tanpa pemotongan overscan melebihi 5%.
- [ ] **Uji Baterai RTC (10 Menit Tanpa Daya & Tanpa Internet)**:
  1. Hubungkan STB ke Wi-Fi dan pastikan jam sistem terbaca akurat sesuai WIB (`UTC+7`).
  2. Putuskan Wi-Fi/kabel LAN pada STB.
  3. Cabut adaptor daya listrik STB selama **10 menit penuh**.
  4. Colok kembali adaptor listrik dalam keadaan Wi-Fi masih mati.
  5. Periksa hasil:
     - **LULUS**: Jam STB masih menyimpan tanggal/tahun saat ini -> perangkat mempunyai baterai RTC aktif.
     - **BUTUH PENANGANAN**: Jam reset ke tahun `1970` -> Aplikasi otomatis memunculkan **Modal Atur Jam Darurat D-Pad** (`TrustedClock` K-07). Disarankan mengganti unit STB jika memungkinkan, atau beri catatan khusus kepada marbot cara mengisi tanggal/jam lewat Modal Atur Jam Darurat bila listrik padam saat internet mati.

## 2. Verifikasi Auto-Start 3 Lapis (K-04)

- [ ] **Lapis 1 (`HOME` Launcher)**: `Masjid Signage TV` telah disetel sebagai aplikasi Home bawaan ("Selalu / Always").
- [ ] **Lapis 2 (`SYSTEM_ALERT_WINDOW`)**: Izin "Tampilkan di atas aplikasi lain" berstatus **AKTIF** (verifikasi juga lewat Panel Admin TV > Modul 11 Diagnosa Sistem: `Overlay K-04: OK`).
- [ ] **Lapis 3 (Cabut-Colok Daya)**: Setelah adaptor listrik dicabut 10 detik dan dicolok kembali, aplikasi tampil penuh di layar TV dalam **`< 5 detik`** (AC-03) tanpa memilih ikon secara manual.
- [ ] **Kunci Kiosk**: Menekan tombol `Back` di layar utama tidak menutup aplikasi.

## 3. Verifikasi Operasi Offline, SQLite WAL & Akurasi Jadwal

- [ ] **Uji Cabut Router (AC-03)**: Putuskan Wi-Fi/internet lalu restart STB. Pastikan jadwal sholat, kartu waktu khusus (`Imsak`, `Terbit`, `Dhuha`), kutipan hadits, running text, laporan kas, serta poster lokal yang berstatus `VERIFIED` tetap tampil tanpa pesan error di layar.
- [ ] **Mode Demo & Audio (AC-04)**: Jalankan Panel Admin TV (5x `OK`) > **Modul 12 (Mode Demo)** untuk menguji:
  - Transisi `Pre-Adhan -> Adhan` (audio Tarhim terdengar lembut bila diaktifkan, disusul nada `Beep` saat masuk waktu adzan).
  - Transisi `Pre-Iqamah -> Sholat` (lingkaran countdown terbaca jelas dari belakang ruangan, lalu meredup obsidian khusyuk `#070A08` setelah `Beep`).
  - Simulasi `Mode Hening Khutbah Jumat` (label Zuhur menjadi **JUMAT**, langsung ke layar tenang setelah Adzan).
  - Matikan kembali Mode Demo sebelum serah terima.

## 4. Verifikasi 100% Navigasi Remote TV (AC-06)

- [ ] **Pemicu Rahasia**: Menekan `OK` 5 kali berturut-turut dalam `<= 3 detik` membuka layar PIN 6 digit.
- [ ] **Lockout Keamanan (K-05)**: Salah PIN 5 kali berturut-turut mengunci akses 5 menit dan tetap terkunci meski STB di-restart.
- [ ] **Navigasi 12 Modul & Keyboard D-Pad**: Teknisi/pengurus dapat menelusuri seluruh 12 modul serta mengetik nama masjid, petugas Jumat, kutipan, atau running text **hanya memakai tombol panah D-Pad dan `OK`** melalui keyboard on-screen bawaan aplikasi.

## 5. Uji Stabilitas Memori & Kuota Gratis (AC-01 & AC-05)

- [ ] **Pengukuran RAM PSS via ADB** (jalankan `.\tools\soak\monitor_pss.ps1` pada unit uji RAM `<= 1 GB`):
  - Slideshow gambar/teks: `total_pss_mb < 120 MB`.
  - Video MP4 `720p H.264`: `total_pss_mb < 165 MB`.
  - Tren 72 jam: grafik datar tanpa peningkatan heap atau *force close* di `event_log`.
- [ ] **Audit Bandwidth Storage (AC-05)**: Setelah poster/video berstatus `VERIFIED`, dalam 24 jam pemakaian tanpa perubahan konten di portal, pemakaian unduhan Supabase Storage oleh TV = `0 Bytes`.

---

## Berita Acara Serah Terima Unit

- **Mosque ID**: `________________________`
- **Model STB / Versi Android**: `________________________`
- **Status Baterai RTC (10 mnt offline)**: `[ ] Lulus (Menyimpan Waktu)   [ ] Tidak Ada RTC (Pakai Modal Jam Darurat)`
- **Tanggal & Paraf Teknisi / Ketua DKM**: `________________________`
