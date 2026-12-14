# Runbook Pemeliharaan, Pengujian & Build Rilis Produksi

Dokumen ini merangkum prosedur build APK rilis Android TV, deployment Web Portal & Firebase Rules, pengujian otomatis di lingkungan CI/lokal, uji ketahanan perangkat (*soak test*), serta penanganan gangguan umum.

---

## 1. Kompilasi APK Produksi Android TV (R8 + Resource Shrinking)

Proyek Android TV di `android-tv/` dikompilasi memakai Gradle `9.9.1`, JDK 17, AGP `9.5.1`, dan Kotlin `2.4.21`.

### A. Build Release APK (Unsigned / Sideload)
```powershell
cd android-tv
.\gradlew.bat :app:assembleRelease
```
Keluaran APK R8 minified berada di `android-tv/app/build/outputs/apk/release/app-release-unsigned.apk`.

### B. Penandatanganan APK untuk Produksi
Jangan pernah menyertakan berkas `.jks`/`.keystore` ke dalam repositori Git (sudah diblokir di `.gitignore`). Buat keystore satu kali secara lokal di luar repo atau simpan di brankas tim:

```powershell
keytool -genkey -v -keystore C:\keys\masjid-signage-release.jks -alias signage -keyalg RSA -keysize 2048 -validity 10000
```

Lalu tandatangani APK menggunakan `apksigner` Android SDK Build Tools (`36.0.0`):
```powershell
C:\Android\Sdk\build-tools\36.0.0\apksigner.bat sign `
  --ks C:\keys\masjid-signage-release.jks `
  --ks-key-alias signage `
  --out app-release-signed.apk `
  android-tv\app\build\outputs\apk\release\app-release-unsigned.apk
```

---

## 2. Deployment Web Portal & Aturan Keamanan Firebase

### A. Build & Deploy Hosting PWA (`https://royalcampakamosque.web.app`)
```powershell
cd web-portal
npm run lint
npm test
npm run build

cd ..\firebase
npm run deploy:hosting
```

### B. Deploy Rules & Inisialisasi Masjid Baru
Pastikan JDK 21 tersedia untuk emulator/CLI bila diperlukan:
```powershell
cd firebase
firebase deploy --only database --project signage-project-masjid2
npm run bootstrap
```

---

## 3. Verifikasi Pengujian Otomatis

| Lapisan | Direktori | Perintah Verifikasi | Cakupan Utama |
| :--- | :--- | :--- | :--- |
| **Android TV (13 Modul)** | `android-tv/` | `.\gradlew.bat test assembleDebug` | 730 hari golden dataset Kemenag Purwakarta `<= 1 menit`, `PhaseResolver`, `Pbkdf2Sha256` RFC 8018, `TrustedClock` reset 1970, Room Explicit WAL Mode low-RAM, MockWebServer3 RTDB/MyQuran/Supabase, `SyncEngineIntegrationTest`, `MediaStorageManager`, `SecretTriggerDetector`, `StandbyPixelShift`, `BootReceiver`. |
| **Web Portal PWA** | `web-portal/` | `npm run lint && npm test && npm run build` | ESLint, Vitest (kalkulator siklus & saldo kas, WebCrypto PBKDF2 kompatibel Android, AppShell), build TypeScript + Vite Workbox PWA. |
| **Firebase Rules & Seed** | `firebase/` | `$env:JAVA_HOME="C:\Users\fiora\.jdks\jdk-21.0.13+9"; npm run test:rules` | Isolasi node `/financeLedger` dari TV (K-08), matriks RBAC (`superadmin`, `treasurer`, `content_admin`), klaim undangan email multi-titik. |

---

## 4. Uji Soak Performa & Memori pada Perangkat Uji (AC-01)

Target NFR PRD: konsumsi memori **PSS < 120 MB** saat slideshow gambar dan **< 165 MB** saat memutar video HD pada TV Box RAM `<= 1 GB`.

Saat perangkat Android TV terhubung via ADB (`adb connect <IP>:5555`):
```powershell
# Uji singkat 10 menit sebelum pemasangan permanen:
.\tools\soak\monitor_pss.ps1 -Hours 0.17 -IntervalSeconds 15 -MaxPssMb 120

# Uji soak penuh 72 jam:
.\tools\soak\monitor_pss.ps1 -Hours 72 -IntervalSeconds 60 -MaxPssMb 120
```
Catatan: Uji soak langsung, `adb reboot` cold-start benchmark, dan Baseline Profile capture membutuhkan perangkat Android TV / STB fisik atau emulator TV yang terhubung lewat ADB.

---

## 5. Menjaga Kuota Gratis Firebase & Supabase (K-12)

- **Firebase Spark Plan**: TV memeriksa endpoint ringan `/mosques/{mosqueId}/meta/syncVersion.json` (`~64 byte` dengan header `ETag` / `If-None-Match` -> HTTP `304`) setiap **15 detik (+ jitter acak 0–2 detik)** saat foreground aktif, serta cadangan `SignageSyncWorker` setiap 15 menit. Pengunduhan JSON penuh dan media hanya berjalan saat `syncVersion` naik.
- **Supabase Free Tier Anti-Pause (7 Hari)**:
  - Lapis 1: `SupabaseKeepAliveWorker` pada aplikasi TV menjalankan kueri `GET /rest/v1/keepalive?select=id&limit=1` tiap 24 jam.
  - Lapis 2: GitHub Actions workflow `.github/workflows/supabase-keepalive.yml` memanggil endpoint yang sama setiap 3 hari sebagai cadangan bila semua TV masjid sedang offline. Pastikan secret repository `SUPABASE_PUBLISHABLE_KEY` diisi di pengaturan GitHub Actions.

---

## 6. Tabel Penanganan Masalah Umum (*Troubleshooting*)

| Gejala | Penyebab Umum | Langkah Penanganan |
| :--- | :--- | :--- |
| Titik status di pojok kiri atas header berwarna abu-abu | Router masjid terputus / TV Box offline | Normal di mode offline; jadwal sholat, kas, dan poster lokal tetap berjalan dari Room WAL & storage lokal. Periksa koneksi Wi-Fi TV bila perlu sinkron konten baru. |
| TV memunculkan Modal "Atur Jam Darurat" saat booting | Baterai RTC TV Box kosong/tidak ada dan internet belum tersambung | Atur tanggal dan jam WIB lewat tombol `+`/`-` pada modal lalu simpan; jam otomatis terkunci presisi kembali begitu internet masuk. |
| Poster/Video baru di Web Portal belum muncul di TV | File masih diunduh atau gagal verifikasi SHA-256 / sisa storage `< 200 MB` | Buka Panel Admin TV (5x OK) > **Modul 10 (Daftar Media Lokal)** untuk melihat status `VERIFIED`/`FAILED` & sisa ruang, lalu tekan **Bersihkan Cache Usang** bila perlu. |
| Panel Admin TV terkunci setelah salah input | Proteksi brute-force PIN 5x gagal aktif selama 5 menit | Tunggu hitung mundur 5 menit selesai. Bila lupa PIN, Ketua DKM dapat mengganti PIN TV langsung dari Web Portal menu `/perangkat`. |
| Jadwal sholat API meloncat jauh tidak wajar | Respon API eksternal tidak valid atau selisih `> 10 menit` | `SyncEngine` otomatis menolak jadwal anomali (dicatat sebagai `[HISAB_ANOMALY]` di Diagnosa) dan langsung fallback ke `MeeusPrayerCalculator` offline. |
