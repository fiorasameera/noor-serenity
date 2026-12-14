import { formatRupiah, formatWibDateTime, getWibTodayIso } from "../../lib/emailKey";
import type { AssetRecord } from "../../types/assets";
import {
  getAssetGroupByCode,
  getConditionMeta,
  getProcurementSourceLabel,
  getStatusCategoryLabel,
  getSubGroupDisplay,
} from "./assetCatalog";
import { calculateAssetDepreciation, getWibCurrentYear } from "./assetDepreciation";
import { computeAssetDashboardSummary } from "./assetSummary";
import { drawCode128OnCanvas } from "./code128Barcode";

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAssetsCsv(
  items: AssetRecord[],
  currentYearWib = getWibCurrentYear(),
): string {
  const headers = [
    "Nomor Aset",
    "Kelompok Aset",
    "Sub Kelompok",
    "Nama Aset",
    "Jumlah",
    "Satuan",
    "Tahun Perolehan",
    "Harga Perolehan / Unit (Rp)",
    "Umur Ekonomis (Thn)",
    "Nilai Residu 10% / Unit (Rp)",
    "Penyusutan / Tahun (Rp)",
    "Nilai Buku / Unit (Rp)",
    "Total Nilai Buku (Rp)",
    "Sumber Pengadaan",
    "Kondisi",
    "Persentase Kondisi (%)",
    "Status Aset",
    "Lokasi",
    "Stiker Terverifikasi",
    "Keterangan",
    "Status Arsip",
  ];

  const sorted = items
    .slice()
    .sort((a, b) => a.groupCode.localeCompare(b.groupCode) || a.assetNumber.localeCompare(b.assetNumber));

  const rows = sorted.map((item) => {
    const group = getAssetGroupByCode(item.groupCode);
    const cond = getConditionMeta(item.condition);
    const dep = calculateAssetDepreciation(item, currentYearWib);
    return [
      // Prefix ="" mencegah Excel menghapus nol di depan seperti 00110260
      `="${item.assetNumber}"`,
      `${group.code} - ${group.name}`,
      getSubGroupDisplay(item),
      item.name,
      item.quantity,
      item.unit,
      item.acquisitionYear,
      item.acquisitionPricePerUnit,
      dep.usefulLifeYears,
      dep.residualValuePerUnit,
      dep.annualDepreciationPerUnit,
      dep.bookValuePerUnit,
      dep.totalBookValue,
      getProcurementSourceLabel(item.procurementSource, item.procurementSourceCustom),
      cond.label,
      item.conditionPercent,
      getStatusCategoryLabel(item.statusCategory),
      item.location,
      item.stickerVerified ? "Sudah Ditempel" : "Belum Ditempel",
      item.notes ?? "",
      item.disposedAt ? `Dihapusbukukan (${item.disposalReason ?? "-"})` : "Aktif",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
}

export function downloadAssetsCsv(
  items: AssetRecord[],
  mosqueName: string,
  nowMs = Date.now(),
): void {
  const csv = buildAssetsCsv(items, getWibCurrentYear(nowMs));
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const slug = mosqueName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const link = document.createElement("a");
  link.href = url;
  link.download = `simanset-inventaris-${slug || "masjid"}-${getWibTodayIso(nowMs)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
) {
  let out = text;
  while (out.length > 3 && ctx.measureText(out).width > maxWidth) {
    out = `${out.slice(0, -2)}…`;
  }
  ctx.fillText(out, x, y);
}

const FONT_SANS = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';

export interface AssetSummaryPngInput {
  mosqueName: string;
  mosqueAddress?: string;
  items: AssetRecord[];
  chairmanName?: string;
  sarprasName?: string;
  printedAtMs?: number;
}

export async function renderAssetSummaryPng(input: AssetSummaryPngInput): Promise<{
  dataUrl: string;
  blob: Blob;
  filename: string;
}> {
  if (typeof document !== "undefined" && document.fonts) {
    await document.fonts.ready;
  }

  const nowMs = input.printedAtMs ?? Date.now();
  const currentYear = getWibCurrentYear(nowMs);
  const summary = computeAssetDashboardSummary(input.items, currentYear);

  const W = 1080;
  const H = 1350;
  const SCALE = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D tidak didukung pada peramban ini.");
  }
  ctx.scale(SCALE, SCALE);

  // Background Creamy Parchment
  ctx.fillStyle = "#FAF6EE";
  ctx.fillRect(0, 0, W, H);

  // Header Deep Emerald
  ctx.fillStyle = "#0B3B2B";
  ctx.fillRect(0, 0, W, 212);
  ctx.fillStyle = "#D9B45B";
  ctx.fillRect(0, 206, W, 6);

  ctx.fillStyle = "#F2D27A";
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillText("SIMANSET+ • SISTEM MANAJEMEN ASET MASJID", 54, 58);

  ctx.fillStyle = "#FAF6EE";
  ctx.font = `800 36px ${FONT_SANS}`;
  drawFittedText(ctx, input.mosqueName, 54, 108, W - 108);

  ctx.fillStyle = "#DCE9E1";
  ctx.font = `500 20px ${FONT_SANS}`;
  drawFittedText(
    ctx,
    `Rekapitulasi 9 Kelompok Aset • Diperbarui ${formatWibDateTime(nowMs)}`,
    54,
    148,
    W - 108,
  );
  if (input.mosqueAddress) {
    ctx.fillStyle = "#B5D2C3";
    ctx.font = `500 17px ${FONT_SANS}`;
    drawFittedText(ctx, input.mosqueAddress, 54, 180, W - 108);
  }

  // 4 KPI Cards
  const kpis = [
    { label: "POS INVENTARIS", val: `${summary.totalPositions} Pos`, accent: false },
    { label: "TOTAL UNIT FISIK", val: `${summary.totalUnits} Unit`, accent: false },
    { label: "NILAI PEROLEHAN", val: formatRupiah(summary.totalAcquisitionValue), accent: false },
    { label: `NILAI BUKU (${currentYear})`, val: formatRupiah(summary.totalBookValue), accent: true },
  ];

  const cardW = (W - 108 - 36) / 2;
  const cardH = 104;
  kpis.forEach((kpi, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 54 + col * (cardW + 36);
    const y = 244 + row * (cardH + 18);

    drawRoundedRect(ctx, x, y, cardW, cardH, 16);
    ctx.fillStyle = kpi.accent ? "#0B3B2B" : "#FFFDF8";
    ctx.fill();
    ctx.strokeStyle = kpi.accent ? "#D9B45B" : "#DDD3C2";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = kpi.accent ? "#F2D27A" : "#3B4F43";
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillText(kpi.label, x + 22, y + 36);

    ctx.fillStyle = kpi.accent ? "#FAF6EE" : "#11241B";
    ctx.font = `700 30px ${FONT_MONO}`;
    drawFittedText(ctx, kpi.val, x + 22, y + 78, cardW - 44);
  });

  // Section 9 Kelompok Aset
  ctx.fillStyle = "#145A41";
  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.fillText("SUMMARY 9 KELOMPOK ASET", 54, 520);

  const gW = (W - 108 - 32) / 3;
  const gH = 132;
  summary.groupSummaries.forEach((grp, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 54 + col * (gW + 16);
    const y = 542 + row * (gH + 16);

    drawRoundedRect(ctx, x, y, gW, gH, 14);
    ctx.fillStyle = "#FFFDF8";
    ctx.fill();
    ctx.strokeStyle = "#DDD3C2";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Code pill
    drawRoundedRect(ctx, x + 16, y + 16, 48, 26, 6);
    ctx.fillStyle = "#E3EFE8";
    ctx.fill();
    ctx.fillStyle = "#145A41";
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillText(grp.groupCode, x + 29, y + 34);

    ctx.fillStyle = "#11241B";
    ctx.font = `700 15px ${FONT_SANS}`;
    drawFittedText(ctx, grp.shortName, x + 74, y + 34, gW - 90);

    ctx.fillStyle = "#145A41";
    ctx.font = `800 26px ${FONT_MONO}`;
    ctx.fillText(`${grp.totalUnits} UNIT`, x + 16, y + 80);

    ctx.fillStyle = "#3B4F43";
    ctx.font = `600 14px ${FONT_MONO}`;
    drawFittedText(ctx, `${grp.totalPositions} Pos • ${formatRupiah(grp.totalBookValue)}`, x + 16, y + 110, gW - 32);
  });

  // Condition & Barcode Verification Strip
  const stripY = 994;
  drawRoundedRect(ctx, 54, stripY, W - 108, 128, 16);
  ctx.fillStyle = "#F3ECDF";
  ctx.fill();
  ctx.strokeStyle = "#DDD3C2";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#145A41";
  ctx.font = `800 16px ${FONT_SANS}`;
  ctx.fillText("STATUS KONDISI & VERIFIKASI STIKER BARCODE", 76, stripY + 34);

  const condStats = [
    `Baik: ${summary.conditionCounts.BAIK}`,
    `Perlu Perawatan: ${summary.conditionCounts.PERLU_PERAWATAN}`,
    `Perlu Perbaikan: ${summary.conditionCounts.PERLU_PERBAIKAN}`,
    `Rusak: ${summary.conditionCounts.RUSAK}`,
    `Musnah/Hilang: ${summary.conditionCounts.MUSNAH_HILANG}`,
  ].join("   •   ");

  ctx.fillStyle = "#11241B";
  ctx.font = `600 16px ${FONT_SANS}`;
  drawFittedText(ctx, condStats, 76, stripY + 70, W - 152);

  ctx.fillStyle = "#3B4F43";
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillText(
    `Stiker Barcode Terverifikasi: ${summary.stickerVerifiedCount} / ${summary.totalPositions} Pos   •   Perlu Tindakan 3P: ${summary.needsAction3PCount} Pos`,
    76,
    stripY + 102,
  );

  // Signature Footer
  const sigY = 1158;
  ctx.fillStyle = "#3B4F43";
  ctx.font = `600 15px ${FONT_SANS}`;
  ctx.fillText("Mengetahui, Ketua DKM", 80, sigY + 24);
  ctx.fillText("Penanggung Jawab Sarpras / Inventaris", W - 400, sigY + 24);

  ctx.fillStyle = "#11241B";
  ctx.font = `700 20px ${FONT_SANS}`;
  drawFittedText(ctx, input.chairmanName?.trim() || "( .............................. )", 80, sigY + 106, 360);
  drawFittedText(ctx, input.sarprasName?.trim() || "( .............................. )", W - 400, sigY + 106, 360);

  ctx.fillStyle = "#7A7262";
  ctx.font = `500 13px ${FONT_MONO}`;
  ctx.fillText("Dihasilkan otomatis oleh SIMANSET+ Portal DKM • Data terintegrasi Web Publik", 54, H - 24);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Gagal merender gambar PNG ringkasan aset."));
    }, "image/png");
  });

  const dataUrl = canvas.toDataURL("image/png");
  const filename = `simanset-ringkasan-aset-${getWibTodayIso(nowMs)}.png`;
  return { dataUrl, blob, filename };
}

export async function renderBarcodeStickerPng(
  item: AssetRecord,
  mosqueName: string,
): Promise<{ blob: Blob; filename: string }> {
  if (typeof document !== "undefined" && document.fonts) {
    await document.fonts.ready;
  }

  const W = 680;
  const H = 380;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D tidak didukung.");
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#0B3B2B";
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.fillStyle = "#0B3B2B";
  ctx.fillRect(8, 8, W - 16, 72);
  ctx.fillStyle = "#D9B45B";
  ctx.fillRect(8, 76, W - 16, 4);

  ctx.fillStyle = "#F2D27A";
  ctx.font = `800 16px ${FONT_MONO}`;
  ctx.fillText("SIMANSET+", 26, 38);

  ctx.fillStyle = "#FAF6EE";
  ctx.font = `700 20px ${FONT_SANS}`;
  drawFittedText(ctx, mosqueName, 26, 65, W - 52);

  const group = getAssetGroupByCode(item.groupCode);
  ctx.fillStyle = "#11241B";
  ctx.font = `700 24px ${FONT_SANS}`;
  drawFittedText(ctx, item.name, 26, 120, W - 52);

  ctx.fillStyle = "#3B4F43";
  ctx.font = `600 16px ${FONT_SANS}`;
  drawFittedText(
    ctx,
    `${group.code} • ${group.shortName} • ${item.location}`,
    26,
    150,
    W - 52,
  );

  drawCode128OnCanvas(ctx, item.assetNumber, 50, 174, W - 100, 124);

  ctx.fillStyle = "#000000";
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.textAlign = "center";
  ctx.fillText(item.assetNumber, W / 2, 338);
  ctx.textAlign = "left";

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Gagal membuat file PNG stiker barcode."));
    }, "image/png");
  });

  return {
    blob,
    filename: `stiker-simanset-${item.assetNumber}.png`,
  };
}
