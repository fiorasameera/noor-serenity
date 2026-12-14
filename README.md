# Noor Serenity — Digital Signage Masjid

Noor Serenity adalah sistem informasi masjid yang menggabungkan aplikasi Android TV, portal pengelola, situs publik, dan layanan backend. Sistem ini dibuat untuk membantu pengurus menampilkan jadwal ibadah, pengumuman, media dakwah, dan ringkasan kas masjid.

## Komponen

- `android-tv/` — aplikasi signage untuk Android TV dan TV box.
- `web-portal/` — portal PWA untuk pengelola DKM.
- `web-public/` — situs profil dan informasi masjid.
- `firebase/` — aturan database, skrip administrasi, dan pengujian Firebase.
- `supabase/` — migrasi database dan Edge Functions.
- `docs/` — panduan instalasi, operasional, penerimaan perangkat, serta pemeliharaan.

## Menjalankan proyek

Setiap komponen memiliki dependensi dan konfigurasi sendiri. Siapkan kredensial layanan melalui berkas lokal yang diabaikan Git, lalu ikuti panduan pada [`docs/README.md`](docs/README.md) dan README di direktori komponen terkait. Jangan memasukkan file `.env`, kunci penandatangan APK, atau kredensial layanan ke commit.

Untuk aplikasi web, gunakan versi Node.js yang dicantumkan di konfigurasi masing-masing paket. Untuk Android TV, gunakan JDK yang disyaratkan Gradle dan jalankan wrapper dari direktori `android-tv/`.

Untuk build Android TV, masukkan `firebaseApiKey=...` ke `android-tv/local.properties` (berkas ini diabaikan Git), atau set environment variable `FIREBASE_API_KEY`. Gunakan Firebase client API key yang sesuai dengan project; jangan gunakan Gemini API key atau kredensial server di aplikasi klien.

## Dokumentasi

- [Panduan instalasi TV box](docs/panduan-instalasi-tv-box.md)
- [Panduan operasional DKM dan marbot](docs/panduan-operasional-dkm-marbot.md)
- [Checklist penerimaan perangkat keras](docs/checklist-penerimaan-perangkat-keras.md)
- [Runbook pemeliharaan dan uji rilis](docs/runbook-pemeliharaan-dan-uji-rilis.md)
- [Dokumen desain](DESIGN.md)
