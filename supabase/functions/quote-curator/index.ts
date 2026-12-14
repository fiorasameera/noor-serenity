import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "npm:jose@6.2.17";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const PRAYER_SLOTS = ["SUBUH", "ZUHUR", "ASAR", "MAGRIB", "ISYA"] as const;
type PrayerSlot = (typeof PRAYER_SLOTS)[number];
type CorpusKind = "QURAN" | "HADITH_SHAHIH";

const PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODEL = "gemini-3.8-flash";
const MAX_MANUAL_REGEN_PER_DAY = 5;
const SCHEDULE_DAYS = 7;
const MIN_FRESH_DAYS_BEFORE_CRON_REGEN = 3;

interface CorpusRow {
  id: string;
  kind: CorpusKind;
  text_id: string;
  source_ref: string;
  grade: string;
  themes: string[];
}

interface AiQuotesConfig {
  enabled?: boolean;
  maxActiveAiQuotes?: number;
  allowedKinds?: CorpusKind[];
  lastGeneratedAt?: number;
  lastModel?: string;
  validFrom?: string;
  validUntil?: string;
}

interface AiQuoteEntry {
  corpusId: string;
  kind: CorpusKind;
  text: string;
  source: string;
}

type DaySlotSchedule = Record<PrayerSlot, AiQuoteEntry[]>;
type WeekSchedule = Record<string, DaySlotSchedule>;

interface AiQuoteMeta {
  recentCorpusIds?: string[];
  manualRegenDate?: string;
  manualRegenCount?: number;
  lastRunAt?: number;
  lastRunMode?: "cron" | "manual";
  lastModel?: string;
  corpusSize?: number;
  geminiUsed?: boolean;
  lastError?: string | null;
}

interface ServiceAccountJson {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

interface CuratorRequest {
  mode?: "cron" | "manual";
  mosqueId?: string;
  force?: boolean;
}

interface MemberRecord {
  role?: string;
  permissions?: {
    signage?: boolean;
  };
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

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getWibTodayIso(nowMs = Date.now()): string {
  const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function getWeekdayNameId(isoDate: string): { name: string; isFriday: boolean } {
  const [y, m, d] = isoDate.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const names = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  return { name: names[day] ?? "Hari", isFriday: day === 5 };
}

async function getRuntimeSecret(
  supabaseAdmin: SupabaseClient,
  secretName: "GEMINI_API_KEY" | "FIREBASE_SERVICE_ACCOUNT_B64" | "QUOTE_CRON_SECRET",
): Promise<string | null> {
  const fromEnv = Deno.env.get(secretName)?.trim();
  if (fromEnv) return fromEnv;

  const { data, error } = await supabaseAdmin.rpc("get_quote_curator_secret", {
    p_name: secretName,
  });
  if (error || typeof data !== "string" || !data.trim()) {
    return null;
  }
  return data.trim();
}

async function verifyFirebaseUserAndRole(
  firebaseIdToken: string,
  mosqueId: string,
  firebaseProjectId: string,
  firebaseDbUrl: string,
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

  const hasSignageAccess = member.permissions
    ? member.permissions.signage === true
    : member.role === "superadmin" || member.role === "manager" || member.role === "content_admin";

  if (!hasSignageAccess) {
    throw new Error("Hanya pengurus dengan hak akses Signage TV yang diizinkan mengelola Mutiara AI.");
  }

  return { uid, role: member.role ?? "custom" };
}

async function mintFirebaseAdminAccessToken(serviceAccountB64: string): Promise<string> {
  const decoded = new TextDecoder().decode(
    Uint8Array.from(atob(serviceAccountB64), (c) => c.charCodeAt(0)),
  );
  const sa = JSON.parse(decoded) as ServiceAccountJson;
  if (!sa.client_email || !sa.private_key) {
    throw new Error("Service account Firebase tidak lengkap.");
  }

  const tokenUri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const privateKey = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({
    scope:
      "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email",
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience(tokenUri)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);

  const tokenRes = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(`Gagal menukar token OAuth2 Firebase (HTTP ${tokenRes.status}): ${errText.slice(0, 200)}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error("Response OAuth2 Firebase tidak mengandung access_token.");
  }
  return tokenJson.access_token;
}

async function rtdbGet<T>(dbUrl: string, path: string, accessToken: string, shallow = false): Promise<T | null> {
  const base = dbUrl.replace(/\/+$/, "");
  const cleanPath = path.replace(/^\/+/, "");
  const query = shallow
    ? `shallow=true&access_token=${encodeURIComponent(accessToken)}`
    : `access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(`${base}/${cleanPath}.json?${query}`);
  if (!res.ok) {
    throw new Error(`RTDB GET /${cleanPath} gagal (HTTP ${res.status}).`);
  }
  return (await res.json()) as T | null;
}

async function rtdbRootPatch(
  dbUrl: string,
  updates: Record<string, unknown>,
  accessToken: string,
): Promise<void> {
  const base = dbUrl.replace(/\/+$/, "");
  const res = await fetch(`${base}/.json?access_token=${encodeURIComponent(accessToken)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`RTDB PATCH gagal (HTTP ${res.status}): ${body.slice(0, 250)}`);
  }
}

function normalizeAllowedKinds(raw?: unknown): CorpusKind[] {
  if (!Array.isArray(raw)) return ["QURAN", "HADITH_SHAHIH"];
  const valid = raw.filter(
    (k): k is CorpusKind => k === "QURAN" || k === "HADITH_SHAHIH",
  );
  return valid.length > 0 ? [...new Set(valid)] : ["QURAN", "HADITH_SHAHIH"];
}

function clampQuotesPerSlot(raw?: unknown): number {
  const n = typeof raw === "number" ? Math.round(raw) : 2;
  return Math.min(3, Math.max(1, Number.isFinite(n) ? n : 2));
}

function countValidFutureDays(
  existingSchedule: Record<string, Record<string, unknown>> | null | undefined,
  todayIso: string,
  requiredPerSlot: number,
  allowedKinds: Set<CorpusKind>,
): number {
  if (!existingSchedule || typeof existingSchedule !== "object") return 0;
  let validDays = 0;
  for (const [dateIso, daySlots] of Object.entries(existingSchedule)) {
    if (dateIso < todayIso || !daySlots || typeof daySlots !== "object") continue;
    const allSlotsReady = PRAYER_SLOTS.every((slot) => {
      const list = daySlots[slot];
      if (!Array.isArray(list) || list.length < requiredPerSlot) return false;
      return list.every(
        (item) =>
          item &&
          typeof item === "object" &&
          typeof (item as AiQuoteEntry).text === "string" &&
          typeof (item as AiQuoteEntry).source === "string" &&
          allowedKinds.has((item as AiQuoteEntry).kind),
      );
    });
    if (allSlotsReady) validDays += 1;
  }
  return validDays;
}

interface GeminiDayPlan {
  date: string;
  SUBUH: string[];
  ZUHUR: string[];
  ASAR: string[];
  MAGRIB: string[];
  ISYA: string[];
}

interface GeminiBatchPlan {
  days: GeminiDayPlan[];
}

const SLOT_THEME_WEIGHTS: Record<PrayerSlot, string[]> = {
  SUBUH: ["subuh", "dzikir", "sholat", "syukur", "ilmu", "hidayah", "masjid", "ibadah"],
  ZUHUR: ["zuhur", "rezeki", "amal", "infaq", "akhlak", "takwa", "sholat", "jamaah"],
  ASAR: ["asar", "waktu", "sabar", "optimis", "sholat", "muhasabah", "dzikir"],
  MAGRIB: ["magrib", "keluarga", "masjid", "syukur", "dzikir", "akhlak", "doa", "ukhuwah"],
  ISYA: ["isya", "doa", "taubat", "muhasabah", "tawakal", "iman", "sholat", "ikhlas"],
};

function buildGeminiSchema() {
  const slotSchema = { type: "array", items: { type: "string" } };
  return {
    type: "object",
    properties: {
      days: {
        type: "array",
        items: {
          type: "object",
          properties: {
            date: { type: "string" },
            SUBUH: slotSchema,
            ZUHUR: slotSchema,
            ASAR: slotSchema,
            MAGRIB: slotSchema,
            ISYA: slotSchema,
          },
          required: ["date", "SUBUH", "ZUHUR", "ASAR", "MAGRIB", "ISYA"],
        },
      },
    },
    required: ["days"],
  };
}

function extractInteractionText(payload: Record<string, unknown>): string {
  const steps = Array.isArray(payload.steps) ? payload.steps : [];
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i] as { type?: string; content?: Array<{ type?: string; text?: string }> };
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      const joined = step.content
        .filter((c) => typeof c?.text === "string")
        .map((c) => c.text)
        .join("");
      if (joined.trim()) return joined.trim();
    }
  }
  const outputs = Array.isArray(payload.outputs) ? payload.outputs : [];
  for (let i = outputs.length - 1; i >= 0; i -= 1) {
    const out = outputs[i] as { type?: string; text?: string };
    if (typeof out?.text === "string" && out.text.trim()) {
      return out.text.trim();
    }
  }
  throw new Error("Respon Gemini Interactions API tidak berisi teks JSON.");
}

async function callGeminiCurator(
  apiKey: string,
  corpus: CorpusRow[],
  dates: string[],
  quotesPerSlot: number,
  recentIds: string[],
): Promise<{ plan: GeminiBatchPlan; model: string }> {
  const compactCorpus = corpus
    .map((row) => `${row.id}|${row.kind === "QURAN" ? "Q" : "H"}|${row.themes.join(",")}`)
    .join("\n");

  const dateGuide = dates
    .map((d) => {
      const { name, isFriday } = getWeekdayNameId(d);
      return `${d} (${name}${isFriday ? " - JUMAT" : ""})`;
    })
    .join(", ");

  const recentSetHint = recentIds.slice(0, 25).join(", ") || "none";

  const systemInstruction =
    "You are an Islamic content curator for a mosque digital signage TV. " +
    "You MUST ONLY select exact IDs from the provided CORPUS list. NEVER invent new IDs. " +
    `For each of the 7 dates and each of the 5 slots (SUBUH, ZUHUR, ASAR, MAGRIB, ISYA), return EXACTLY ${quotesPerSlot} distinct IDs. ` +
    "Match slot themes (SUBUH: pagi/dzikir/sholat/ilmu; ZUHUR: amanah/infaq/akhlak/rezeki; ASAR: waktu/sabar/optimis; MAGRIB: keluarga/masjid/syukur; ISYA: doa/taubat/muhasabah/iman). " +
    "On Jumat (Friday), prioritize themes jumat, shalawat, infaq, ukhuwah, masjid. " +
    "Maximize variety: avoid repeating IDs across the 7 days and avoid RECENT_IDS whenever possible. " +
    "Balance Q (Al-Qur'an) and H (Hadits Shahih) when both exist in CORPUS.";

  const inputPrompt =
    `DATES: ${dateGuide}\n` +
    `QUOTES_PER_SLOT: ${quotesPerSlot}\n` +
    `RECENT_IDS_TO_AVOID: ${recentSetHint}\n` +
    `CORPUS (id|Q_or_H|themes):\n${compactCorpus}`;

  const modelsToTry = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
  let lastError: Error | null = null;

  for (const model of modelsToTry) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30_000);
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          store: false,
          system_instruction: systemInstruction,
          input: inputPrompt,
          generation_config: {
            temperature: 0.4,
            max_output_tokens: 4096,
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: buildGeminiSchema(),
          },
        }),
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`Gemini ${model} HTTP ${res.status}: ${errBody.slice(0, 220)}`);
      }

      const data = (await res.json()) as Record<string, unknown>;
      const rawJson = extractInteractionText(data);
      const parsed = JSON.parse(rawJson) as GeminiBatchPlan;
      if (!parsed || !Array.isArray(parsed.days)) {
        throw new Error(`Gemini ${model} mengembalikan struktur JSON tidak sesuai skema.`);
      }
      return { plan: parsed, model };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError ?? new Error("Semua model Gemini gagal merespons.");
}

function scoreCorpusCandidate(
  row: CorpusRow,
  slot: PrayerSlot,
  isFriday: boolean,
  usedInWeek: Set<string>,
  recentSet: Set<string>,
  existingKindsInSlot: CorpusKind[],
  seedHash: number,
): number {
  let score = 0;
  const preferredThemes = SLOT_THEME_WEIGHTS[slot];
  for (const t of row.themes) {
    if (preferredThemes.includes(t)) score += 6;
    if (isFriday && (t === "jumat" || t === "shalawat" || t === "infaq" || t === "ukhuwah")) {
      score += 8;
    }
  }
  if (!usedInWeek.has(row.id)) score += 25;
  if (!recentSet.has(row.id)) score += 10;
  if (existingKindsInSlot.length > 0 && !existingKindsInSlot.includes(row.kind)) {
    score += 7; // encourage QURAN + HADITH mix within a slot
  }
  // Small deterministic tie-breaker based on id + seed
  let h = seedHash;
  for (let i = 0; i < row.id.length; i += 1) {
    h = (h * 31 + row.id.charCodeAt(i)) % 997;
  }
  score += (h % 5) * 0.1;
  return score;
}

function buildVerifiedWeekSchedule(params: {
  corpus: CorpusRow[];
  dates: string[];
  quotesPerSlot: number;
  recentIds: string[];
  geminiPlan: GeminiBatchPlan | null;
}): { schedule: WeekSchedule; usedIds: string[]; groundedCount: number; fallbackFillCount: number } {
  const { corpus, dates, quotesPerSlot, recentIds, geminiPlan } = params;
  const corpusById = new Map(corpus.map((r) => [r.id, r]));
  const planByDate = new Map<string, GeminiDayPlan>();
  if (geminiPlan?.days) {
    for (const day of geminiPlan.days) {
      if (day?.date) planByDate.set(day.date, day);
    }
  }

  const recentSet = new Set(recentIds);
  const usedInWeek = new Set<string>();
  const usedOrder: string[] = [];
  const schedule: WeekSchedule = {};
  let groundedCount = 0;
  let fallbackFillCount = 0;

  for (let dayIdx = 0; dayIdx < dates.length; dayIdx += 1) {
    const dateIso = dates[dayIdx];
    const { isFriday } = getWeekdayNameId(dateIso);
    const geminiDay = planByDate.get(dateIso);
    const dayEntry = {} as DaySlotSchedule;
    const usedToday = new Set<string>();

    for (let slotIdx = 0; slotIdx < PRAYER_SLOTS.length; slotIdx += 1) {
      const slot = PRAYER_SLOTS[slotIdx];
      const slotEntries: AiQuoteEntry[] = [];
      const rawIds = Array.isArray(geminiDay?.[slot]) ? geminiDay[slot] : [];

      // 1. Accept strictly grounded IDs from Gemini response
      for (const candidateId of rawIds) {
        if (slotEntries.length >= quotesPerSlot) break;
        if (typeof candidateId !== "string") continue;
        const row = corpusById.get(candidateId.trim());
        if (!row) continue; // Zero hallucination: silently discard unknown IDs
        if (usedToday.has(row.id)) continue;

        slotEntries.push({
          corpusId: row.id,
          kind: row.kind,
          text: row.text_id,
          source: row.source_ref,
        });
        usedToday.add(row.id);
        usedInWeek.add(row.id);
        usedOrder.push(row.id);
        groundedCount += 1;
      }

      // 2. Deterministic verified fallback fill for any missing slot items
      while (slotEntries.length < quotesPerSlot && corpus.length > 0) {
        const seedHash = dayIdx * 37 + slotIdx * 13 + slotEntries.length * 7;
        const existingKinds = slotEntries.map((e) => e.kind);
        let bestRow: CorpusRow | null = null;
        let bestScore = -Infinity;

        for (const row of corpus) {
          if (usedToday.has(row.id) && corpus.length > usedToday.size) continue;
          const sc = scoreCorpusCandidate(
            row,
            slot,
            isFriday,
            usedInWeek,
            recentSet,
            existingKinds,
            seedHash,
          );
          if (sc > bestScore) {
            bestScore = sc;
            bestRow = row;
          }
        }

        if (!bestRow) break;
        slotEntries.push({
          corpusId: bestRow.id,
          kind: bestRow.kind,
          text: bestRow.text_id,
          source: bestRow.source_ref,
        });
        usedToday.add(bestRow.id);
        usedInWeek.add(bestRow.id);
        usedOrder.push(bestRow.id);
        fallbackFillCount += 1;
      }

      dayEntry[slot] = slotEntries;
    }

    schedule[dateIso] = dayEntry;
  }

  return {
    schedule,
    usedIds: [...new Set(usedOrder)],
    groundedCount,
    fallbackFillCount,
  };
}

async function curateForMosque(params: {
  mosqueId: string;
  mode: "cron" | "manual";
  force: boolean;
  firebaseDbUrl: string;
  adminAccessToken: string;
  geminiApiKey: string;
  allCorpus: CorpusRow[];
}): Promise<Record<string, unknown>> {
  const { mosqueId, mode, force, firebaseDbUrl, adminAccessToken, geminiApiKey, allCorpus } = params;
  const nowMs = Date.now();
  const todayIso = getWibTodayIso(nowMs);
  const dates = Array.from({ length: SCHEDULE_DAYS }, (_, idx) => addDaysIso(todayIso, idx));

  const [aiConfigRaw, existingSchedule, metaRaw] = await Promise.all([
    rtdbGet<AiQuotesConfig>(firebaseDbUrl, `mosques/${mosqueId}/config/aiQuotes`, adminAccessToken),
    rtdbGet<Record<string, Record<string, unknown>>>(
      firebaseDbUrl,
      `mosques/${mosqueId}/aiQuoteSchedule`,
      adminAccessToken,
    ),
    rtdbGet<AiQuoteMeta>(firebaseDbUrl, `aiQuoteMeta/${mosqueId}`, adminAccessToken),
  ]);

  const enabled = aiConfigRaw?.enabled !== false;
  const quotesPerSlot = clampQuotesPerSlot(aiConfigRaw?.maxActiveAiQuotes);
  const allowedKinds = normalizeAllowedKinds(aiConfigRaw?.allowedKinds);
  const allowedKindSet = new Set<CorpusKind>(allowedKinds);

  if (!enabled) {
    if (mode === "manual") {
      return {
        mosqueId,
        status: "disabled",
        httpStatus: 400,
        error: "Fitur Mutiara AI sedang dinonaktifkan. Aktifkan terlebih dahulu untuk memperbarui jadwal.",
      };
    }
    return { mosqueId, status: "skipped", reason: "disabled_by_dkm" };
  }

  // Enforce daily rate-limit on manual portal trigger
  let nextManualDate = metaRaw?.manualRegenDate ?? todayIso;
  let nextManualCount = metaRaw?.manualRegenCount ?? 0;
  if (mode === "manual") {
    if (nextManualDate === todayIso && nextManualCount >= MAX_MANUAL_REGEN_PER_DAY) {
      return {
        mosqueId,
        status: "rate_limited",
        httpStatus: 429,
        error: `Batas pembaruan manual Mutiara AI (${MAX_MANUAL_REGEN_PER_DAY}x per hari) telah tercapai. Silakan coba lagi besok.`,
      };
    }
    if (nextManualDate !== todayIso) {
      nextManualDate = todayIso;
      nextManualCount = 1;
    } else {
      nextManualCount += 1;
    }
  }

  // On cron runs, skip Gemini call when >= 3 valid future days are already cached (1 Gemini call / week!)
  if (mode === "cron" && !force) {
    const freshDays = countValidFutureDays(existingSchedule, todayIso, quotesPerSlot, allowedKindSet);
    if (freshDays >= MIN_FRESH_DAYS_BEFORE_CRON_REGEN) {
      return {
        mosqueId,
        status: "skipped",
        reason: "schedule_still_fresh",
        freshDays,
      };
    }
  }

  const filteredCorpus = allCorpus.filter((r) => allowedKindSet.has(r.kind));
  if (filteredCorpus.length === 0) {
    return {
      mosqueId,
      status: "error",
      httpStatus: 500,
      error: "Korpus terverifikasi kosong untuk kategori sumber yang dipilih.",
    };
  }

  const recentIds = Array.isArray(metaRaw?.recentCorpusIds)
    ? metaRaw.recentCorpusIds.filter((id): id is string => typeof id === "string")
    : [];

  let geminiPlan: GeminiBatchPlan | null = null;
  let usedModel = "deterministic-fallback";
  let geminiUsed = false;
  let geminiError: string | null = null;

  try {
    const result = await callGeminiCurator(
      geminiApiKey,
      filteredCorpus,
      dates,
      quotesPerSlot,
      recentIds,
    );
    geminiPlan = result.plan;
    usedModel = result.model;
    geminiUsed = true;
  } catch (err) {
    geminiError = err instanceof Error ? err.message : String(err);
  }

  const { schedule, usedIds, groundedCount, fallbackFillCount } = buildVerifiedWeekSchedule({
    corpus: filteredCorpus,
    dates,
    quotesPerSlot,
    recentIds,
    geminiPlan,
  });

  const updatedRecentIds = [...usedIds, ...recentIds.filter((id) => !usedIds.includes(id))].slice(
    0,
    40,
  );

  const updates: Record<string, unknown> = {
    [`mosques/${mosqueId}/aiQuoteSchedule`]: schedule,
    [`mosques/${mosqueId}/config/aiQuotes`]: {
      enabled: true,
      maxActiveAiQuotes: quotesPerSlot,
      allowedKinds,
      lastGeneratedAt: nowMs,
      lastModel: usedModel,
      validFrom: dates[0],
      validUntil: dates[dates.length - 1],
    },
    [`mosques/${mosqueId}/config/sectionUpdatedAt/aiQuotes`]: nowMs,
    [`mosques/${mosqueId}/meta/syncVersion`]: { ".sv": { increment: 1 } },
    [`mosques/${mosqueId}/meta/lastUpdated`]: { ".sv": "timestamp" },
    [`aiQuoteMeta/${mosqueId}`]: {
      recentCorpusIds: updatedRecentIds,
      manualRegenDate: nextManualDate,
      manualRegenCount: nextManualCount,
      lastRunAt: nowMs,
      lastRunMode: mode,
      lastModel: usedModel,
      corpusSize: filteredCorpus.length,
      geminiUsed,
      groundedCount,
      fallbackFillCount,
      lastError: geminiError,
    },
  };

  await rtdbRootPatch(firebaseDbUrl, updates, adminAccessToken);

  return {
    mosqueId,
    status: "updated",
    mode,
    model: usedModel,
    geminiUsed,
    groundedCount,
    fallbackFillCount,
    validFrom: dates[0],
    validUntil: dates[dates.length - 1],
    todayPreview: schedule[todayIso],
    ...(geminiError ? { fallbackNotice: geminiError } : {}),
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const firebaseProjectId = Deno.env.get("FIREBASE_PROJECT_ID") ?? "signage-project-masjid2";
    const firebaseDbUrl =
      Deno.env.get("FIREBASE_DATABASE_URL") ??
      "https://signage-project-masjid2-default-rtdb.asia-southeast1.firebasedatabase.app";

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return jsonResponse({ error: "Konfigurasi internal Supabase tidak lengkap." }, 500);
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [geminiApiKey, serviceAccountB64, cronSecret] = await Promise.all([
      getRuntimeSecret(supabaseAdmin, "GEMINI_API_KEY"),
      getRuntimeSecret(supabaseAdmin, "FIREBASE_SERVICE_ACCOUNT_B64"),
      getRuntimeSecret(supabaseAdmin, "QUOTE_CRON_SECRET"),
    ]);

    if (!geminiApiKey || !serviceAccountB64 || !cronSecret) {
      return jsonResponse(
        { error: "Konfigurasi secret GEMINI / Firebase Service Account / Cron belum lengkap di server." },
        503,
      );
    }

    const body = ((await req.json().catch(() => ({}))) ?? {}) as CuratorRequest;
    const incomingCronSecret = req.headers.get("X-Cron-Secret")?.trim() ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);

    let mode: "cron" | "manual";
    let targetMosqueIds: string[] = [];
    let force = body.force === true;

    if (incomingCronSecret) {
      if (!timingSafeEqual(incomingCronSecret, cronSecret)) {
        return jsonResponse({ error: "X-Cron-Secret tidak valid." }, 401);
      }
      mode = "cron";
    } else if (bearerMatch) {
      mode = "manual";
      force = true;
      const mosqueId = body.mosqueId ?? "";
      if (!SAFE_ID_REGEX.test(mosqueId)) {
        return jsonResponse({ error: "mosqueId tidak valid." }, 400);
      }
      try {
        await verifyFirebaseUserAndRole(
          bearerMatch[1].trim(),
          mosqueId,
          firebaseProjectId,
          firebaseDbUrl,
        );
      } catch (authErr) {
        const msg = authErr instanceof Error ? authErr.message : "Otorisasi gagal.";
        return jsonResponse({ error: msg }, 403);
      }
      targetMosqueIds = [mosqueId];
    } else {
      return jsonResponse(
        { error: "Wajib menyertakan Authorization Bearer <firebaseIdToken> atau X-Cron-Secret." },
        401,
      );
    }

    const adminAccessToken = await mintFirebaseAdminAccessToken(serviceAccountB64);

    if (mode === "cron") {
      if (body.mosqueId) {
        if (!SAFE_ID_REGEX.test(body.mosqueId)) {
          return jsonResponse({ error: "mosqueId tidak valid." }, 400);
        }
        targetMosqueIds = [body.mosqueId];
      } else {
        const mosqueKeys = await rtdbGet<Record<string, boolean>>(
          firebaseDbUrl,
          "mosques",
          adminAccessToken,
          true,
        );
        targetMosqueIds = Object.keys(mosqueKeys ?? {}).filter((id) => SAFE_ID_REGEX.test(id));
      }
    }

    const { data: corpusData, error: corpusErr } = await supabaseAdmin
      .from("islamic_corpus")
      .select("id, kind, text_id, source_ref, grade, themes")
      .eq("active", true);

    if (corpusErr || !corpusData || corpusData.length === 0) {
      return jsonResponse(
        { error: `Gagal memuat korpus terverifikasi: ${corpusErr?.message ?? "kosong"}` },
        500,
      );
    }

    const allCorpus = corpusData as CorpusRow[];
    const results: Record<string, unknown>[] = [];

    for (const mosqueId of targetMosqueIds) {
      const outcome = await curateForMosque({
        mosqueId,
        mode,
        force,
        firebaseDbUrl,
        adminAccessToken,
        geminiApiKey,
        allCorpus,
      });
      if (mode === "manual" && typeof outcome.httpStatus === "number") {
        return jsonResponse({ error: outcome.error, ...outcome }, outcome.httpStatus);
      }
      results.push(outcome);
    }

    if (mode === "manual") {
      return jsonResponse(results[0] ?? { status: "empty" }, 200);
    }

    return jsonResponse({
      mode: "cron",
      processed: results.length,
      results,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return jsonResponse({ error: message }, 500);
  }
});
