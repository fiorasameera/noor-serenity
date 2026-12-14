import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const BUCKET_NAME = "tv-updates";
const MAX_APK_BYTES = 52_428_800; // 50 MB (batas maksimal file pada Supabase Free Tier)
const FILE_NAME_REGEX = /^masjid-signage-v[0-9]+\.[0-9]+\.[0-9]+(?:-[a-zA-Z0-9.]+)?\.apk$/;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: "Konfigurasi lingkungan server Supabase belum lengkap." }, 500);
    }

    const uploadToken = req.headers.get("X-OTA-Upload-Token")?.trim() ?? "";
    if (!uploadToken) {
      return jsonResponse({ error: "Header X-OTA-Upload-Token wajib diisi." }, 401);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: keyRow, error: keyErr } = await supabaseAdmin
      .from("ota_upload_keys")
      .select("token_hash")
      .eq("id", "default")
      .maybeSingle();

    if (keyErr || !keyRow?.token_hash) {
      return jsonResponse({ error: "Kunci otorisasi OTA belum dikonfigurasi." }, 500);
    }

    const providedHash = await sha256Hex(uploadToken);
    if (!constantTimeEqual(providedHash, keyRow.token_hash.trim().toLowerCase())) {
      return jsonResponse({ error: "Token unggah OTA tidak valid." }, 401);
    }

    const body = (await req.json().catch(() => null)) as
      | { fileName?: unknown; sizeBytes?: unknown }
      | null;
    if (!body || typeof body.fileName !== "string") {
      return jsonResponse({ error: "Payload fileName dan sizeBytes wajib diisi." }, 400);
    }

    const fileName = body.fileName.trim();
    const sizeBytes = body.sizeBytes;
    if (!FILE_NAME_REGEX.test(fileName)) {
      return jsonResponse(
        { error: "Nama file harus berformat masjid-signage-vX.Y.Z.apk." },
        400,
      );
    }
    if (typeof sizeBytes !== "number" || !Number.isInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_APK_BYTES) {
      return jsonResponse(
        { error: `Ukuran file APK tidak valid (maksimal ${MAX_APK_BYTES} byte).` },
        400,
      );
    }

    const { data: signedData, error: signErr } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .createSignedUploadUrl(fileName, { upsert: true });

    if (signErr || !signedData) {
      return jsonResponse({ error: signErr?.message ?? "Gagal membuat Signed Upload URL APK." }, 500);
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from(BUCKET_NAME)
      .getPublicUrl(fileName);

    return jsonResponse({
      signedUrl: signedData.signedUrl,
      token: signedData.token,
      path: signedData.path,
      publicUrl: publicUrlData.publicUrl,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return jsonResponse({ error: message }, 500);
  }
});
