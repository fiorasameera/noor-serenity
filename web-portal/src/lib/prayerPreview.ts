import type { PrayerKey, PrayerOffsets } from "../types/mosque";

const WIB_OFFSET_HOURS = 7.0;
const SUBUH_ALTITUDE_DEG = -20.0;
const ISYA_ALTITUDE_DEG = -18.0;
const DHUHA_ALTITUDE_DEG = 4.5;
const KEMENAG_HORIZON_ALT_DEG = -1.0;
const IHTIYATH_MINUTES = 2;
const ZUHUR_IHTIYATH_MINUTES = 3;

export interface DailyPrayerSlot {
  key: PrayerKey;
  label: string;
  baseMinutes: number;
  offsetMinutes: number;
  finalMinutes: number;
  baseTime: string;
  finalTime: string;
  isFardhu: boolean;
}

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
  const rawCosH = (Math.sin(altRad) - Math.sin(latRad) * Math.sin(decRad)) / (Math.cos(latRad) * Math.cos(decRad));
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

export function calculatePrayerPreview(params: {
  isoDate: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  offsets: PrayerOffsets;
}): DailyPrayerSlot[] {
  const [y, m, d] = params.isoDate.split("-").map(Number);
  const wibDate = new Date(Date.UTC(y, m - 1, d));
  const isFriday = wibDate.getUTCDay() === 5;
  const jd0 = julianDayAtMidnightUtc(y, m, d);

  const extraDipDeg = params.elevationM > 100 ? 0.0347 * Math.sqrt(params.elevationM - 100) : 0;
  const sunriseSunsetAltDeg = KEMENAG_HORIZON_ALT_DEG - extraDipDeg;
  const approxNoonHour = 12.0 + WIB_OFFSET_HOURS - params.longitude / 15.0;

  const zuhurHour = solvePrayerHour(jd0, approxNoonHour, params.longitude, () => 0);
  const subuhHour = solvePrayerHour(
    jd0,
    4.5,
    params.longitude,
    (s) => -hourAngleHours(params.latitude, s.declinationDeg, SUBUH_ALTITUDE_DEG),
  );
  const terbitHour = solvePrayerHour(
    jd0,
    5.5,
    params.longitude,
    (s) => -hourAngleHours(params.latitude, s.declinationDeg, sunriseSunsetAltDeg),
  );
  const dhuhaHour = solvePrayerHour(
    jd0,
    6.0,
    params.longitude,
    (s) => -hourAngleHours(params.latitude, s.declinationDeg, DHUHA_ALTITUDE_DEG),
  );
  const asarHour = solvePrayerHour(jd0, 15.0, params.longitude, (s) => {
    const diffRad = toRad(Math.abs(params.latitude - s.declinationDeg));
    const asarAltRad = Math.atan(1.0 / (1.0 + Math.tan(diffRad)));
    return hourAngleHours(params.latitude, s.declinationDeg, toDeg(asarAltRad));
  });
  const magribHour = solvePrayerHour(
    jd0,
    18.0,
    params.longitude,
    (s) => hourAngleHours(params.latitude, s.declinationDeg, sunriseSunsetAltDeg),
  );
  const isyaHour = solvePrayerHour(
    jd0,
    19.2,
    params.longitude,
    (s) => hourAngleHours(params.latitude, s.declinationDeg, ISYA_ALTITUDE_DEG),
  );

  const rawSlots: Array<{ key: PrayerKey; label: string; baseMin: number; isFardhu: boolean }> = [
    { key: "subuh", label: "Subuh", baseMin: toRoundedMinutes(subuhHour, IHTIYATH_MINUTES, true), isFardhu: true },
    { key: "terbit", label: "Terbit", baseMin: toRoundedMinutes(terbitHour, -IHTIYATH_MINUTES, false), isFardhu: false },
    { key: "dhuha", label: "Dhuha", baseMin: toRoundedMinutes(dhuhaHour, IHTIYATH_MINUTES, true), isFardhu: false },
    {
      key: "zuhur",
      label: isFriday ? "Jumat" : "Zuhur",
      baseMin: toRoundedMinutes(zuhurHour, ZUHUR_IHTIYATH_MINUTES, true),
      isFardhu: true,
    },
    { key: "asar", label: "Asar", baseMin: toRoundedMinutes(asarHour, IHTIYATH_MINUTES, true), isFardhu: true },
    { key: "magrib", label: "Magrib", baseMin: toRoundedMinutes(magribHour, IHTIYATH_MINUTES, true), isFardhu: true },
    { key: "isya", label: "Isya", baseMin: toRoundedMinutes(isyaHour, IHTIYATH_MINUTES, true), isFardhu: true },
  ];

  return rawSlots.map((slot) => {
    const offset = Number.isFinite(params.offsets[slot.key]) ? Math.round(params.offsets[slot.key]) : 0;
    const finalMinutes = ((slot.baseMin + offset) % 1440 + 1440) % 1440;
    return {
      key: slot.key,
      label: slot.label,
      baseMinutes: slot.baseMin,
      offsetMinutes: offset,
      finalMinutes,
      baseTime: formatMinutesHhMm(slot.baseMin),
      finalTime: formatMinutesHhMm(finalMinutes),
      isFardhu: slot.isFardhu,
    };
  });
}

export function getWibMinutesNow(nowMs = Date.now()): number {
  const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
  return wib.getUTCHours() * 60 + wib.getUTCMinutes();
}

export function getNextPrayerKey(slots: DailyPrayerSlot[], nowMinutesWib: number): PrayerKey {
  const next = slots.find((s) => s.finalMinutes > nowMinutesWib);
  return next ? next.key : "subuh";
}
