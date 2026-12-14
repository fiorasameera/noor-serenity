import { describe, expect, it } from "vitest";
import { buildCode128SvgMarkup, encodeCode128 } from "./code128Barcode";

describe("SIMANSET+ code128Barcode", () => {
  it("encodes 8-digit asset numbers using Code 128C with valid mod-103 checksum", () => {
    const encoded = encodeCode128("00110250");
    expect(encoded.subset).toBe("C");
    // Start C (105) + 4 digit pairs [00, 11, 02, 50] + checksum + stop
    // Checksum = (105 + 1*0 + 2*11 + 3*2 + 4*50) % 103 = (105 + 0 + 22 + 6 + 200) % 103 = 333 % 103 = 24
    expect(encoded.codes).toEqual([105, 0, 11, 2, 50, 24, 106]);
    expect(encoded.checksum).toBe(24);
    // 10 quiet + 6*11 symbol modules + 13 stop modules + 10 quiet = 99 modules
    expect(encoded.totalModules).toBe(99);
  });

  it("generates crisp SVG markup with explicit white quiet zone and black bars", () => {
    const svg = buildCode128SvgMarkup("00110260");
    expect(svg).toContain('viewBox="0 0 99 56"');
    expect(svg).toContain('fill="#FFFFFF"');
    expect(svg).toContain('fill="#000000"');
  });
});
