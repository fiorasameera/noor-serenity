# Dokumentasi Operasional Digital Signage Masjid Royal Campaka

Direktori ini berisi panduan instalasi perangkat Android TV, pengoperasian harian pengurus DKM dan marbot, serta runbook build rilis, pemeliharaan, dan pengujian sistem **Digital Signage Masjid (Noor Serenity)**.

## Indeks Panduan

| Dokumen | Target Pembaca | Cakupan |
| :--- | :--- | :--- |
| [Panduan Instalasi TV Box](./panduan-instalasi-tv-box.md) | Teknisi / Pengurus IT Masjid | Pemasangan APK ke Android TV / STB, konfigurasi Auto-Start K-04 (`HOME` + `Overlay`), Setup Wizard (Pairing Cloud vs Mode Lokal), dan kalibrasi jam awal. |
| [Checklist Penerimaan Perangkat Keras](./checklist-penerimaan-perangkat-keras.md) | Teknisi & Ketua DKM | Lembar uji baterai RTC 10 menit, verifikasi cabut listrik K-04, navigasi 100% remote TV, & checklist soak PSS. |
| [Panduan Operasional DKM & Marbot](./panduan-operasional-dkm-marbot.md) | Ketua DKM, Bendahara, Seksi Dakwah, Marbot | Cara memakai Web Portal (`https://royalcampakamosque.web.app`), Secret Trigger 5x OK panel admin lokal TV, 12 modul TV, Mode Demo, dan Atur Jam Darurat saat baterai RTC lemah. |
| [Runbook Pemeliharaan & Uji Rilis](./runbook-pemeliharaan-dan-uji-rilis.md) | Developer / Maintainer | Kompilasi APK Release R8 bertanda tangan, eksekusi seluruh test suite (Android TV, Web Portal, Firebase Rules), uji soak RAM 72 jam (`tools/soak`), dan pemantauan kuota gratis. |

## Ringkasan Komponen Aktif

- **Aplikasi Android TV Native (`android-tv/`)**: 13 modul Gradle (`id.masjid.signage.tv`), dukungan API 24 s.d. 36 (`minSdk 24`), jadwal offline Kemenag Purwakarta (`PURWAKARTA_KEMENAG_COMPAT_V1`), SQLite Explicit WAL Mode, dan cache media terverifikasi SHA-256.
- **Web Portal DKM (`web-portal/`)**: PWA React + Vite pada `https://royalcampakamosque.web.app` untuk manajemen Form Signage (`/signage/*`), Kas Keuangan (`/kas/*`), Pengurus (`/pengurus`), dan Perangkat TV (`/perangkat`).
- **Backend Cloud Hibrida (`firebase/` & `supabase/`)**: Firebase project `signage-project-masjid2` (RTDB Split-Root `/mosques` vs `/financeLedger`) dan Supabase Storage bucket `mosque-media` (project `kxyytqbuvfwinwiounce`).
