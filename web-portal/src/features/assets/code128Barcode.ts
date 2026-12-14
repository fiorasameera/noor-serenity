/**
 * Pure TypeScript ISO/IEC 15417 Code 128 Barcode Encoder.
 * Menggunakan Code 128C untuk string angka berpasangan (seperti Nomor Aset 8 digit)
 * dengan fallback Code 128B untuk teks ASCII umum.
 */

// 107 pola lebar bar/space (masing-masing 6 digit = 11 modul, kecuali index 106 STOP = 7 digit = 13 modul)
const CODE128_PATTERNS: readonly string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

const START_B = 104;
const START_C = 105;
const STOP_CODE = 106;
const QUIET_ZONE_MODULES = 10;

export interface EncodedBarcode {
  value: string;
  subset: "C" | "B";
  codes: number[];
  checksum: number;
  modules: boolean[];
  totalModules: number;
}

export function encodeCode128(rawValue: string): EncodedBarcode {
  const value = rawValue.trim();
  if (!value) {
    throw new Error("Nilai barcode tidak boleh kosong.");
  }

  const isEvenDigits = /^[0-9]+$/.test(value) && value.length % 2 === 0;
  const codes: number[] = [];
  let subset: "C" | "B";

  if (isEvenDigits) {
    subset = "C";
    codes.push(START_C);
    for (let i = 0; i < value.length; i += 2) {
      codes.push(Number.parseInt(value.slice(i, i + 2), 10));
    }
  } else {
    subset = "B";
    codes.push(START_B);
    for (let i = 0; i < value.length; i += 1) {
      const charCode = value.charCodeAt(i);
      if (charCode < 32 || charCode > 126) {
        throw new Error(`Karakter barcode tidak didukung di posisi ${i + 1}.`);
      }
      codes.push(charCode - 32);
    }
  }

  let checksumSum = codes[0];
  for (let pos = 1; pos < codes.length; pos += 1) {
    checksumSum += pos * codes[pos];
  }
  const checksum = checksumSum % 103;
  codes.push(checksum);
  codes.push(STOP_CODE);

  const modules: boolean[] = Array.from({ length: QUIET_ZONE_MODULES }, () => false);
  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code];
    for (let i = 0; i < pattern.length; i += 1) {
      const width = Number.parseInt(pattern[i], 10);
      const isBar = i % 2 === 0;
      for (let w = 0; w < width; w += 1) {
        modules.push(isBar);
      }
    }
  }
  for (let i = 0; i < QUIET_ZONE_MODULES; i += 1) {
    modules.push(false);
  }

  return {
    value,
    subset,
    codes,
    checksum,
    modules,
    totalModules: modules.length,
  };
}

export interface BarcodeBarRect {
  x: number;
  width: number;
}

export function getBarcodeBarRects(encoded: EncodedBarcode): BarcodeBarRect[] {
  const rects: BarcodeBarRect[] = [];
  let start = -1;
  for (let i = 0; i < encoded.modules.length; i += 1) {
    if (encoded.modules[i]) {
      if (start === -1) start = i;
    } else if (start !== -1) {
      rects.push({ x: start, width: i - start });
      start = -1;
    }
  }
  if (start !== -1) {
    rects.push({ x: start, width: encoded.modules.length - start });
  }
  return rects;
}

export function buildCode128SvgMarkup(
  value: string,
  options?: { height?: number; barColor?: string; backgroundColor?: string },
): string {
  const encoded = encodeCode128(value);
  const height = options?.height ?? 56;
  const barColor = options?.barColor ?? "#000000";
  const backgroundColor = options?.backgroundColor ?? "#FFFFFF";
  const rects = getBarcodeBarRects(encoded)
    .map((r) => `<rect x="${r.x}" y="0" width="${r.width}" height="${height}" fill="${barColor}"/>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${encoded.totalModules} ${height}" shape-rendering="crispEdges"><rect width="${encoded.totalModules}" height="${height}" fill="${backgroundColor}"/>${rects}</svg>`;
}

export function drawCode128OnCanvas(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const encoded = encodeCode128(value);
  const moduleWidth = width / encoded.totalModules;
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = "#000000";
  for (const rect of getBarcodeBarRects(encoded)) {
    ctx.fillRect(x + rect.x * moduleWidth, y, rect.width * moduleWidth, height);
  }
  ctx.restore();
}
