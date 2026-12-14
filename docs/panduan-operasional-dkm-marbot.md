# Panduan Operasional Pengurus DKM & Marbot

Panduan ini mencakup cara penggunaan **Web Portal DKM** untuk pembaruan konten dan kas masjid, serta **Panel Admin Lokal TV** untuk pengaturan darurat atau uji coba langsung di depan layar masjid.

---

## Bagian A: Mengelola Konten & Kas via Web Portal DKM

Akses melalui browser HP atau laptop pada alamat: **https://royalcampakamosque.web.app**

### Pembagian Peran Pengurus (`/pengurus`)
- **Ketua DKM (`superadmin`)**: Mengelola seluruh menu (Signage TV, Kas Keuangan, daftar Pengurus, pairing Perangkat TV, dan mengubah PIN Admin TV).
- **Admin Signage & Kas (`manager`)**: Mengelola seluruh menu Signage TV dan Kas Keuangan tanpa akses manajemen Pengurus & Perangkat TV.
- **Bendahara (`treasurer`)**: Mengelola seluruh menu Kas Keuangan termasuk sakelar **Tampil Kas TV** (`/kas/tampil-tv`) dan tutup buku periodik.
- **Admin Konten / Dakwah (`content_admin`)**: Mengelola seluruh menu Signage TV (profil, jadwal, suara & tarhim, siaga malam, mutiara hadits, teks berjalan, petugas Jumat, dan galeri media).

### 1. Menu Utama: Signage TV (`/signage/*`)
- **Profil & Logo (`/signage/profil`)**: Nama resmi masjid, alamat singkat, unggah logo, pilihan kota MyQuran v3, dan titik koordinat GPS cadangan offline.
- **Jadwal & Durasi (`/signage/jadwal`)**: Koreksi menit per waktu sholat (`+-30 menit`), penyesuaian tanggal Hijriyah (`+-2 hari`), interval pergantian slide Hero (`10–60 detik`), serta durasi Menjelang Adzan, Adzan, Iqamah, Sholat, dan Khutbah Jumat.
- **Suara & Tarhim (`/signage/audio`)**: Aktif/nonaktifkan lantunan Tarhim (misal sebelum Subuh) serta nada penanda `beep` per waktu sholat, lengkap dengan tombol uji dengar.
- **Siaga Malam (`/signage/siaga`)**: Atur jam mulai meredup (bawaan `22:30`), jam bangun (`03:00`), dan batas **Bangun Lebih Awal Sebelum Subuh** (`wakeEarlyMinutes`, bawaan `15 menit`).
- **Mutiara & Hadits (`/signage/mutiara`)** & **Teks Berjalan (`/signage/running-text`)**: Hingga 10 kutipan dan 10 baris pengumuman aktif yang dapat diurutkan untuk ditampilkan di TV.
- **Petugas Jumat (`/signage/petugas-jumat`)**: Isi tanggal Jumat terdekat, nama Imam & Khatib (disatukan dalam 1 kolom), serta nama Muadzin, beserta aturan tampil (`EVERYDAY` atau `THU_FRI`). Bila belum diisi atau tanggal Jumat sudah lewat, slide otomatis dilewati di TV.
- **Galeri Media (`/signage/media`)**: Unggah poster gambar (otomatis dikompresi menjadi `.webp <= 300 KB`) atau video singkat `.mp4` (`720p H.264`, batas `<= 15 MB`), lengkap dengan opsi tanggal batas tayang (`expiresAt`) yang otomatis menyembunyikan poster kedaluwarsa di TV. TV hanya mengunduh 1 kali berdasarkan hash SHA-256.

### 2. Menu Utama: Kas Keuangan (`/kas/*`)
- **Catat Transaksi (`/kas/input`)**: Input Pemasukan (`IN`) atau Pengeluaran (`OUT`), tanggal, kategori, uraian, dan nominal. Saldo awal/akhir pekan otomatis dihitung ulang ke `financeSummary` TV tanpa membebani TV dengan riwayat buku kas lengkap (`financeLedger`).
- **Riwayat Mutasi (`/kas/riwayat`)**: Cari keterangan, filter per bulan/jenis, koreksi, atau hapus (soft-delete dengan fitur Urungkan) beserta jejak audit pengurus pengubah.
- **Ringkasan Pekan (`/kas/ringkasan`) & Ekspor PNG (`/kas/ekspor`)**: Pratinjau saldo mingguan, fitur **Tutup Buku Periodik** (`financeClosings`) untuk mengunci saldo akhir pekan sebelumnya, serta unduh infografis laporan kas `.png` resolusi tinggi (`1080x1350`) siap dibagikan ke grup WhatsApp jamaah.
- **Tampil Kas TV (`/kas/tampil-tv`)**: Sakelar tampilkan ringkasan kas di Hero Slideshow TV dan pilihan siklus tutup buku mingguan (`Jumat-Kamis` atau `Senin-Minggu`). (Rute lama `/signage/kas-tv` otomatis diarahkan ke sini.)

### 3. Perangkat TV (`/perangkat`)
- Memasangkan STB/TV baru memakai kode 6 digit dari Setup Wizard TV.
- Memantau status RAM (`pssMb`), sisa penyimpanan internal (`freeStorageMb`), dan waktu sinkron terakhir (`lastSyncAt`) dari TV yang aktif.
- Menetapkan atau mengganti **PIN 6 digit Panel Admin TV** tanpa harus mengetik di TV.

---

## Bagian B: Panel Admin Lokal TV (Via Remote Fisik)

Digunakan jika pengurus ingin melakukan penyesuaian langsung di layar TV meskipun tanpa koneksi internet.

### 1. Membuka Panel Admin & Keamanan PIN
1. Pada tampilan utama TV (atau Mode Siaga Malam), tekan tombol **`OK` / `Enter` sebanyak 5 kali berturut-turut dalam waktu maksimal 3 detik**.
2. Papan tombol PIN 6 digit muncul (fokus awal pada angka `5`). Gunakan panah D-Pad dan `OK` untuk memasukkan PIN.
3. **Aturan Proteksi (Lockout)**: Salah memasukkan PIN sebanyak **5 kali berturut-turut** mengunci panel admin selama **5 menit** (status lockout tersimpan persisten di database lokal meskipun listrik dicabut).
4. Jika tidak ada aktivitas remote selama **2 menit**, panel admin otomatis menutup diri dan kembali ke layar signage.

### 2. Daftar 12 Modul Pengaturan TV
1. **Sinkronisasi Manual**: Memaksa penarikan pembaruan data & media dari Firebase dan MyQuran seketika, atau membuka ulang Setup Wizard untuk ganti pairing.
2. **Identitas Masjid**: Ubah nama dan alamat singkat secara lokal (menggunakan prioritas pembaruan per seksi; tidak tertimpa oleh data cloud yang lebih lama).
3. **Koreksi Sholat & Hijriyah**: Tombol `-`/`+` koreksi menit tiap sholat (`+-30 menit`), koreksi Hijriyah (`+-2 hari`), opsi pergantian hari Hijriyah di Magrib, dan pilihan sumber (`AUTO` / `INTERNAL_MEEUS` / `MYQURAN`).
4. **Durasi Fase & Audio**: Atur durasi Pre-Adhan, Adzan, Iqamah per 5 waktu sholat fardhu, Sholat berjamaah, serta sakelar & uji suara `Beep` / `Tarhim`.
5. **Mode Siaga Malam**: Aktif/nonaktifkan layar hitam hemat daya malam hari, ubah jam tidur/bangun, dan batas bangun sebelum Subuh.
6. **Tampilkan Laporan Kas**: Sakelar tampil/sembunyi kartu laporan kas mingguan.
7. **Petugas Jumat**: Ubah langsung nama Imam & Khatib serta Muadzin di TV.
8. **Kata Mutiara**: Tambah, nonaktifkan, atau hapus kutipan hadits/nasihat lokal.
9. **Running Text**: Tambah, nonaktifkan, atau hapus pengumuman berjalan lokal.
10. **Daftar Media Lokal**: Pantau file poster/video berstatus `VERIFIED`, `PENDING`, atau `FAILED`, kapasitas bebas internal TV, serta tombol bersihkan cache usang.
11. **Diagnosa Sistem**: Lihat penggunaan RAM PSS actual (MB), sisa ruang penyimpanan internal, status kalibrasi jam (`TrustedClock`), status izin Overlay K-04, tombol **"Atur Jam Darurat (WIB)"**, dan log 2.000 kejadian terakhir.
12. **Mode Demo (Gladi Resik)**: Jalankan simulasi langsung tanpa menunggu jam sholat asli untuk menguji suara dan perpindahan layar (`Pre-Adhan -> Adhan (10 dtk)`, `Adhan Sekarang`, `Pre-Iqamah -> Sholat (10 dtk)`, `Mode Hening Khutbah Jumat`). Jangan lupa tekan **"Hentikan Mode Demo"** setelah selesai uji coba.

### 3. Penanganan Jam Reset Tahun 1970 (Modal Atur Jam Darurat)
Apabila terjadi mati listrik lama pada TV Box tanpa baterai RTC dan router internet belum menyala, TV mendeteksi jam sistem mundur dan menampilkan **Modal Atur Jam & Tanggal Darurat (WIB)** secara otomatis.
- Atur kolom **Tanggal, Bulan, Tahun, Jam, Menit** menggunakan panah remote `+`/`-` lalu tekan **Simpan Jam Darurat**.
- Begitu internet kembali pulih, `TrustedClock` otomatis mengkalibrasi detik secara presisi lewat SNTP / HTTP `Date` server tanpa perlu mengubah pengaturan lagi.
