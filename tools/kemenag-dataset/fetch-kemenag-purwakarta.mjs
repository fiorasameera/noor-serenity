import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PURWAKARTA_CITY_ID = "38af86134b65d0f10fe33d30dd76442e";
const YEARS = [2026, 2027];
const TIME_RE = /^\d{2}:\d{2}$/;
const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_CSV = join(__dirname, "purwakarta_2026_2027.csv");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchMonth(year, month) {
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const url = `https://api.myquran.com/v3/sholat/jadwal/${PURWAKARTA_CITY_ID}/${ym}`;

  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const remaining = res.headers.get("ratelimit-remaining");
    const resetSec = Number(res.headers.get("ratelimit-reset") ?? "0");

    if (res.status === 429 || res.status >= 500) {
      const waitFromHeader =
        resetSec > 0 ? Math.max(2000, resetSec * 1000 - Date.now() + 1500) : attempt * 15000;
      console.log(`Rate limited on ${ym} (HTTP ${res.status}), waiting ${Math.ceil(waitFromHeader / 1000)}s...`);
      await sleep(waitFromHeader);
      continue;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    const payload = await res.json();
    if (!payload?.status || !payload?.data?.jadwal) {
      throw new Error(`Unexpected MyQuran response for ${ym}`);
    }
    if (remaining === "0" && resetSec > 0) {
      const waitMs = Math.max(1000, resetSec * 1000 - Date.now() + 1500);
      console.log(`Rate limit quota reached after ${ym}, sleeping ${Math.ceil(waitMs / 1000)}s until reset...`);
      await sleep(waitMs);
    }
    return payload.data.jadwal;
  }

  throw new Error(`Exhausted retries fetching ${url}`);
}

function assertTime(date, field, value) {
  if (typeof value !== "string" || !TIME_RE.test(value)) {
    throw new Error(`Invalid ${field} value "${value}" on ${date}`);
  }
  return value;
}

async function main() {
  const rows = [];

  for (const year of YEARS) {
    for (let month = 1; month <= 12; month += 1) {
      const jadwalMap = await fetchMonth(year, month);
      await sleep(500);
      const dates = Object.keys(jadwalMap).sort();
      for (const date of dates) {
        const entry = jadwalMap[date];
        rows.push([
          date,
          assertTime(date, "imsak", entry.imsak),
          assertTime(date, "subuh", entry.subuh),
          assertTime(date, "terbit", entry.terbit),
          assertTime(date, "dhuha", entry.dhuha),
          assertTime(date, "dzuhur", entry.dzuhur),
          assertTime(date, "ashar", entry.ashar),
          assertTime(date, "maghrib", entry.maghrib),
          assertTime(date, "isya", entry.isya),
        ]);
      }
    }
  }

  rows.sort((a, b) => a[0].localeCompare(b[0]));

  const header = "date,imsak,subuh,terbit,dhuha,zuhur,asar,magrib,isya";
  const csv = [header, ...rows.map((row) => row.join(","))].join("\n") + "\n";
  writeFileSync(OUTPUT_CSV, csv, "utf8");

  console.log(`Wrote ${rows.length} daily prayer schedules to ${OUTPUT_CSV}`);
  if (rows.length !== 730) {
    throw new Error(`Expected 730 rows for 2026-2027, got ${rows.length}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
