import { pbkdf2Sync, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface BootstrapOptions {
  mosqueId: string;
  mosqueName: string;
  address: string;
  superadminEmail: string;
  superadminUid?: string;
  superadminDisplayName: string;
  initialPin: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  myquranCityId: string;
  projectId: string;
}

interface LedgerTx {
  id: string;
  type: "IN" | "OUT";
  date: string;
  category: string;
  title: string;
  amount: number;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
}

export function encodeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/\./g, ",");
}

export function hashTvPin(pin: string, iterations = 100_000): string {
  if (!/^\d{6}$/.test(pin)) {
    throw new Error("TV PIN must be exactly 6 numeric digits.");
  }
  const salt = randomBytes(16);
  const derived = pbkdf2Sync(Buffer.from(pin, "utf8"), salt, iterations, 32, "sha256");
  const saltB64 = salt.toString("base64").replace(/=+$/, "");
  const hashB64 = derived.toString("base64").replace(/=+$/, "");
  return `pbkdf2_sha256$${iterations}$${saltB64}$${hashB64}`;
}

function getWibDateParts(epochMs: number): { isoDate: string; weekdaySun0: number } {
  // WIB is fixed UTC+7 with no DST.
  const wib = new Date(epochMs + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  return {
    isoDate: `${y}-${m}-${d}`,
    weekdaySun0: wib.getUTCDay(),
  };
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + deltaDays);
  const dt = new Date(utc);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function formatPeriodLabel(startIso: string, endIso: string): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return `${String(d).padStart(2, "0")} ${months[m - 1]} ${y}`;
  };
  return `${fmt(startIso)} - ${fmt(endIso)}`;
}

function nearestFridayIso(todayIso: string, weekdaySun0: number): string {
  const daysUntilFriday = (5 - weekdaySun0 + 7) % 7;
  return addDaysIso(todayIso, daysUntilFriday);
}

function computeFridayCycleRange(todayIso: string, weekdaySun0: number): { start: string; end: string } {
  const daysSinceFriday = (weekdaySun0 - 5 + 7) % 7;
  const start = addDaysIso(todayIso, -daysSinceFriday);
  return { start, end: addDaysIso(start, 6) };
}

export function buildBootstrapUpdates(opts: BootstrapOptions, nowMs = Date.now()): Record<string, unknown> {
  const { isoDate: todayIso, weekdaySun0 } = getWibDateParts(nowMs);
  const { start: periodStart, end: periodEnd } = computeFridayCycleRange(todayIso, weekdaySun0);
  const fridayDate = nearestFridayIso(todayIso, weekdaySun0);
  const priorDate = addDaysIso(periodStart, -3);
  const emailKey = encodeEmailKey(opts.superadminEmail);

  const seedLedger: Record<string, LedgerTx> = {
    tx_seed_01: {
      id: "tx_seed_01",
      type: "IN",
      date: priorDate,
      category: "Saldo Awal",
      title: "Saldo Kas Awal (Data Contoh)",
      amount: 12500000,
      createdAt: nowMs - 86_400_000 * 3,
      createdBy: opts.superadminEmail,
      updatedAt: nowMs - 86_400_000 * 3,
      updatedBy: opts.superadminEmail,
    },
    tx_seed_02: {
      id: "tx_seed_02",
      type: "IN",
      date: periodStart,
      category: "Infaq Jumat",
      title: "Infaq Kotak Jumat Pekan Ini (Contoh)",
      amount: 3250000,
      createdAt: nowMs - 3_600_000,
      createdBy: opts.superadminEmail,
      updatedAt: nowMs - 3_600_000,
      updatedBy: opts.superadminEmail,
    },
    tx_seed_03: {
      id: "tx_seed_03",
      type: "OUT",
      date: todayIso,
      category: "Operasional",
      title: "Token Listrik & Kebersihan (Contoh)",
      amount: 650000,
      createdAt: nowMs,
      createdBy: opts.superadminEmail,
      updatedAt: nowMs,
      updatedBy: opts.superadminEmail,
    },
  };

  const txs = Object.values(seedLedger);
  let openingBalance = 0;
  let totalIncome = 0;
  let totalExpense = 0;

  for (const tx of txs) {
    const signed = tx.type === "IN" ? tx.amount : -tx.amount;
    if (tx.date < periodStart) {
      openingBalance += signed;
    } else if (tx.date <= periodEnd) {
      if (tx.type === "IN") totalIncome += tx.amount;
      else totalExpense += tx.amount;
    }
  }

  const closingBalance = openingBalance + totalIncome - totalExpense;
  const recentTransactions = txs
    .filter((tx) => tx.date >= periodStart && tx.date <= periodEnd)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
    .slice(0, 3)
    .map((tx) => ({
      date: tx.date,
      type: tx.type,
      title: tx.title,
      amount: tx.amount,
    }));

  const updates: Record<string, unknown> = {
    [`mosques/${opts.mosqueId}`]: {
      meta: {
        syncVersion: 1,
        lastUpdated: nowMs,
      },
      config: {
        name: opts.mosqueName,
        address: opts.address,
        latitude: opts.latitude,
        longitude: opts.longitude,
        elevationM: opts.elevationM,
        logoUrl: "",
        logoStoragePath: "",
        logoSha256: "",
        hijriOffsetDays: 0,
        prayerOffsets: {
          subuh: 0,
          terbit: 0,
          dhuha: 0,
          zuhur: 0,
          asar: 0,
          magrib: 0,
          isya: 0,
        },
        phaseDurationsSec: {
          preAdhanSubuh: 600,
          preAdhanDefault: 300,
          adhan: 210,
          iqamah: {
            subuh: 600,
            zuhur: 420,
            asar: 420,
            magrib: 300,
            isya: 420,
          },
          prayer: 600,
          khutbahQuiet: 2700,
        },
        audioSettings: {
          tarhim: {
            subuh: true,
            zuhur: false,
            asar: false,
            magrib: false,
            isya: false,
          },
          beep: {
            subuh: true,
            zuhur: true,
            asar: true,
            magrib: true,
            isya: true,
          },
        },
        standby: {
          enabled: true,
          startTime: "22:30",
          endTime: "03:00",
          wakeEarlyMinutes: 15,
        },
        financeDisplay: {
          showOnTv: true,
          cycleMode: "FRIDAY_TO_THURSDAY",
        },
        aiQuotes: {
          enabled: true,
          maxActiveAiQuotes: 2,
          allowedKinds: ["QURAN", "HADITH_SHAHIH"],
        },
        slideIntervalSec: 18,
        prayerSource: "AUTO",
        myquranCityId: opts.myquranCityId,
        sectionUpdatedAt: {
          identity: nowMs,
          prayer: nowMs,
          audio: nowMs,
          standby: nowMs,
          financeDisplay: nowMs,
          aiQuotes: nowMs,
        },
      },
      fridayOfficers: {
        date: fridayDate,
        imamKhatib: "Ust. H. Ahmad Fauzi (Contoh)",
        muadzin: "Sdr. Rizky Pratama (Contoh)",
        displayRule: "EVERYDAY",
      },
      quotes: {
        q1: {
          text: "Barangsiapa membangun masjid karena Allah walau sekecil sarang burung, maka Allah akan membangunkan baginya rumah di surga.",
          source: "HR. Ibnu Majah (Contoh)",
          order: 1,
          active: true,
        },
        q2: {
          text: "Sholat berjamaah lebih utama dua puluh tujuh derajat dibandingkan sholat sendirian.",
          source: "HR. Bukhari & Muslim (Contoh)",
          order: 2,
          active: true,
        },
      },
      runningTexts: {
        r1: {
          text: `Selamat datang di ${opts.mosqueName}, ${opts.address}. Mohon luruskan dan rapatkan shaf sebelum sholat berjamaah dimulai.`,
          order: 1,
          active: true,
        },
        r2: {
          text: "Mohon menonaktifkan atau menyenyapkan nada dering ponsel saat memasuki area masjid.",
          order: 2,
          active: true,
        },
      },
      financeSummary: {
        periodStart,
        periodEnd,
        periodLabel: formatPeriodLabel(periodStart, periodEnd),
        cycleMode: "FRIDAY_TO_THURSDAY",
        openingBalance,
        totalIncome,
        totalExpense,
        closingBalance,
        recentTransactions,
        computedAt: nowMs,
        ledgerRev: 1,
      },
    },
    [`financeLedger/${opts.mosqueId}`]: seedLedger,
    [`deviceSecrets/${opts.mosqueId}/tvPin`]: hashTvPin(opts.initialPin),
    [`invites/${opts.mosqueId}/${emailKey}`]: {
      email: opts.superadminEmail.toLowerCase(),
      role: "superadmin",
      mosqueName: opts.mosqueName,
      invitedBy: "bootstrap",
      invitedAt: nowMs,
    },
    [`userInvites/${emailKey}/${opts.mosqueId}`]: {
      role: "superadmin",
      mosqueName: opts.mosqueName,
      invitedAt: nowMs,
    },
  };

  if (opts.superadminUid) {
    updates[`members/${opts.mosqueId}/${opts.superadminUid}`] = {
      role: "superadmin",
      email: opts.superadminEmail.toLowerCase(),
      displayName: opts.superadminDisplayName,
      active: true,
      addedBy: "bootstrap",
      addedAt: nowMs,
    };
    updates[`userMemberships/${opts.superadminUid}/${opts.mosqueId}`] = {
      joinedAt: nowMs,
    };
  }

  return updates;
}

function parseCliArgs(argv: string[]): {
  options: BootstrapOptions;
  mode: "dry-run" | "apply-cli" | "apply-admin";
  outPath?: string;
} {
  const args = new Map<string, string | boolean>();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args.set(key, true);
    } else {
      args.set(key, next);
      i += 1;
    }
  }

  const options: BootstrapOptions = {
    mosqueId: String(args.get("mosque-id") ?? "Masjid-royal-campaka"),
    mosqueName: String(args.get("name") ?? "Masjid Royal Campaka"),
    address: String(args.get("address") ?? "Perumnas Royal Campaka Purwakarta"),
    superadminEmail: String(args.get("email") ?? "maintainer@example.com"),
    superadminUid: typeof args.get("uid") === "string" ? String(args.get("uid")) : undefined,
    superadminDisplayName: String(args.get("display-name") ?? "Ketua DKM"),
    initialPin: String(args.get("pin") ?? "123456"),
    latitude: Number(args.get("lat") ?? -6.5569),
    longitude: Number(args.get("lng") ?? 107.4421),
    elevationM: Number(args.get("elev") ?? 80),
    myquranCityId: String(args.get("city-id") ?? "38af86134b65d0f10fe33d30dd76442e"),
    projectId: String(args.get("project") ?? "signage-project-masjid2"),
  };

  let mode: "dry-run" | "apply-cli" | "apply-admin" = "dry-run";
  if (args.get("apply-cli")) mode = "apply-cli";
  else if (args.get("apply-admin")) mode = "apply-admin";

  const outPath = typeof args.get("out") === "string" ? String(args.get("out")) : undefined;
  return { options, mode, outPath };
}

function unflattenRootPayload(flatUpdates: Record<string, unknown>): Record<string, unknown> {
  // firebase-tools database:update / expects top-level key paths or nested objects; flat paths work in RTDB REST/SDK multi-path update.
  // Convert "a/b/c" keys into nested JSON object for `firebase database:update / <file>`.
  const root: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(flatUpdates)) {
    const segments = path.split("/");
    let cursor: Record<string, unknown> = root;
    for (let i = 0; i < segments.length - 1; i += 1) {
      const seg = segments[i];
      if (typeof cursor[seg] !== "object" || cursor[seg] === null) {
        cursor[seg] = {};
      }
      cursor = cursor[seg] as Record<string, unknown>;
    }
    cursor[segments[segments.length - 1]] = value;
  }
  return root;
}

async function applyViaFirebaseCli(projectId: string, flatUpdates: Record<string, unknown>): Promise<void> {
  const nested = unflattenRootPayload(flatUpdates);
  const tmpFile = join(tmpdir(), `mosque-bootstrap-${Date.now()}.json`);
  writeFileSync(tmpFile, JSON.stringify(nested, null, 2), "utf8");

  try {
    if (process.platform === "win32") {
      execFileSync(
        "cmd.exe",
        ["/c", "npx", "firebase", "database:update", "/", tmpFile, "--project", projectId, "--force"],
        { stdio: "inherit" },
      );
    } else {
      execFileSync(
        "npx",
        ["firebase", "database:update", "/", tmpFile, "--project", projectId, "--force"],
        { stdio: "inherit" },
      );
    }
  } finally {
    unlinkSync(tmpFile);
  }
}

async function applyViaAdminSdk(options: BootstrapOptions, flatUpdates: Record<string, unknown>): Promise<void> {
  const { initializeApp, applicationDefault, getApps } = await import("firebase-admin/app");
  const { getDatabase } = await import("firebase-admin/database");

  if (getApps().length === 0) {
    initializeApp({
      credential: process.env.FIREBASE_DATABASE_EMULATOR_HOST ? undefined : applicationDefault(),
      databaseURL: `https://${options.projectId}-default-rtdb.asia-southeast1.firebasedatabase.app`,
    });
  }
  const db = getDatabase();
  await db.ref("/").update(flatUpdates);
}

async function main() {
  const { options, mode, outPath } = parseCliArgs(process.argv.slice(2));
  const updates = buildBootstrapUpdates(options);

  if (outPath) {
    writeFileSync(outPath, JSON.stringify(unflattenRootPayload(updates), null, 2), "utf8");
    console.log(`Saved nested payload to ${outPath}`);
  }

  if (mode === "dry-run") {
    console.log("Dry-run bootstrap payload keys:");
    for (const key of Object.keys(updates)) {
      console.log(`  - /${key}`);
    }
    console.log(`Superadmin invite key: /invites/${options.mosqueId}/${encodeEmailKey(options.superadminEmail)}`);
    console.log("Pass --apply-cli (logged-in firebase-tools) or --apply-admin (ADC/Emulator) to write.");
    return;
  }

  if (mode === "apply-cli") {
    await applyViaFirebaseCli(options.projectId, updates);
    console.log(`Bootstrapped ${options.mosqueId} via Firebase CLI on project ${options.projectId}.`);
    return;
  }

  await applyViaAdminSdk(options, updates);
  console.log(`Bootstrapped ${options.mosqueId} via Firebase Admin SDK on project ${options.projectId}.`);
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("bootstrap-mosque.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
