import { pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashPinWebCrypto, verifyPinWebCrypto } from "./crypto";
import { encodeEmailKey } from "./emailKey";

describe("crypto & emailKey compatibility", () => {
  it("produces PBKDF2-SHA256 hash verifiable by Node crypto / Android RFC 8018 implementation", async () => {
    const encoded = await hashPinWebCrypto("654321", 10_000);
    const parts = encoded.split("$");
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe("pbkdf2_sha256");
    expect(parts[1]).toBe("10000");

    const salt = Buffer.from(parts[2], "base64");
    const expected = Buffer.from(parts[3], "base64");
    const nodeDerived = pbkdf2Sync(Buffer.from("654321", "utf8"), salt, 10_000, 32, "sha256");

    expect(nodeDerived.equals(expected)).toBe(true);
    expect(await verifyPinWebCrypto("654321", encoded)).toBe(true);
    expect(await verifyPinWebCrypto("111111", encoded)).toBe(false);
  });

  it("normalizes all dots in email keys", () => {
    expect(encodeEmailKey("sample.user@example.org")).toBe("sample,user@example,org");
  });
});
