# Panduan Instalasi & Konfigurasi Awal TV Box Android

Dokumen ini menjelaskan langkah pemasangan aplikasi **Masjid Signage TV** (`id.masjid.signage.tv`) pada Android TV atau STB Android TV Box agar menyala otomatis setiap kali listrik masjid kembali menyala setelah pemadaman.

## 1. Prasyarat Perangkat Keras & Awal

1. **Android TV / STB** minimum Android 7.0 Nougat (API 24) hingga Android 16 (API 36), resolusi layar Landscape `1280x720` (HD) atau `1920x1080` (Full HD).
2. **Remote D-Pad** berfungsi (Panah Atas/Bawah/Kiri/Kanan, tombol `OK/Center`, dan `Back`). Layar sentuh tidak diperlukan.
3. **Uji Baterai RTC (Sangat Disarankan sebelum Pemasangan Tetap)**:
   - Hubungkan STB ke Wi-Fi agar jam sistem tersinkron.
   - Cabut kabel listrik STB selama 10 menit dalam kondisi Wi-Fi mati, lalu colok kembali.
   - Bila jam STB kembali ke tahun `1970`, perangkat tidak memiliki baterai RTC aktif. Aplikasi sudah dilengkapi **Modal Atur Jam Darurat D-Pad** (`TrustedClock` K-07), namun perangkat ber-RTC asli tetap lebih nyaman untuk operasi offline penuh.
4. Hubungkan STB ke HDMI TV masjid dan atur TV agar otomatis berpindah/tetap pada input HDMI tersebut (atau aktifkan HDMI-CEC pada pengaturan TV).

## 2. Pemasangan APK ke Android TV Box

### Opsi A: Sideload via USB Flashdisk / File Manager TV
1. Salin file APK rilis (`app-release-signed.apk`) atau debug (`app-debug.apk`) ke flashdisk USB.
2. Pada STB, buka Pengaturan > Keamanan / Akses Khusus > **Instal Aplikasi Tidak Dikenal** untuk aplikasi File Manager yang digunakan.
3. Buka file APK dari flashdisk dan pilih **Pasang (Install)**.

### Opsi B: Instalasi via ADB dari Laptop Teknisi
```powershell
adb connect <IP_TV_BOX>:5555
adb install -r path\ke\app-release-signed.apk
```

## 3. Konfigurasi Setup Wizard Pertama Kali

Saat aplikasi pertama kali dibuka, tampil **Setup Wizard** dengan dua mode pilihan:

### Pilihan A: Hubungkan ke Portal Web DKM (Disarankan)
1. Pastikan TV terhubung ke Wi-Fi/LAN internet.
2. Sorot kartu **"Hubungkan ke Portal Web DKM"** dengan panah D-Pad dan tekan `OK`.
3. Layar menampilkan **6 digit Kode Pairing** (berlaku 10 menit).
4. Ketua DKM membuka `https://royalcampakamosque.web.app/perangkat` dari HP atau laptop, memasukkan kode 6 digit dan label TV (contoh: `TV Ruang Utama`), lalu menekan **Pasangkan Perangkat**.
5. TV otomatis mengunduh profil masjid (`Masjid-royal-campaka`), hash PIN TV dari Portal DKM, jadwal sholat, pengumuman, kas ringkas, serta poster/video lalu masuk ke layar utama.

### Pilihan B: Mode Lokal Mandiri (Tanpa Internet)
1. Pilih **"Mode Lokal Mandiri"** di Setup Wizard.
2. Isi Nama Masjid, Alamat Singkat, dan pilih preset wilayah hisab (bawaan: `Kab. Purwakarta`).
3. Buat **PIN Admin TV 6 digit** melalui keypad D-Pad di layar (fokus awal berada pada tombol angka `5`), lalu konfirmasi PIN yang sama.
4. Pengaturan disimpan lokal dengan enkripsi `PBKDF2-HMAC-SHA256`.

## 4. Aktivasi Auto-Start 3 Lapis (Solusi K-04 Android 10 s.d. 16)

Android 10 ke atas memblokir aplikasi yang membuka layar sendiri setelah boot kecuali memenuhi syarat resmi sistem operasi. Pastikan langkah berikut dilakukan saat instalasi di lokasi:

1. **Lapis 1 (Default HOME Launcher, Utama)**:
   - Di Setup Wizard atau Pengaturan Android (`Apps > Default apps > Home app`), pilih **Masjid Signage TV** sebagai **Home Launcher Default (Selalu / Always)**.
   - Efek: Begitu STB selesai booting setelah mati listrik, OS langsung menjalankan Masjid Signage TV bahkan sebelum siaran `BOOT_COMPLETED` terkirim, dan otomatis menghidupkan ulang aplikasi jika terjadi *crash*.
2. **Lapis 2 (Izin Overlay `SYSTEM_ALERT_WINDOW`, Cadangan Android 10-16)**:
   - Di Setup Wizard bagian bawah (*Perlindungan Auto-Start*), pilih tombol **"Izinkan Overlay"** lalu aktifkan **"Tampilkan di atas aplikasi lain"** untuk *Masjid Signage TV*.
   - Efek: Memberikan pengecualian resmi Background Activity Launch (BAL) bagi `BootReceiver` jika pabrikan STB mengunci *launcher* bawaan agar tidak dapat diganti.
3. **Lapis 3 (`BootReceiver` `directBootAware`)**:
   - Sudah aktif otomatis di latar belakang untuk sinyal `LOCKED_BOOT_COMPLETED`, `BOOT_COMPLETED`, dan `QUICKBOOT_POWERON`.

## 5. Verifikasi Pasca-Pemasangan

Lakukan pemeriksaan cepat berikut sebelum meninggalkan masjid:
1. Cabut adaptor listrik TV Box selama 10 detik, lalu colok kembali. Pastikan **Masjid Signage TV** langsung tampil otomatis tanpa mengklik ikon di beranda STB.
2. Tekan tombol `Back` pada remote di layar utama; pastikan layar utama tidak keluar ke menu STB.
3. Putuskan koneksi Wi-Fi TV sementara, pastikan jadwal sholat dan kutipan mutiara tetap tampil tanpa kotak *error* di tengah layar (hanya indikator titik status kecil di kiri atas berubah menjadi abu-abu).
