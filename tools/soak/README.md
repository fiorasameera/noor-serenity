# Alat Uji Soak 72 Jam (`tools/soak`)

Skrip untuk memverifikasi kriteria AC-01 dan NFR batas memori Android TV (`PSS < 120 MB` untuk slideshow gambar, `< 165 MB` untuk video HD) pada perangkat uji RAM <= 1 GB melalui ADB.

## Cara Menjalankan

1. Sambungkan TV Box via ADB USB atau `adb connect <ip-tv>:5555`.
2. Jalankan pemantauan:

```powershell
# Pengujian singkat 10 menit (interval 15 detik) saat pengembangan:
.\tools\soak\monitor_pss.ps1 -Hours 0.17 -IntervalSeconds 15 -MaxPssMb 120

# Pengujian penuh 72 jam (interval 60 detik):
.\tools\soak\monitor_pss.ps1 -Hours 72 -IntervalSeconds 60 -MaxPssMb 120
```

Hasil dicatat ke `tools/soak/logs/soak_<timestamp>.csv` dengan kolom `total_pss_mb`, `native_heap_kb`, `dalvik_heap_kb`, `graphics_kb`, `views`, dan `activities`.
