# Golden Dataset Jadwal Sholat Kemenag Purwakarta (2026-2027)

Dataset referensi resmi untuk memvalidasi akurasi mesin hisab astronomi offline `core:prayer` (`PURWAKARTA_KEMENAG_COMPAT_V1`) sesuai kriteria penerimaan AC-02 (toleransi <= 1 menit sepanjang tahun).

## Sumber & Parameter

- **Sumber Data:** Bimas Islam Kementerian Agama RI melalui MyQuran API v3 (`https://api.myquran.com/v3/sholat/jadwal/{cityId}/{yyyy}-{mm}`)
- **Wilayah:** `KAB. PURWAKARTA`, Provinsi `JAWA BARAT`
- **ID Kota MyQuran v3:** `38af86134b65d0f10fe33d30dd76442e`
- **Cakupan Tanggal:** `2026-01-01` s.d. `2027-12-31` (730 hari, zona `Asia/Jakarta` UTC+7)
- **Format Kolom CSV:** `date,imsak,subuh,terbit,dhuha,zuhur,asar,magrib,isya` (`HH:mm`)

## Regenerasi Dataset

```bash
node tools/kemenag-dataset/fetch-kemenag-purwakarta.mjs
```
