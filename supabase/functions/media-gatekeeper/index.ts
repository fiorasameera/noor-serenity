import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.2.17";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

const MAX_IMAGE_BYTES = 300 * 1024; // 300 KB (.webp)
const MAX_VIDEO_BYTES = 15 * 1024 * 1024; // 15 MB (.mp4)
const MAX_MEDIA_FILES_PER_MOSQUE = 25;
const MAX_WEB_IMAGES_PER_MOSQUE = 60;
const MAX_QRIS_IMAGES_PER_MOSQUE = 10;
const BUCKET_NAME = "mosque-media";
const SHA256_REGEX = /^[a-f0-9]{64}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

type MediaScope = "signage" | "web" | "qris";

interface SignUploadRequest {
  action: "sign-upload";
  mosqueId: string;
  sha256: string;
  ext: "webp" | "mp4";
  mimeType: "image/webp" | "video/mp4";
  sizeBytes: number;
  isLogo?: boolean;
  scope?: MediaScope;
}

interface DeleteMediaRequest {
  action: "delete";
  mosqueId: string;
  path: string;
}

type GatekeeperRequest = SignUploadRequest | DeleteMediaRequest;

interface MemberPermissions {
  signage?: boolean;
  kas?: boolean;
  web_public?: boolean;
  aset?: boolean;
  administrasi?: boolean;
}

interface MemberRecord {
  role?: string;
  permissions?: MemberPermissions;
  active?: boolean;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

async function verifyFirebaseUserAndRole(
  firebaseIdToken: string,
  mosqueId: string,
  firebaseProjectId: string,
  firebaseDbUrl: string,
  requiredPermission: "signage" | "web_public" | "kas",
): Promise<{ uid: string; role: string }> {
  const { payload } = await jwtVerify(firebaseIdToken, GOOGLE_JWKS, {
    issuer: `https://securetoken.google.com/${firebaseProjectId}`,
    audience: firebaseProjectId,
  });

  const uid = payload.sub;
  if (!uid || typeof uid !== "string") {
    throw new Error("UID tidak ditemukan di dalam Firebase JWT.");
  }

  const normalizedDbUrl = firebaseDbUrl.replace(/\/+$/, "");
  const memberUrl = `${normalizedDbUrl}/members/${encodeURIComponent(mosqueId)}/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(firebaseIdToken)}`;
  const memberRes = await fetch(memberUrl);

  if (!memberRes.ok) {
    throw new Error(`Gagal memverifikasi keanggotaan DKM di RTDB (HTTP ${memberRes.status}).`);
  }

  const member = (await memberRes.json()) as MemberRecord | null;
  if (!member || member.active !== true) {
    throw new Error("Akun pengurus tidak aktif atau tidak terdaftar pada masjid ini.");
  }

  const allowedLegacyRoles =
    requiredPermission === "kas"
      ? ["superadmin", "manager", "treasurer"]
      : ["superadmin", "manager", "content_admin"];

  const hasPermission = member.permissions
    ? member.permissions[requiredPermission] === true
    : Boolean(member.role && allowedLegacyRoles.includes(member.role));

  if (!hasPermission) {
    const labelMap = {
      kas: "Kas Keuangan (berkas QRIS)",
      web_public: "Web Publik",
      signage: "Signage TV",
    };
    throw new Error(`Akun Anda tidak memiliki hak akses ${labelMap[requiredPermission]}.`);
  }

  return { uid, role: member.role ?? "custom" };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return jsonResponse({ error: "Header Authorization Bearer <firebaseIdToken> wajib disertakan." }, 401);
    }
    const firebaseIdToken = match[1].trim();

    const firebaseProjectId = Deno.env.get("FIREBASE_PROJECT_ID") ?? "signage-project-masjid2";
    const firebaseDbUrl =
      Deno.env.get("FIREBASE_DATABASE_URL") ??
      "https://signage-project-masjid2-default-rtdb.asia-southeast1.firebasedatabase.app";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!firebaseProjectId || !firebaseDbUrl) {
      return jsonResponse(
        {
          error:
            "Konfigurasi secret FIREBASE_PROJECT_ID / FIREBASE_DATABASE_URL belum diatur pada Edge Function.",
        },
        503,
      );
    }

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return jsonResponse({ error: "Konfigurasi internal Supabase tidak lengkap." }, 500);
    }

    const body = (await req.json()) as GatekeeperRequest;
    const mosqueId = body?.mosqueId ?? "";
    if (!SAFE_ID_REGEX.test(mosqueId)) {
      return jsonResponse({ error: "mosqueId tidak valid." }, 400);
    }

    const isQrisScope =
      (body.action === "sign-upload" && body.scope === "qris") ||
      (body.action === "delete" && typeof body.path === "string" && body.path.startsWith(`mosques/${mosqueId}/qris/`));
    const isWebScope =
      (body.action === "sign-upload" && body.scope === "web") ||
      (body.action === "delete" && typeof body.path === "string" && body.path.startsWith(`mosques/${mosqueId}/web/`));
    const requiredPermission = isQrisScope ? "kas" : isWebScope ? "web_public" : "signage";

    // Verifikasi JWT Firebase & hak akses di RTDB (/members/{mosqueId}/{uid})
    try {
      await verifyFirebaseUserAndRole(firebaseIdToken, mosqueId, firebaseProjectId, firebaseDbUrl, requiredPermission);
    } catch (authErr) {
      const msg = authErr instanceof Error ? authErr.message : "Otorisasi gagal.";
      return jsonResponse({ error: msg }, 403);
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (body.action === "sign-upload") {
      const { sha256, ext, mimeType, sizeBytes, isLogo, scope } = body;

      if (!SHA256_REGEX.test(sha256)) {
        return jsonResponse({ error: "Format sha256 harus 64 karakter hex huruf kecil." }, 400);
      }

      if (
        (ext === "webp" && mimeType !== "image/webp") ||
        (ext === "mp4" && mimeType !== "video/mp4") ||
        (ext !== "webp" && ext !== "mp4")
      ) {
        return jsonResponse({ error: "Hanya mendukung image/webp (.webp) dan video/mp4 (.mp4)." }, 400);
      }

      if ((scope === "web" || scope === "qris") && ext !== "webp") {
        return jsonResponse({ error: "Unggahan Web Publik dan QRIS hanya mendukung format gambar .webp." }, 400);
      }

      if (typeof sizeBytes !== "number" || sizeBytes <= 0 || !Number.isInteger(sizeBytes)) {
        return jsonResponse({ error: "Ukuran file (sizeBytes) tidak valid." }, 400);
      }

      if (ext === "webp" && sizeBytes > MAX_IMAGE_BYTES) {
        return jsonResponse({ error: `Ukuran gambar WebP melebihi batas 300 KB (${sizeBytes} byte).` }, 400);
      }

      if (ext === "mp4" && sizeBytes > MAX_VIDEO_BYTES) {
        return jsonResponse({ error: `Ukuran video MP4 melebihi batas 15 MB (${sizeBytes} byte).` }, 400);
      }

      const folder = isLogo
        ? `mosques/${mosqueId}/logo`
        : scope === "web"
          ? `mosques/${mosqueId}/web`
          : scope === "qris"
            ? `mosques/${mosqueId}/qris`
            : `mosques/${mosqueId}/media`;
      const objectPath = `${folder}/${sha256}.${ext}`;

      const maxFilesForFolder =
        scope === "web"
          ? MAX_WEB_IMAGES_PER_MOSQUE
          : scope === "qris"
            ? MAX_QRIS_IMAGES_PER_MOSQUE
            : MAX_MEDIA_FILES_PER_MOSQUE;

      // Periksa kuota jumlah file aktif per folder (kecuali logo)
      if (!isLogo) {
        const { data: existingFiles, error: listErr } = await supabaseAdmin.storage
          .from(BUCKET_NAME)
          .list(folder, { limit: maxFilesForFolder + 5 });

        if (listErr) {
          return jsonResponse({ error: `Gagal memeriksa kuota media: ${listErr.message}` }, 500);
        }

        const targetFileName = `${sha256}.${ext}`;
        const activeFiles = (existingFiles ?? []).filter((f) => f.name !== ".emptyFolderPlaceholder");
        const alreadyExists = activeFiles.some((f) => f.name === targetFileName);
        if (!alreadyExists && activeFiles.length >= maxFilesForFolder) {
          return jsonResponse(
            { error: `Kuota media folder ini penuh (maksimal ${maxFilesForFolder} file). Hapus media lama terlebih dahulu.` },
            400,
          );
        }
      }

      const { data: signedData, error: signErr } = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .createSignedUploadUrl(objectPath, { upsert: true });

      if (signErr || !signedData) {
        return jsonResponse({ error: signErr?.message ?? "Gagal membuat Signed Upload URL." }, 500);
      }

      const { data: publicUrlData } = supabaseAdmin.storage
        .from(BUCKET_NAME)
        .getPublicUrl(objectPath);

      return jsonResponse({
        signedUrl: signedData.signedUrl,
        token: signedData.token,
        path: signedData.path,
        publicUrl: publicUrlData.publicUrl,
      });
    }

    if (body.action === "delete") {
      const { path } = body;
      const validObjectPath = new RegExp(`^mosques/${mosqueId}/(media|logo|web|qris)/[a-f0-9]{64}\\.(webp|mp4)$`);
      if (typeof path !== "string" || !validObjectPath.test(path)) {
        return jsonResponse({ error: "Path file tidak valid untuk masjid ini." }, 400);
      }

      const { error: removeErr } = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .remove([path]);

      if (removeErr) {
        return jsonResponse({ error: `Gagal menghapus file: ${removeErr.message}` }, 500);
      }

      return jsonResponse({ deleted: true, path });
    }

    return jsonResponse({ error: "Action tidak dikenali." }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return jsonResponse({ error: message }, 500);
  }
});
