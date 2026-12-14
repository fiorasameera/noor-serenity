import { formatRupiah, formatWibDateTime } from "../../lib/emailKey";
import type { FinanceSummary, LedgerTransaction } from "../../types/mosque";
import { formatIsoShortId } from "./financeCalculator";

const LOGICAL_WIDTH = 1080;
const LOGICAL_HEIGHT = 1350;
const RENDER_SCALE = 2;
const PAGE_1_ROWS = 10;
const PAGE_NEXT_ROWS = 14;

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const PALETTE = {
  canvas: "#FAF6EE",
  card: "#FFFDF8",
  cardMuted: "#F3ECDF",
  emerald: "#0B3B2B",
  emeraldBrand: "#127A4E",
  emeraldButton: "#145A41",
  sageBg: "#E3EFE8",
  sageBorder: "#B5D2C3",
  gold: "#D9B45B",
  goldLight: "#F2D27A",
  ink: "#11241B",
  inkMuted: "#3B4F43",
  border: "#DDD3C2",
  rowDivider: "#EBE3D5",
  crimson: "#9E2A2B",
  crimsonBg: "#FBEAE8",
  crimsonBorder: "#E8BDB9",
  cream: "#FAF6EE",
};

const FONT_SANS = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';

export interface FinanceReportCanvasInput {
  mosqueName: string;
  mosqueAddress: string;
  logoUrl?: string;
  summary: FinanceSummary;
  periodTransactions: LedgerTransaction[];
  chairmanName?: string;
  treasurerName?: string;
  printedAtMs?: number;
}

export interface RenderedReportPage {
  pageNumber: number;
  totalPages: number;
  dataUrl: string;
  blob: Blob;
  filename: string;
}

function formatFullIsoId(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const monthName = MONTH_NAMES_ID[(m ?? 1) - 1] ?? "";
  return `${d} ${monthName} ${y}`;
}

function formatPeriodFullId(summary: FinanceSummary): string {
  const start = formatFullIsoId(summary.periodStart);
  const end = formatFullIsoId(summary.periodEnd);
  if (start && end) {
    return summary.periodStart === summary.periodEnd ? start : `${start} – ${end}`;
  }
  return summary.periodLabel;
}

async function loadImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function loadLogoWithFallback(url?: string): Promise<HTMLImageElement | null> {
  const primary = await loadImage(url);
  if (primary) return primary;
  return loadImage("/logo-dkm.png");
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTopRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
): void {
  const natW = img.naturalWidth || img.width || boxW;
  const natH = img.naturalHeight || img.height || boxH;
  const scale = Math.min(boxW / natW, boxH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const drawX = x + (boxW - drawW) / 2;
  const drawY = y + (boxH - drawH) / 2;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

function drawMosqueMonogram(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  drawRoundedRect(ctx, x, y, size, size, 24);
  ctx.fillStyle = PALETTE.sageBg;
  ctx.fill();
  ctx.strokeStyle = PALETTE.emeraldBrand;
  ctx.lineWidth = 3;
  ctx.stroke();

  const cx = x + size / 2;
  const bottom = y + size * 0.76;
  ctx.fillStyle = PALETTE.emeraldBrand;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.24, bottom);
  ctx.lineTo(x + size * 0.24, y + size * 0.48);
  ctx.quadraticCurveTo(x + size * 0.24, y + size * 0.24, cx, y + size * 0.18);
  ctx.quadraticCurveTo(x + size * 0.76, y + size * 0.24, x + size * 0.76, y + size * 0.48);
  ctx.lineTo(x + size * 0.76, bottom);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x + size * 0.18, bottom + 5, size * 0.64, 8);
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i + 1)].join(" ");
        lines.push(truncateText(ctx, remaining, maxWidth));
        return lines;
      }
    }
  }

  lines.push(truncateText(ctx, current, maxWidth));
  return lines;
}

function paginateRows(rows: LedgerTransaction[]): LedgerTransaction[][] {
  if (rows.length <= PAGE_1_ROWS) {
    return [rows];
  }
  const pages: LedgerTransaction[][] = [rows.slice(0, PAGE_1_ROWS)];
  let cursor = PAGE_1_ROWS;
  while (cursor < rows.length) {
    pages.push(rows.slice(cursor, cursor + PAGE_NEXT_ROWS));
    cursor += PAGE_NEXT_ROWS;
  }
  return pages;
}

export async function renderFinanceReportPages(
  input: FinanceReportCanvasInput,
): Promise<RenderedReportPage[]> {
  if (typeof document !== "undefined" && "fonts" in document) {
    await document.fonts.ready.catch(() => undefined);
  }

  const logoImg = await loadLogoWithFallback(input.logoUrl);
  const rowPages = paginateRows(input.periodTransactions);
  const totalPages = rowPages.length;
  const periodFullText = formatPeriodFullId(input.summary);
  const printedAtLabel = formatWibDateTime(input.printedAtMs ?? Date.now());
  const pages: RenderedReportPage[] = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = LOGICAL_WIDTH * RENDER_SCALE;
    canvas.height = LOGICAL_HEIGHT * RENDER_SCALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context tidak tersedia di browser ini.");
    }

    ctx.scale(RENDER_SCALE, RENDER_SCALE);

    // 1. Clean warm ivory-parchment canvas (matching clean reference header top)
    ctx.fillStyle = PALETTE.canvas;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const pad = 56;
    const contentW = LOGICAL_WIDTH - pad * 2;

    // 2. Editorial Header (Reference Style: Bold Emerald Title on Left, Crisp Mosque Logo on Right)
    const logoSize = 176;
    const logoX = LOGICAL_WIDTH - pad - logoSize;
    const leftMaxW = logoX - pad - 32;

    ctx.fillStyle = PALETTE.emeraldBrand;
    ctx.font = `800 58px ${FONT_SANS}`;
    const titleStartY = 96;
    ctx.fillText("Laporan Kas", pad, titleStartY);

    ctx.font = `800 54px ${FONT_SANS}`;
    const nameLines = wrapTextLines(ctx, input.mosqueName || "Masjid", leftMaxW, 2);
    let cursorY = titleStartY;
    nameLines.forEach((line) => {
      cursorY += 62;
      ctx.fillText(line, pad, cursorY);
    });

    // Bold dark Period subtitle directly below title
    cursorY += 44;
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 25px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, `Periode: ${periodFullText}`, leftMaxW + 60), pad, cursorY);

    // Right-side Mosque Logo (vertically centered with header stack)
    const headerTop = 44;
    const headerBottom = Math.max(cursorY + 20, headerTop + logoSize + 10);
    const logoY = Math.round(headerTop + (headerBottom - headerTop - logoSize) / 2);

    if (logoImg) {
      drawImageContain(ctx, logoImg, logoX, logoY, logoSize, logoSize);
    } else {
      drawMosqueMonogram(ctx, logoX, logoY, logoSize);
    }

    // Uniform, consistent full-width divider line beneath header
    const dividerY = headerBottom + 10;
    ctx.fillStyle = PALETTE.sageBorder;
    ctx.fillRect(pad, dividerY, contentW, 2.5);

    // 3. Executive Summary Cards (Page 1) or Continuation Banner (Page 2+)
    let sectionY = dividerY + 28;
    if (pageIdx === 0) {
      const boxGap = 16;
      const boxW = (contentW - boxGap) / 2;
      const boxH = 102;
      const cards = [
        {
          label: "Saldo Awal",
          value: formatRupiah(input.summary.openingBalance),
          bg: PALETTE.card,
          border: PALETTE.border,
          borderWidth: 1.5,
          labelColor: PALETTE.inkMuted,
          valueColor: PALETTE.ink,
        },
        {
          label: "Total Pemasukan",
          value: `+ ${formatRupiah(input.summary.totalIncome)}`,
          bg: PALETTE.sageBg,
          border: PALETTE.sageBorder,
          borderWidth: 1.5,
          labelColor: PALETTE.emeraldButton,
          valueColor: PALETTE.emeraldButton,
        },
        {
          label: "Total Pengeluaran",
          value: `- ${formatRupiah(input.summary.totalExpense)}`,
          bg: PALETTE.crimsonBg,
          border: PALETTE.crimsonBorder,
          borderWidth: 1.5,
          labelColor: PALETTE.crimson,
          valueColor: PALETTE.crimson,
        },
        {
          label: "Saldo Akhir Kas",
          value: formatRupiah(input.summary.closingBalance),
          bg: PALETTE.emerald,
          border: PALETTE.gold,
          borderWidth: 2.5,
          labelColor: PALETTE.goldLight,
          valueColor: PALETTE.cream,
        },
      ];

      cards.forEach((card, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = pad + col * (boxW + boxGap);
        const by = sectionY + row * (boxH + boxGap);

        drawRoundedRect(ctx, bx, by, boxW, boxH, 16);
        ctx.fillStyle = card.bg;
        ctx.fill();
        ctx.strokeStyle = card.border;
        ctx.lineWidth = card.borderWidth;
        ctx.stroke();

        ctx.fillStyle = card.labelColor;
        ctx.font = `700 19px ${FONT_SANS}`;
        ctx.fillText(card.label, bx + 22, by + 34);

        ctx.fillStyle = card.valueColor;
        ctx.font = `700 34px ${FONT_MONO}`;
        ctx.fillText(truncateText(ctx, card.value, boxW - 44), bx + 22, by + 78);
      });

      sectionY += boxH * 2 + boxGap + 30;
    } else {
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 24px ${FONT_SANS}`;
      ctx.fillText(
        `Lanjutan Rincian Transaksi (Halaman ${pageIdx + 1} dari ${totalPages})`,
        pad,
        sectionY + 22,
      );
      sectionY += 44;
    }

    // 4. Section Heading for Rincian Transaksi (Page 1)
    if (pageIdx === 0) {
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 24px ${FONT_SANS}`;
      ctx.fillText(
        input.summary.cycleMode === "CUSTOM_RANGE" ? "Rincian Transaksi" : "Rincian Transaksi Pekan Ini",
        pad,
        sectionY + 18,
      );

      const countBadge = `${input.periodTransactions.length} Transaksi`;
      ctx.font = `700 18px ${FONT_SANS}`;
      const badgeTextW = ctx.measureText(countBadge).width;
      const badgeW = badgeTextW + 28;
      const badgeX = LOGICAL_WIDTH - pad - badgeW;
      drawRoundedRect(ctx, badgeX, sectionY - 8, badgeW, 34, 8);
      ctx.fillStyle = PALETTE.sageBg;
      ctx.fill();
      ctx.fillStyle = PALETTE.emeraldButton;
      ctx.fillText(countBadge, badgeX + 14, sectionY + 15);

      sectionY += 38;
    }

    // 5. Clean, Large Single-Line Mutations Table (Date | Uraian | Nominal)
    const footerTopY = LOGICAL_HEIGHT - 64;
    const tableHeight = footerTopY - sectionY - 12;
    const tableHeaderH = 54;
    const tableFooterH = 56;

    drawRoundedRect(ctx, pad, sectionY, contentW, tableHeight, 18);
    ctx.fillStyle = PALETTE.card;
    ctx.fill();
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Table Header Bar (Deep Emerald)
    drawTopRoundedRect(ctx, pad, sectionY, contentW, tableHeaderH, 18);
    ctx.fillStyle = PALETTE.emerald;
    ctx.fill();

    ctx.save();
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `700 18px ${FONT_SANS}`;
    const colDateX = pad + 24;
    const colDescX = pad + 186;
    const colAmountRightX = LOGICAL_WIDTH - pad - 24;
    const headerMidY = sectionY + tableHeaderH / 2 + 1;
    ctx.fillText("TANGGAL", colDateX, headerMidY);
    ctx.fillText("URAIAN", colDescX, headerMidY);
    ctx.textAlign = "right";
    ctx.fillText("NOMINAL", colAmountRightX, headerMidY);
    ctx.textAlign = "left";
    ctx.restore();

    const pageRows = rowPages[pageIdx] ?? [];
    const availableBodyH = tableHeight - tableHeaderH - tableFooterH;
    if (pageRows.length === 0) {
      ctx.save();
      ctx.textBaseline = "middle";
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.font = `600 24px ${FONT_SANS}`;
      ctx.textAlign = "center";
      ctx.fillText(
        input.summary.cycleMode === "CUSTOM_RANGE"
          ? "Belum ada mutasi tercatat pada periode ini."
          : "Belum ada mutasi tercatat pada pekan berjalan.",
        LOGICAL_WIDTH / 2,
        sectionY + tableHeaderH + availableBodyH / 2,
      );
      ctx.restore();
    } else {
      const maxSlots = pageIdx === 0 ? PAGE_1_ROWS : PAGE_NEXT_ROWS;
      const rowHeight = Math.min(64, Math.floor(availableBodyH / maxSlots));

      ctx.save();
      ctx.textBaseline = "middle";
      pageRows.forEach((tx, idx) => {
        const ry = sectionY + tableHeaderH + idx * rowHeight;
        if (idx % 2 === 1) {
          ctx.fillStyle = "#FAF6EE";
          ctx.fillRect(pad + 2, ry, contentW - 4, rowHeight);
        }

        if (idx > 0) {
          ctx.fillStyle = PALETTE.rowDivider;
          ctx.fillRect(pad + 18, ry, contentW - 36, 1.5);
        }

        const isIncome = tx.type === "IN";
        const rowTone = isIncome ? PALETTE.emeraldButton : PALETTE.crimson;
        const midY = ry + rowHeight / 2 + 1;

        // Date column (bold monospace, optically centered)
        ctx.fillStyle = PALETTE.inkMuted;
        ctx.font = `700 19px ${FONT_MONO}`;
        ctx.fillText(formatIsoShortId(tx.date), colDateX, midY);

        // Measure amount width first so description gets maximum clean room
        const amountStr = `${isIncome ? "+" : "-"} ${formatRupiah(tx.amount)}`;
        ctx.font = `700 24px ${FONT_MONO}`;
        const amountWidth = ctx.measureText(amountStr).width;
        const descMaxW = Math.max(260, colAmountRightX - colDescX - amountWidth - 28);

        // Description ONLY (green for income, red for expense)
        ctx.fillStyle = rowTone;
        ctx.font = `700 23px ${FONT_SANS}`;
        ctx.fillText(truncateText(ctx, tx.title, descMaxW), colDescX, midY);

        // Amount (right-aligned, green for income, red for expense)
        ctx.textAlign = "right";
        ctx.fillStyle = rowTone;
        ctx.font = `700 24px ${FONT_MONO}`;
        ctx.fillText(amountStr, colAmountRightX, midY);
        ctx.textAlign = "left";
      });

      // Subtle closing divider beneath final row when table is not completely full
      if (pageRows.length < maxSlots) {
        const lastRowBottomY = sectionY + tableHeaderH + pageRows.length * rowHeight;
        ctx.fillStyle = PALETTE.rowDivider;
        ctx.fillRect(pad + 18, lastRowBottomY, contentW - 36, 1.5);
      }
      ctx.restore();
    }

    // Recessed Table Total Row (Left: "Total", Right: Net Pemasukan - Pengeluaran)
    const tblFootY = sectionY + tableHeight - tableFooterH;
    ctx.save();
    drawRoundedRect(ctx, pad + 1, sectionY + 1, contentW - 2, tableHeight - 2, 17);
    ctx.clip();
    ctx.fillStyle = PALETTE.cardMuted;
    ctx.fillRect(pad, tblFootY, contentW, tableFooterH);
    ctx.fillStyle = PALETTE.border;
    ctx.fillRect(pad, tblFootY, contentW, 1.5);

    ctx.textBaseline = "middle";
    const footMidY = tblFootY + tableFooterH / 2 + 1;
    ctx.font = `800 22px ${FONT_SANS}`;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText("Total", colDateX, footMidY);

    const netDiff = input.summary.totalIncome - input.summary.totalExpense;
    const netText =
      netDiff === 0
        ? formatRupiah(0)
        : `${netDiff > 0 ? "+" : "-"} ${formatRupiah(Math.abs(netDiff))}`;
    ctx.textAlign = "right";
    ctx.font = `700 25px ${FONT_MONO}`;
    ctx.fillStyle = netDiff >= 0 ? PALETTE.emeraldButton : PALETTE.crimson;
    ctx.fillText(netText, colAmountRightX, footMidY);
    ctx.restore();

    // 6. Clean Minimal Footer
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.font = `600 17px ${FONT_SANS}`;
    const footerLeft = input.mosqueAddress
      ? `${input.mosqueAddress}  |  Dicetak ${printedAtLabel}`
      : `Dicetak ${printedAtLabel}`;
    ctx.fillText(truncateText(ctx, footerLeft, contentW - 180), pad, LOGICAL_HEIGHT - 28);

    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.emeraldButton;
    ctx.font = `700 17px ${FONT_SANS}`;
    ctx.fillText(`Halaman ${pageIdx + 1} / ${totalPages}`, LOGICAL_WIDTH - pad, LOGICAL_HEIGHT - 28);
    ctx.textAlign = "left";

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((out) => {
        if (out) resolve(out);
        else reject(new Error("Gagal merender gambar PNG laporan kas."));
      }, "image/png");
    });

    pages.push({
      pageNumber: pageIdx + 1,
      totalPages,
      dataUrl: canvas.toDataURL("image/png"),
      blob,
      filename:
        input.summary.cycleMode === "CUSTOM_RANGE"
          ? `laporan-kas-${input.summary.periodStart}-sd-${input.summary.periodEnd}-hal-${pageIdx + 1}.png`
          : `laporan-kas-${input.summary.periodStart}-hal-${pageIdx + 1}.png`,
    });
  }

  return pages;
}
