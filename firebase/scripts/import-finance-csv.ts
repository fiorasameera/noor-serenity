import { execFileSync } from "node:child_process";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

interface CsvLedgerRow {
  no: number;
  id: string;
  date: string;
  type: "IN" | "OUT";
  category: string;
  title: string;
  amount: number;
  expectedRunningBalance: number;
  source: string;
}

interface RtdbLedgerTx {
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

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function inferCategory(type: "IN" | "OUT", title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("saldo awal")) return "Saldo Awal";
  if (type === "IN") {
    if (lower.includes("jumat")) return "Infaq Jumat";
    return "Infaq & Shodaqoh";
  }
  if (lower.includes("listrik") || lower.includes("wifi") || lower.includes("token")) {
    return "Listrik & Internet";
  }
  if (
    lower.includes("insentif") ||
    lower.includes("marbot") ||
    lower.includes("imam") ||
    lower.includes("khotib") ||
    lower.includes("penceramah") ||
    lower.includes("phbi") ||
    lower.includes("maulid") ||
    lower.includes("muharram") ||
    lower.includes("isra")
  ) {
    return "Dakwah & Kegiatan";
  }
  if (
    lower.includes("operasional") ||
    lower.includes("konsumsi") ||
    lower.includes("air mineral") ||
    lower.includes("kebersihan") ||
    lower.includes("sampah")
  ) {
    return "Operasional Masjid";
  }
  return "Perlengkapan & Pemeliharaan";
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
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

function computeFridayCycleForIsoDate(targetIso: string): {
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
} {
  const [y, m, d] = targetIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekdaySun0 = dt.getUTCDay();
  const anchorWeekday = 5; // Friday
  const diffDays = (weekdaySun0 - anchorWeekday + 7) % 7;
  const periodStart = addDaysIso(targetIso, -diffDays);
  const periodEnd = addDaysIso(periodStart, 6);
  return {
    periodStart,
    periodEnd,
    periodLabel: formatPeriodLabel(periodStart, periodEnd),
  };
}

function parseAndValidateCsv(csvPath: string): {
  rows: CsvLedgerRow[];
  totalIncome: number;
  totalExpense: number;
  finalBalance: number;
} {
  const raw = readFileSync(csvPath, "utf8");
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error("CSV file is empty or missing data rows.");
  }

  const rows: CsvLedgerRow[] = [];
  const seenIds = new Set<string>();
  let runningBalance = 0;
  let totalIncome = 0;
  let totalExpense = 0;
  let footerIncome: number | null = null;
  let footerExpense: number | null = null;
  let footerBalance: number | null = null;

  for (let idx = 1; idx < lines.length; idx += 1) {
    const cols = parseCsvLine(lines[idx]);
    const [noStr, txId, dateStr, jenisStr, ketStr, inStr, outStr, balStr, sourceStr] = cols;

    if (!noStr && txId === "TOTAL") {
      footerIncome = Number.parseInt(inStr, 10);
      footerExpense = Number.parseInt(outStr, 10);
      footerBalance = Number.parseInt(balStr, 10);
      continue;
    }

    const no = Number.parseInt(noStr, 10);
    if (!Number.isInteger(no) || no <= 0) {
      throw new Error(`Invalid row number at line ${idx + 1}: ${lines[idx]}`);
    }
    if (!txId || /[.#$/[\]]/.test(txId)) {
      throw new Error(`Invalid Firebase RTDB key "${txId}" at row ${no}`);
    }
    if (seenIds.has(txId)) {
      throw new Error(`Duplicate transaction ID "${txId}" at row ${no}`);
    }
    seenIds.add(txId);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new Error(`Invalid date "${dateStr}" at row ${no}`);
    }

    const type: "IN" | "OUT" =
      jenisStr.toLowerCase() === "pemasukan"
        ? "IN"
        : jenisStr.toLowerCase() === "pengeluaran"
          ? "OUT"
          : (() => {
              throw new Error(`Unknown Jenis "${jenisStr}" at row ${no}`);
            })();

    const amount = Number.parseInt(type === "IN" ? inStr : outStr, 10);
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new Error(`Invalid amount at row ${no}: in="${inStr}", out="${outStr}"`);
    }

    const expectedRunningBalance = Number.parseInt(balStr, 10);
    runningBalance += type === "IN" ? amount : -amount;
    if (runningBalance !== expectedRunningBalance) {
      throw new Error(
        `Running balance mismatch at row ${no} (${txId}): computed=${runningBalance}, csv=${expectedRunningBalance}`,
      );
    }

    if (type === "IN") totalIncome += amount;
    else totalExpense += amount;

    rows.push({
      no,
      id: txId,
      date: dateStr,
      type,
      category: inferCategory(type, ketStr),
      title: ketStr,
      amount,
      expectedRunningBalance,
      source: sourceStr || "FIREBASE_ADMIN",
    });
  }

  if (footerIncome !== null && footerIncome !== totalIncome) {
    throw new Error(`Total income mismatch: computed=${totalIncome}, footer=${footerIncome}`);
  }
  if (footerExpense !== null && footerExpense !== totalExpense) {
    throw new Error(`Total expense mismatch: computed=${totalExpense}, footer=${footerExpense}`);
  }
  if (footerBalance !== null && footerBalance !== runningBalance) {
    throw new Error(`Final balance mismatch: computed=${runningBalance}, footer=${footerBalance}`);
  }

  return {
    rows,
    totalIncome,
    totalExpense,
    finalBalance: runningBalance,
  };
}

function runFirebaseCli(args: string[]): string {
  if (process.platform === "win32") {
    return execFileSync("cmd.exe", ["/c", "npx", "firebase", ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });
  }
  return execFileSync("npx", ["firebase", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function setRtdbPathViaCli(projectId: string, rtdbPath: string, payload: unknown): void {
  const tmpFile = join(tmpdir(), `mosque-import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`);
  writeFileSync(tmpFile, JSON.stringify(payload, null, 2), "utf8");
  try {
    runFirebaseCli(["database:set", rtdbPath, tmpFile, "--project", projectId, "--force"]);
  } finally {
    unlinkSync(tmpFile);
  }
}

async function main() {
  const apply = process.argv.includes("--apply");
  const mosqueId = "Masjid-royal-campaka";
  const projectId = "signage-project-masjid2";
  const csvPath = resolve(process.cwd(), "..", "laporan_keuangan_masjid_royal_campaka.csv");

  const { rows, totalIncome, totalExpense, finalBalance } = parseAndValidateCsv(csvPath);
  console.log(`Validated ${rows.length} CSV transactions from ${csvPath}`);
  console.log(`  Total Pemasukan  : Rp ${totalIncome.toLocaleString("id-ID")}`);
  console.log(`  Total Pengeluaran: Rp ${totalExpense.toLocaleString("id-ID")}`);
  console.log(`  Saldo Akhir      : Rp ${finalBalance.toLocaleString("id-ID")}`);

  const ledgerPayload: Record<string, RtdbLedgerTx> = {};
  for (const row of rows) {
    // Assign deterministic timestamps ordered by row.no so same-day transactions preserve exact CSV sequence.
    const timestampMs = new Date(`${row.date}T08:00:00+07:00`).getTime() + row.no * 1000;
    const actor = "Bendahara DKM";
    ledgerPayload[row.id] = {
      type: row.type,
      date: row.date,
      category: row.category,
      title: row.title,
      amount: row.amount,
      createdAt: timestampMs,
      createdBy: actor,
      updatedAt: timestampMs,
      updatedBy: actor,
    };
  }

  // Use the latest active transaction date so financeSummary reflects the latest active weekly report (13 Nov - 19 Nov 2026)
  const latestDate = rows[rows.length - 1]?.date ?? "2026-11-19";
  const { periodStart, periodEnd, periodLabel } = computeFridayCycleForIsoDate(latestDate);

  let openingBalance = 0;
  let weekIncome = 0;
  let weekExpense = 0;
  for (const row of rows) {
    if (row.date < periodStart) {
      openingBalance += row.type === "IN" ? row.amount : -row.amount;
    } else if (row.date <= periodEnd) {
      if (row.type === "IN") weekIncome += row.amount;
      else weekExpense += row.amount;
    }
  }
  const closingBalance = openingBalance + weekIncome - weekExpense;
  const recentTransactions = rows
    .filter((r) => r.date >= periodStart && r.date <= periodEnd)
    .sort((a, b) => b.date.localeCompare(a.date) || b.no - a.no)
    .slice(0, 20)
    .map((r) => ({
      date: r.date,
      type: r.type,
      title: r.title,
      amount: r.amount,
    }));

  const nowMs = Date.now();
  const financeSummary = {
    periodStart,
    periodEnd,
    periodLabel,
    cycleMode: "FRIDAY_TO_THURSDAY",
    openingBalance,
    totalIncome: weekIncome,
    totalExpense: weekExpense,
    closingBalance,
    recentTransactions,
    computedAt: nowMs,
    ledgerRev: rows.length,
  };

  console.log("\nComputed Latest Active Weekly Summary:");
  console.log(JSON.stringify(financeSummary, null, 2));

  if (!apply) {
    console.log("\nDry-run complete. Pass --apply to replace Firebase RTDB finance data.");
    return;
  }

  console.log(`\n1. Clearing /financeClosings/${mosqueId}...`);
  runFirebaseCli(["database:remove", `/financeClosings/${mosqueId}`, "--project", projectId, "--force"]);

  console.log(`2. Replacing /financeLedger/${mosqueId} with ${rows.length} transactions...`);
  setRtdbPathViaCli(projectId, `/financeLedger/${mosqueId}`, ledgerPayload);

  console.log(`3. Updating /mosques/${mosqueId}/financeSummary...`);
  setRtdbPathViaCli(projectId, `/mosques/${mosqueId}/financeSummary`, financeSummary);

  console.log(`4. Bumping /mosques/${mosqueId}/meta...`);
  const metaRaw = runFirebaseCli(["database:get", `/mosques/${mosqueId}/meta`, "--project", projectId]).trim();
  const currentMeta = metaRaw && metaRaw !== "null" ? (JSON.parse(metaRaw) as { syncVersion?: number }) : {};
  const nextSyncVersion = (currentMeta.syncVersion ?? 1) + 1;
  setRtdbPathViaCli(projectId, `/mosques/${mosqueId}/meta`, {
    syncVersion: nextSyncVersion,
    lastUpdated: nowMs,
  });

  console.log(`\nSuccessfully imported ${rows.length} transactions into ${projectId} (${mosqueId})! syncVersion=${nextSyncVersion}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
