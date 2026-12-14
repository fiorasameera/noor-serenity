import { PRAYER_SCHEDULE, type PrayerTimeItem } from "@/data";

const WIB_OFFSET_HOURS = 7.0;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const SUBUH_ALTITUDE_DEG = -20.0;
const ISYA_ALTITUDE_DEG = -18.0;
const KEMENAG_HORIZON_ALT_DEG = -1.0;
const IHTIYATH_MINUTES = 2;
const ZUHUR_IHTIYATH_MINUTES = 3;

export const DEFAULT_COORDINATES = {
  latitude: -6.5112686,
  longitude: 107.4869666,
  elevationM: 80,
  myquranCityId: "38af86134b65d0f10fe33d30dd76442e",
};

export interface PrayerOffsetsInput {
  subuh: number;
  terbit: number;
  dhuha: number;
  zuhur: number;
  asar: number;
  magrib: number;
  isya: number;
}

export interface IqamahDurationsInput {
  subuh: number;
  zuhur: number;
  asar: number;
  magrib: number;
  isya: number;
}

export const ZERO_PRAYER_OFFSETS: PrayerOffsetsInput = {
  subuh: 0,
  terbit: 0,
  dhuha: 0,
  zuhur: 0,
  asar: 0,
  magrib: 0,
  isya: 0,
};

export const DEFAULT_IQAMAH_SEC: IqamahDurationsInput = {
  subuh: 600,
  zuhur: 420,
  asar: 420,
  magrib: 300,
  isya: 420,
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function normalizeDeg(deg: number): number {
  const rem = deg % 360;
  return rem < 0 ? rem + 360 : rem;
}

function julianDayAtMidnightUtc(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

function solarPosition(jd: number): { declinationDeg: number; equationOfTimeMin: number } {
  const t = (jd - 2451545.0) / 36525.0;
  const l0 = normalizeDeg(280.46646 + 36000.76983 * t + 0.0003032 * t * t);
  const m = normalizeDeg(357.52911 + 35999.05029 * t - 0.0001537 * t * t);
  const mRad = toRad(m);
  const e = 0.016708634 - 0.000042037 * t - 0.0000001267 * t * t;

  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(mRad) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * mRad) +
    0.000289 * Math.sin(3 * mRad);

  const sunTrueLon = l0 + c;
  const omega = 125.04 - 1934.136 * t;
  const lambda = sunTrueLon - 0.00569 - 0.00478 * Math.sin(toRad(omega));

  const eps0 = 23.0 + (26.0 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60.0) / 60.0;
  const eps = eps0 + 0.00256 * Math.cos(toRad(omega));

  const epsRad = toRad(eps);
  const lambdaRad = toRad(lambda);
  const declinationDeg = toDeg(Math.asin(Math.sin(epsRad) * Math.sin(lambdaRad)));

  const yTan = Math.tan(epsRad / 2.0);
  const y = yTan * yTan;
  const l0Rad = toRad(l0);
  const eqTimeRad =
    y * Math.sin(2 * l0Rad) -
    2 * e * Math.sin(mRad) +
    4 * e * y * Math.sin(mRad) * Math.cos(2 * l0Rad) -
    0.5 * y * y * Math.sin(4 * l0Rad) -
    1.25 * e * e * Math.sin(2 * mRad);

  return {
    declinationDeg,
    equationOfTimeMin: 4 * toDeg(eqTimeRad),
  };
}

function hourAngleHours(latitudeDeg: number, declinationDeg: number, altitudeDeg: number): number {
  const latRad = toRad(latitudeDeg);
  const decRad = toRad(declinationDeg);
  const altRad = toRad(altitudeDeg);
  const rawCosH =
    (Math.sin(altRad) - Math.sin(latRad) * Math.sin(decRad)) /
    (Math.cos(latRad) * Math.cos(decRad));
  const cosH = Math.min(1, Math.max(-1, rawCosH));
  return toDeg(Math.acos(cosH)) / 15.0;
}

function solvePrayerHour(
  jd0: number,
  initialLocalHour: number,
  longitudeDeg: number,
  hourAngleHoursProvider: (solar: { declinationDeg: number; equationOfTimeMin: number }) => number,
): number {
  let localHour = initialLocalHour;
  for (let i = 0; i < 2; i += 1) {
    const utHours = localHour - WIB_OFFSET_HOURS;
    const solar = solarPosition(jd0 + utHours / 24.0);
    const transit = 12.0 + WIB_OFFSET_HOURS - longitudeDeg / 15.0 - solar.equationOfTimeMin / 60.0;
    localHour = transit + hourAngleHoursProvider(solar);
  }
  return localHour;
}

function toRoundedMinutes(hours: number, ihtiyathMin: number, roundUp: boolean): number {
  const rawMinutes = hours * 60 + ihtiyathMin;
  const rounded = roundUp ? Math.ceil(rawMinutes) : Math.floor(rawMinutes);
  return ((rounded % 1440) + 1440) % 1440;
}

export function formatMinutesHhMm(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const mm = String(wrapped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function parseHhMmToMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function getWibIsoDate(nowMs = Date.now()): string {
  const wib = new Date(nowMs + WIB_OFFSET_MS);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const HIJRI_MONTHS_ID = [
  "Muharram",
  "Safar",
  "Rabiul Awal",
  "Rabiul Akhir",
  "Jumadil Awal",
  "Jumadil Akhir",
  "Rajab",
  "Sya'ban",
  "Ramadhan",
  "Syawal",
  "Dzulqa'dah",
  "Dzulhijjah",
];

/**
 * Konversi tanggal Masehi WIB ke Hijriyah (Kuwaiti Tabular + offset hari DKM).
 */
export function formatHijriDateId(isoDate: string, offsetDays = 0): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const adjusted = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const gy = adjusted.getUTCFullYear();
  const gm = adjusted.getUTCMonth() + 1;
  const gd = adjusted.getUTCDate();

  const jd =
    Math.floor((1461 * (gy + 4800 + Math.floor((gm - 14) / 12))) / 4) +
    Math.floor((367 * (gm - 2 - 12 * Math.floor((gm - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((gy + 4900 + Math.floor((gm - 14) / 12)) / 100)) / 4) +
    gd -
    32075;

  const l0 = jd - 1948440 + 10632;
  const n = Math.floor((l0 - 1) / 10631);
  const l1 = l0 - 10631 * n + 354;
  const j =
    Math.floor((10985 - l1) / 5316) * Math.floor((50 * l1) / 17719) +
    Math.floor(l1 / 5670) * Math.floor((43 * l1) / 15238);
  const l2 =
    l1 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hijriMonth = Math.floor((24 * l2) / 709);
  const hijriDay = l2 - Math.floor((709 * hijriMonth) / 24);
  const hijriYear = 30 * n + j - 30;

  const monthName = HIJRI_MONTHS_ID[Math.max(0, Math.min(11, hijriMonth - 1))] ?? "";
  return `${hijriDay} ${monthName} ${hijriYear} H`;
}

export function computeMeeusPrayerSchedule(params?: {
  isoDate?: string;
  latitude?: number;
  longitude?: number;
  elevationM?: number;
  offsets?: PrayerOffsetsInput;
  iqamahSec?: IqamahDurationsInput;
}): PrayerTimeItem[] {
  const isoDate = params?.isoDate ?? getWibIsoDate();
  const latitude = params?.latitude ?? DEFAULT_COORDINATES.latitude;
  const longitude = params?.longitude ?? DEFAULT_COORDINATES.longitude;
  const elevationM = params?.elevationM ?? DEFAULT_COORDINATES.elevationM;
  const offsets = params?.offsets ?? ZERO_PRAYER_OFFSETS;
  const iqamahSec = params?.iqamahSec ?? DEFAULT_IQAMAH_SEC;

  const [y, m, d] = isoDate.split("-").map(Number);
  const jd0 = julianDayAtMidnightUtc(y, m, d);

  const extraDipDeg = elevationM > 100 ? 0.0347 * Math.sqrt(elevationM - 100) : 0;
  const sunriseSunsetAltDeg = KEMENAG_HORIZON_ALT_DEG - extraDipDeg;
  const approxNoonHour = 12.0 + WIB_OFFSET_HOURS - longitude / 15.0;

  const zuhurHour = solvePrayerHour(jd0, approxNoonHour, longitude, () => 0);
  const subuhHour = solvePrayerHour(
    jd0,
    4.5,
    longitude,
    (s) => -hourAngleHours(latitude, s.declinationDeg, SUBUH_ALTITUDE_DEG),
  );
  const terbitHour = solvePrayerHour(
    jd0,
    5.5,
    longitude,
    (s) => -hourAngleHours(latitude, s.declinationDeg, sunriseSunsetAltDeg),
  );
  const asarHour = solvePrayerHour(jd0, 15.0, longitude, (s) => {
    const diffRad = toRad(Math.abs(latitude - s.declinationDeg));
    const asarAltRad = Math.atan(1.0 / (1.0 + Math.tan(diffRad)));
    return hourAngleHours(latitude, s.declinationDeg, toDeg(asarAltRad));
  });
  const magribHour = solvePrayerHour(
    jd0,
    18.0,
    longitude,
    (s) => hourAngleHours(latitude, s.declinationDeg, sunriseSunsetAltDeg),
  );
  const isyaHour = solvePrayerHour(
    jd0,
    19.2,
    longitude,
    (s) => hourAngleHours(latitude, s.declinationDeg, ISYA_ALTITUDE_DEG),
  );

  const baseSlots = {
    subuh: formatMinutesHhMm(toRoundedMinutes(subuhHour, IHTIYATH_MINUTES, true) + offsets.subuh),
    terbit: formatMinutesHhMm(toRoundedMinutes(terbitHour, -IHTIYATH_MINUTES, false) + offsets.terbit),
    dzuhur: formatMinutesHhMm(toRoundedMinutes(zuhurHour, ZUHUR_IHTIYATH_MINUTES, true) + offsets.zuhur),
    ashar: formatMinutesHhMm(toRoundedMinutes(asarHour, IHTIYATH_MINUTES, true) + offsets.asar),
    maghrib: formatMinutesHhMm(toRoundedMinutes(magribHour, IHTIYATH_MINUTES, true) + offsets.magrib),
    isya: formatMinutesHhMm(toRoundedMinutes(isyaHour, IHTIYATH_MINUTES, true) + offsets.isya),
  };

  return PRAYER_SCHEDULE.map((item) => {
    const iqamahMap: Record<string, number | null> = {
      subuh: Math.round(iqamahSec.subuh / 60),
      terbit: null,
      dzuhur: Math.round(iqamahSec.zuhur / 60),
      ashar: Math.round(iqamahSec.asar / 60),
      maghrib: Math.round(iqamahSec.magrib / 60),
      isya: Math.round(iqamahSec.isya / 60),
    };

    return {
      ...item,
      adzanTime: baseSlots[item.id as keyof typeof baseSlots] ?? item.adzanTime,
      iqamahOffsetMinutes: iqamahMap[item.id] ?? item.iqamahOffsetMinutes,
    };
  });
}

interface MyQuranJadwalResponse {
  status?: boolean;
  data?: {
    jadwal?: Record<
      string,
      {
        subuh?: string;
        terbit?: string;
        dzuhur?: string;
        ashar?: string;
        maghrib?: string;
        isya?: string;
      }
    >;
  };
}

/**
 * Mengambil jadwal sholat hari ini dari MyQuran API v3 dengan validasi silang
 * <= 10 menit terhadap perhitungan Meeus lokal (PURWAKARTA_KEMENAG_COMPAT_V1).
 */
export async function fetchLivePrayerSchedule(params?: {
  isoDate?: string;
  latitude?: number;
  longitude?: number;
  elevationM?: number;
  myquranCityId?: string;
  prayerSource?: "AUTO" | "INTERNAL" | "API";
  offsets?: PrayerOffsetsInput;
  iqamahSec?: IqamahDurationsInput;
}): Promise<{ schedule: PrayerTimeItem[]; sourceLabel: string }> {
  const isoDate = params?.isoDate ?? getWibIsoDate();
  const offsets = params?.offsets ?? ZERO_PRAYER_OFFSETS;
  const meeusSchedule = computeMeeusPrayerSchedule({
    isoDate,
    latitude: params?.latitude,
    longitude: params?.longitude,
    elevationM: params?.elevationM,
    offsets,
    iqamahSec: params?.iqamahSec,
  });

  if (params?.prayerSource === "INTERNAL") {
    return { schedule: meeusSchedule, sourceLabel: "Hisab Lokal Kemenag" };
  }

  const cityId = params?.myquranCityId || DEFAULT_COORDINATES.myquranCityId;
  try {
    const res = await fetch(`https://api.myquran.com/v3/sholat/jadwal/${encodeURIComponent(cityId)}/${isoDate}`);
    if (!res.ok) {
      return { schedule: meeusSchedule, sourceLabel: "Hisab Lokal Kemenag" };
    }
    const json = (await res.json()) as MyQuranJadwalResponse;
    const dayEntry = json?.data?.jadwal?.[isoDate];
    if (!dayEntry) {
      return { schedule: meeusSchedule, sourceLabel: "Hisab Lokal Kemenag" };
    }

    const apiRaw: Record<string, { raw?: string; offset: number }> = {
      subuh: { raw: dayEntry.subuh, offset: offsets.subuh },
      terbit: { raw: dayEntry.terbit, offset: offsets.terbit },
      dzuhur: { raw: dayEntry.dzuhur, offset: offsets.zuhur },
      ashar: { raw: dayEntry.ashar, offset: offsets.asar },
      maghrib: { raw: dayEntry.maghrib, offset: offsets.magrib },
      isya: { raw: dayEntry.isya, offset: offsets.isya },
    };

    // Cross-validation guard <= 10 menit untuk Subuh, Dzuhur, Maghrib
    for (const checkId of ["subuh", "dzuhur", "maghrib"] as const) {
      const apiMin = apiRaw[checkId]?.raw ? parseHhMmToMinutes(apiRaw[checkId].raw!) : null;
      const meeusBase = meeusSchedule.find((s) => s.id === checkId);
      const meeusMin = meeusBase ? parseHhMmToMinutes(meeusBase.adzanTime) : null;
      if (apiMin === null || meeusMin === null) {
        return { schedule: meeusSchedule, sourceLabel: "Hisab Lokal Kemenag" };
      }
      const adjustedApi = apiMin + apiRaw[checkId].offset;
      if (Math.abs(adjustedApi - meeusMin) > 10) {
        return { schedule: meeusSchedule, sourceLabel: "Hisab Lokal Kemenag" };
      }
    }

    const merged = meeusSchedule.map((item) => {
      const candidate = apiRaw[item.id];
      const parsed = candidate?.raw ? parseHhMmToMinutes(candidate.raw) : null;
      if (parsed === null) return item;
      return {
        ...item,
        adzanTime: formatMinutesHhMm(parsed + candidate.offset),
      };
    });

    return { schedule: merged, sourceLabel: "Kemenag RI (MyQuran)" };
  } catch {
    return { schedule: meeusSchedule, sourceLabel: "Hisab Lokal Kemenag" };
  }
}

export function formatCoordinatesDms(lat: number, lng: number): string {
  const formatPart = (val: number, posLabel: string, negLabel: string) => {
    const hemi = val >= 0 ? posLabel : negLabel;
    const abs = Math.abs(val);
    const deg = Math.floor(abs);
    const minFloat = (abs - deg) * 60;
    const min = Math.floor(minFloat);
    const sec = ((minFloat - min) * 60).toFixed(1);
    return `${deg}°${String(min).padStart(2, "0")}'${sec}"${hemi}`;
  };
  return `${formatPart(lat, "N", "S")} ${formatPart(lng, "E", "W")}`;
}

export function buildOsmEmbedUrl(lat: number, lng: number): string {
  const deltaLat = 0.01;
  const deltaLng = 0.015;
  const bbox = `${(lng - deltaLng).toFixed(7)},${(lat - deltaLat).toFixed(7)},${(lng + deltaLng).toFixed(7)},${(lat + deltaLat).toFixed(7)}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat},${lng}`;
}
