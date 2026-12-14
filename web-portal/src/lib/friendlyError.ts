export function isPopupCancelledError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err);
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return true;
  }
  const msg = getRawErrorMessage(err).toLowerCase();
  return msg.includes("popup-closed-by-user") || msg.includes("cancelled-popup-request");
}

function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === "object" && "code" in err && typeof err.code === "string") {
    return err.code;
  }
  const raw = getRawErrorMessage(err);
  const match = raw.match(/\(([a-z0-9-]+\/[a-z0-9-]+)\)/i);
  return match ? match[1] : "";
}

function getRawErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return "";
}

export function toFriendlyError(
  err: unknown,
  fallback = "Terjadi kendala saat memproses permintaan. Silakan coba lagi.",
): string {
  const code = getFirebaseErrorCode(err).toLowerCase();
  const raw = getRawErrorMessage(err);
  const lower = raw.toLowerCase();

  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Email atau kata sandi tidak cocok. Periksa kembali atau gunakan Masuk dengan Akun Google.";
  }
  if (code === "auth/invalid-email") {
    return "Format alamat email belum valid. Periksa kembali penulisan email Anda.";
  }
  if (code === "auth/too-many-requests" || lower.includes("too-many-requests")) {
    return "Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.";
  }
  if (code === "auth/user-disabled") {
    return "Akun ini dinonaktifkan oleh administrator. Hubungi Superadmin DKM untuk bantuan.";
  }
  if (code === "auth/popup-blocked") {
    return "Jendela masuk Google diblokir oleh peramban. Izinkan pop-up atau coba lagi untuk dialihkan langsung.";
  }
  if (code === "auth/unauthorized-domain") {
    return "Alamat situs ini belum diizinkan untuk login Google. Hubungi pengelola sistem DKM.";
  }
  if (code === "auth/requires-recent-login") {
    return "Demi keamanan, silakan keluar lalu masuk kembali sebelum melakukan perubahan ini.";
  }
  if (code === "auth/network-request-failed" || lower.includes("network-request-failed") || lower.includes("failed to fetch")) {
    return "Koneksi internet terputus atau tidak stabil. Periksa jaringan Anda lalu coba lagi.";
  }
  if (code === "permission_denied" || lower.includes("permission_denied") || lower.includes("permission denied")) {
    return "Anda tidak memiliki hak akses untuk mengubah data ini. Periksa peran akun atau hubungi Superadmin.";
  }
  if (lower.includes("quota") || lower.includes("storage")) {
    return raw.trim() || "Penyimpanan penuh atau berkas tidak dapat disimpan. Kurangi ukuran berkas lalu coba lagi.";
  }

  // Never surface raw Firebase technical wrapper text directly
  if (raw && !raw.startsWith("Firebase:") && !lower.includes("auth/")) {
    return raw;
  }

  return fallback;
}
