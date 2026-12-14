import { createClient } from "@supabase/supabase-js";
import { auth } from "./firebase";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export type MediaUploadScope = "signage" | "web" | "qris";

export interface SignUploadPayload {
  action: "sign-upload";
  mosqueId: string;
  sha256: string;
  ext: "webp" | "mp4";
  mimeType: "image/webp" | "video/mp4";
  sizeBytes: number;
  isLogo?: boolean;
  scope?: MediaUploadScope;
}

export interface SignUploadResponse {
  signedUrl: string;
  token: string;
  path: string;
  publicUrl: string;
}

export interface DeleteMediaPayload {
  action: "delete";
  mosqueId: string;
  path: string;
}

async function postGatekeeper<T>(payload: SignUploadPayload | DeleteMediaPayload): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sesi login tidak ditemukan. Silakan masuk ulang.");
  }

  const firebaseIdToken = await user.getIdToken();
  const response = await fetch(`${supabaseUrl}/functions/v1/media-gatekeeper`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
      apikey: supabasePublishableKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(body.error ?? `Gatekeeper menolak permintaan (HTTP ${response.status}).`);
  }
  return body;
}

export async function uploadToMosqueStorage(params: {
  mosqueId: string;
  sha256: string;
  file: Blob;
  ext: "webp" | "mp4";
  mimeType: "image/webp" | "video/mp4";
  isLogo?: boolean;
  scope?: MediaUploadScope;
}): Promise<{ path: string; publicUrl: string }> {
  const signed = await postGatekeeper<SignUploadResponse>({
    action: "sign-upload",
    mosqueId: params.mosqueId,
    sha256: params.sha256,
    ext: params.ext,
    mimeType: params.mimeType,
    sizeBytes: params.file.size,
    isLogo: params.isLogo,
    scope: params.scope,
  });

  const { error } = await supabase.storage
    .from("mosque-media")
    .uploadToSignedUrl(signed.path, signed.token, params.file, {
      cacheControl: "31536000",
      contentType: params.mimeType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Gagal mengunggah berkas ke penyimpanan: ${error.message}`);
  }

  return {
    path: signed.path,
    publicUrl: signed.publicUrl,
  };
}

export async function deleteFromMosqueStorage(mosqueId: string, storagePath: string): Promise<void> {
  if (!storagePath) return;
  await postGatekeeper<{ deleted: boolean; path: string }>({
    action: "delete",
    mosqueId,
    path: storagePath,
  });
}

export interface AiQuoteCuratorResponse {
  mosqueId: string;
  status: string;
  model?: string;
  geminiUsed?: boolean;
  validFrom?: string;
  validUntil?: string;
  error?: string;
}

export async function triggerAiQuoteCurator(mosqueId: string): Promise<AiQuoteCuratorResponse> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sesi login tidak ditemukan. Silakan masuk ulang.");
  }

  const firebaseIdToken = await user.getIdToken();
  const response = await fetch(`${supabaseUrl}/functions/v1/quote-curator`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
      apikey: supabasePublishableKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ mode: "manual", mosqueId, force: true }),
  });

  const body = (await response.json().catch(() => ({}))) as AiQuoteCuratorResponse;
  if (!response.ok) {
    throw new Error(body.error ?? `Gagal memperbarui jadwal Mutiara otomatis (HTTP ${response.status}).`);
  }
  return body;
}
