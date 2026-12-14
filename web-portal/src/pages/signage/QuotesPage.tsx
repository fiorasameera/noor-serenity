import { push, ref } from "firebase/database";
import { ArrowDown, ArrowUp, BookOpenText, MessageSquarePlus, Pencil, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
  SwitchControl,
} from "../../components/FormControls";
import { ItemActionMenu } from "../../components/ItemActionMenu";
import { AnimatedDisclosure } from "../../components/motion/AnimatedDisclosure";
import { ConfirmDialog, EmptyState, LoadingState } from "../../components/StateViews";
import { TvPreviewFrame } from "../../components/TvPreviewFrame";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { SPRING_SNAPPY } from "../../lib/motionTokens";
import { buildOrderUpdates, sortOrderedMap } from "../../lib/orderedList";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { triggerAiQuoteCurator } from "../../lib/supabase";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { AiQuoteKind, AiQuotePrayerSlot, QuoteItem } from "../../types/mosque";

const MAX_ACTIVE_QUOTES = 10;
const RECOMMENDED_MAX_CHARS = 220;

const SLOT_LABELS: Array<{ key: AiQuotePrayerSlot; label: string }> = [
  { key: "SUBUH", label: "Subuh" },
  { key: "ZUHUR", label: "Zuhur" },
  { key: "ASAR", label: "Asar" },
  { key: "MAGRIB", label: "Magrib" },
  { key: "ISYA", label: "Isya" },
];

type SourceModeValue = "BOTH" | "QURAN" | "HADITH_SHAHIH";

function getWibTodayIso(): string {
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortIsoDate(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${d} ${months[(m ?? 1) - 1] ?? ""} ${y}`;
}

function toSourceMode(kinds?: AiQuoteKind[]): SourceModeValue {
  if (!kinds || kinds.length === 0) return "BOTH";
  const hasQuran = kinds.includes("QURAN");
  const hasHadith = kinds.includes("HADITH_SHAHIH");
  if (hasQuran && hasHadith) return "BOTH";
  if (hasQuran) return "QURAN";
  return "HADITH_SHAHIH";
}

function fromSourceMode(mode: SourceModeValue): AiQuoteKind[] {
  if (mode === "QURAN") return ["QURAN"];
  if (mode === "HADITH_SHAHIH") return ["HADITH_SHAHIH"];
  return ["QURAN", "HADITH_SHAHIH"];
}

export function QuotesPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const [newText, setNewText] = useState("");
  const [newSource, setNewSource] = useState("");
  const [newTextError, setNewTextError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editSource, setEditSource] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<QuoteItem | null>(null);
  const [recentlyMovedId, setRecentlyMovedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiRefreshing, setAiRefreshing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    if (!recentlyMovedId) return;
    const timer = window.setTimeout(() => setRecentlyMovedId(null), 1200);
    return () => window.clearTimeout(timer);
  }, [recentlyMovedId]);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="list" label="Memuat daftar Mutiara & Hadits..." />;
  }

  const items = sortOrderedMap(mosqueData.quotes);
  const activeCount = items.filter((item) => item.active).length;

  const aiConfig = mosqueData.config.aiQuotes;
  const aiEnabled = aiConfig?.enabled !== false;
  const aiMaxPerSlot = Math.min(3, Math.max(1, aiConfig?.maxActiveAiQuotes ?? 2));
  const aiSourceMode = toSourceMode(aiConfig?.allowedKinds);
  const todayIso = getWibTodayIso();
  const aiScheduleMap = mosqueData.aiQuoteSchedule ?? {};
  const scheduledDates = Object.keys(aiScheduleMap).sort();
  const previewDateIso = aiScheduleMap[todayIso] ? todayIso : scheduledDates[scheduledDates.length - 1];
  const previewDaySlots = previewDateIso ? aiScheduleMap[previewDateIso] : undefined;

  async function onToggleAiQuotes(nextEnabled: boolean) {
    if (!activeMosqueId || aiBusy || aiRefreshing) return;
    const prevEnabled = aiEnabled;
    setAiError(null);
    setAiBusy(true);
    try {
      await commitMosqueUpdate(
        activeMosqueId,
        {
          [`mosques/${activeMosqueId}/config/aiQuotes/enabled`]: nextEnabled,
          [`mosques/${activeMosqueId}/config/aiQuotes/maxActiveAiQuotes`]: aiMaxPerSlot,
          [`mosques/${activeMosqueId}/config/aiQuotes/allowedKinds`]: fromSourceMode(aiSourceMode),
        },
        "aiQuotes",
      );
      showToast.success(
        nextEnabled ? "Mutiara otomatis per waktu sholat diaktifkan di TV." : "Mutiara otomatis dinonaktifkan di TV.",
        {
          label: "Urungkan",
          onClick: async () => {
            await commitMosqueUpdate(
              activeMosqueId,
              {
                [`mosques/${activeMosqueId}/config/aiQuotes/enabled`]: prevEnabled,
              },
              "aiQuotes",
            );
          },
        },
      );
    } catch (err) {
      const msg = toFriendlyError(err, "Gagal mengubah pengaturan Mutiara otomatis.");
      setAiError(msg);
      showToast.error(msg);
    } finally {
      setAiBusy(false);
    }
  }

  async function onUpdateAiPreferences(nextMax: number, nextSourceMode: SourceModeValue) {
    if (!activeMosqueId || aiBusy || aiRefreshing) return;
    setAiError(null);
    setAiBusy(true);
    try {
      await commitMosqueUpdate(
        activeMosqueId,
        {
          [`mosques/${activeMosqueId}/config/aiQuotes/enabled`]: aiEnabled,
          [`mosques/${activeMosqueId}/config/aiQuotes/maxActiveAiQuotes`]: nextMax,
          [`mosques/${activeMosqueId}/config/aiQuotes/allowedKinds`]: fromSourceMode(nextSourceMode),
        },
        "aiQuotes",
      );
      showToast.success("Preferensi Mutiara otomatis disimpan. Klik Perbarui Jadwal Sekarang untuk menerapkan langsung.");
    } catch (err) {
      const msg = toFriendlyError(err, "Gagal menyimpan preferensi Mutiara otomatis.");
      setAiError(msg);
      showToast.error(msg);
    } finally {
      setAiBusy(false);
    }
  }

  async function onRefreshAiScheduleNow() {
    if (!activeMosqueId || aiRefreshing || aiBusy) return;
    setAiError(null);
    setAiRefreshing(true);
    try {
      const res = await triggerAiQuoteCurator(activeMosqueId);
      const rangeLabel =
        res.validFrom && res.validUntil
          ? `${formatShortIsoDate(res.validFrom)} s.d. ${formatShortIsoDate(res.validUntil)}`
          : "7 hari ke depan";
      showToast.success(`Jadwal Mutiara otomatis diperbarui (${rangeLabel}).`);
    } catch (err) {
      const msg = toFriendlyError(err, "Gagal memperbarui jadwal Mutiara otomatis.");
      setAiError(msg);
      showToast.error(msg);
    } finally {
      setAiRefreshing(false);
    }
  }

  async function onCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeMosqueId) return;
    const cleanText = newText.trim();
    const cleanSource = newSource.trim();
    if (cleanText.length < 8) {
      setNewTextError("Isi Mutiara & Hadits minimal 8 karakter.");
      return;
    }
    if (activeCount >= MAX_ACTIVE_QUOTES) {
      showToast.error(
        `Maksimal ${MAX_ACTIVE_QUOTES} Mutiara & Hadits aktif sekaligus. Sembunyikan atau hapus satu item lebih dulu.`,
      );
      return;
    }

    setNewTextError(null);
    setBusy(true);
    try {
      const id = push(ref(db, `mosques/${activeMosqueId}/quotes`)).key;
      if (!id) throw new Error("Gagal membuat ID item baru.");

      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/quotes/${id}`]: {
          text: cleanText,
          source: cleanSource || "Nasihat Islam",
          order: items.length + 1,
          active: true,
        },
      });
      setNewText("");
      setNewSource("");
      showToast.success("Mutiara & Hadits baru ditambahkan.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan Mutiara & Hadits."));
    } finally {
      setBusy(false);
    }
  }

  function startInlineEdit(item: QuoteItem) {
    setEditingId(item.id);
    setEditText(item.text);
    setEditSource(item.source);
    setEditError(null);
  }

  async function onSaveInlineEdit(item: QuoteItem) {
    if (!activeMosqueId || busy) return;
    const cleanText = editText.trim();
    const cleanSource = editSource.trim();
    if (cleanText.length < 8) {
      setEditError("Isi Mutiara & Hadits minimal 8 karakter.");
      return;
    }

    setEditError(null);
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/quotes/${item.id}`]: {
          text: cleanText,
          source: cleanSource || "Nasihat Islam",
          order: item.order,
          active: item.active,
        },
      });
      setEditingId(null);
      showToast.success("Mutiara & Hadits berhasil diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui Mutiara & Hadits."));
    } finally {
      setBusy(false);
    }
  }

  async function onToggleActive(item: QuoteItem) {
    if (!activeMosqueId || busy) return;
    if (!item.active && activeCount >= MAX_ACTIVE_QUOTES) {
      showToast.error(`Maksimal ${MAX_ACTIVE_QUOTES} Mutiara & Hadits aktif sekaligus.`);
      return;
    }
    const prevActive = item.active;
    const nextActive = !prevActive;
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/quotes/${item.id}/active`]: nextActive,
      });
      showToast.success(nextActive ? "Mutiara diaktifkan di layar TV." : "Mutiara disembunyikan dari TV.", {
        label: "Urungkan",
        onClick: async () => {
          await commitMosqueUpdate(activeMosqueId, {
            [`mosques/${activeMosqueId}/quotes/${item.id}/active`]: prevActive,
          });
        },
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengubah status tayang."));
    } finally {
      setBusy(false);
    }
  }

  async function onMove(index: number, dir: -1 | 1) {
    if (!activeMosqueId || busy) return;
    const movedItem = items[index];
    const updates = buildOrderUpdates(`mosques/${activeMosqueId}/quotes`, items, index, dir);
    if (!updates) return;
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, updates);
      if (movedItem) setRecentlyMovedId(movedItem.id);
      showToast.success("Urutan Mutiara & Hadits diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengurutkan ulang."));
    } finally {
      setBusy(false);
    }
  }

  async function onConfirmDelete() {
    if (!activeMosqueId || !deleteTarget) return;
    const backup = { ...deleteTarget };
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/quotes/${deleteTarget.id}`]: null,
      });
      if (editingId === deleteTarget.id) {
        setEditingId(null);
      }
      setDeleteTarget(null);
      showToast.success("Mutiara & Hadits dihapus.", {
        label: "Urungkan",
        onClick: async () => {
          await commitMosqueUpdate(activeMosqueId, {
            [`mosques/${activeMosqueId}/quotes/${backup.id}`]: {
              text: backup.text,
              source: backup.source,
              order: backup.order,
              active: backup.active,
            },
          });
        },
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menghapus Mutiara & Hadits."));
    } finally {
      setBusy(false);
    }
  }

  const firstActive = items.find((i) => i.active) ?? items[0];
  const previewQuoteText =
    newText.trim() || (editingId ? editText.trim() : "") || firstActive?.text || "Sebaik-baik amal adalah shalat pada awal waktunya.";
  const previewQuoteSource =
    newText.trim()
      ? newSource.trim() || "Nasihat Islam"
      : editingId
        ? editSource.trim() || "Nasihat Islam"
        : firstActive?.source || "HR. Tirmidzi & Hakim";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mutiara & Hadits"
        subtitle={`Ditampilkan bergantian di layar utama TV. Mutiara manual aktif: ${activeCount} / ${MAX_ACTIVE_QUOTES} item.`}
        badge={`${activeCount}/${MAX_ACTIVE_QUOTES} Aktif`}
      />

      <section
        aria-labelledby="ai-quotes-heading"
        className="noor-card space-y-4 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 border-b border-outline/15 pb-4 sm:flex-row sm:items-start">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-secondary-container text-primary"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 id="ai-quotes-heading" className="text-base font-bold text-on-surface sm:text-lg">
              Kurasi Mutiara Otomatis per Waktu Sholat
            </h2>
            <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
              Menampilkan ayat Al-Qur&apos;an (terjemahan resmi Kemenag RI) dan hadits shahih (Bukhari &amp; Muslim) yang
              berganti otomatis pada setiap waktu sholat. Jadwal disiapkan 7 hari sekaligus agar TV tetap berjalan saat
              offline, sementara mutiara manual di bawah tetap diprioritaskan.
            </p>
          </div>
        </div>

        <SwitchControl
          id="ai-quotes-enabled"
          label="Tampilkan Mutiara Otomatis di Layar TV"
          description="Jika dimatikan, layar TV hanya akan menampilkan mutiara manual dari pengurus DKM."
          checked={aiEnabled}
          disabled={aiBusy || aiRefreshing}
          onChange={(next) => void onToggleAiQuotes(next)}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="ai-quotes-count"
            label="Jumlah Mutiara Otomatis per Waktu Sholat"
            hint="Disarankan 2 item agar rotasi slide tetap ringkas."
          >
            <select
              id="ai-quotes-count"
              value={aiMaxPerSlot}
              disabled={!aiEnabled || aiBusy || aiRefreshing}
              onChange={(e) => void onUpdateAiPreferences(Number(e.target.value), aiSourceMode)}
              className={inputClassName}
            >
              <option value={1}>1 mutiara per waktu sholat</option>
              <option value={2}>2 mutiara per waktu sholat (Disarankan)</option>
              <option value={3}>3 mutiara per waktu sholat</option>
            </select>
          </FormField>

          <FormField
            id="ai-quotes-source"
            label="Sumber Dalil Terverifikasi"
            hint="Semua teks diambil utuh dari pustaka terverifikasi (tanpa karangan bebas)."
          >
            <select
              id="ai-quotes-source"
              value={aiSourceMode}
              disabled={!aiEnabled || aiBusy || aiRefreshing}
              onChange={(e) => void onUpdateAiPreferences(aiMaxPerSlot, e.target.value as SourceModeValue)}
              className={inputClassName}
            >
              <option value="BOTH">Al-Qur&apos;an &amp; Hadits Shahih</option>
              <option value="QURAN">Al-Qur&apos;an Saja (Kemenag RI)</option>
              <option value="HADITH_SHAHIH">Hadits Shahih Saja (Bukhari &amp; Muslim)</option>
            </select>
          </FormField>
        </div>

        {aiError ? (
          <div
            role="alert"
            className="rounded-xl border border-error/35 bg-error-container px-4 py-3 text-xs font-semibold text-on-error-container"
          >
            {aiError}
          </div>
        ) : null}

        <div className="noor-card-muted flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5 text-xs text-on-surface-variant">
            {aiConfig?.validFrom && aiConfig?.validUntil ? (
              <>
                <p className="font-bold text-on-surface">
                  Jadwal 7 hari tersimpan: {formatShortIsoDate(aiConfig.validFrom)} s.d.{" "}
                  {formatShortIsoDate(aiConfig.validUntil)}
                </p>
                <p>
                  Pembaruan otomatis berjalan setiap pekan (Senin dini hari WIB) agar kuota API tetap hemat.
                </p>
              </>
            ) : (
              <p className="font-bold text-on-surface">
                Belum ada jadwal otomatis tersimpan. Klik tombol di samping untuk menyiapkan jadwal 7 hari pertama.
              </p>
            )}
          </div>
          <Button
            variant="secondary"
            disabled={!aiEnabled || aiBusy || aiRefreshing}
            onClick={() => void onRefreshAiScheduleNow()}
            className="shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${aiRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{aiRefreshing ? "Menyiapkan Jadwal..." : "Perbarui Jadwal Sekarang"}</span>
          </Button>
        </div>

        <AnimatedDisclosure
          summary={
            previewDateIso
              ? `Pratinjau Jadwal Mutiara Otomatis (${formatShortIsoDate(previewDateIso)})`
              : "Pratinjau Jadwal Mutiara Otomatis Hari Ini"
          }
          className="border-t border-outline/18 pt-2"
        >
          {previewDaySlots ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {SLOT_LABELS.map(({ key, label }) => {
                const slotItems = (previewDaySlots[key] ?? []).slice(0, aiMaxPerSlot);
                return (
                  <div
                    key={key}
                    className="space-y-2 rounded-xl border border-outline/20 bg-surface-container/45 p-3.5"
                  >
                    <p className="text-xs font-bold text-primary uppercase">Waktu {label}</p>
                    {slotItems.length === 0 ? (
                      <p className="text-xs text-on-surface-variant">Belum ada entri untuk slot ini.</p>
                    ) : (
                      <ul className="space-y-2">
                        {slotItems.map((entry, idx) => (
                          <li key={`${key}-${entry.corpusId}-${idx}`} className="space-y-0.5 text-xs">
                            <p className="leading-relaxed text-on-surface">&ldquo;{entry.text}&rdquo;</p>
                            <p className="font-semibold text-on-surface-variant">{entry.source}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-on-surface-variant">
              Belum ada jadwal otomatis untuk hari ini. Klik &ldquo;Perbarui Jadwal Sekarang&rdquo; di atas untuk
              mengisi jadwal 7 hari ke depan.
            </p>
          )}
        </AnimatedDisclosure>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr] xl:items-start">
        <div className="space-y-6">
          <form onSubmit={(e) => void onCreateSubmit(e)} noValidate>
            <SectionCard
              title="Tambah Mutiara Manual Pengurus (Diprioritaskan)"
              description="Teks manual tampil bergantian dengan jadwal otomatis dengan prioritas urutan atas."
              icon={MessageSquarePlus}
            >
              <FormField
                id="quote-text"
                label="Teks Mutiara / Hadits / Ayat"
                labelRight={
                  <span
                    className={`font-mono text-xs font-semibold ${
                      newText.trim().length > RECOMMENDED_MAX_CHARS ? "text-error" : "text-on-surface-variant"
                    }`}
                  >
                    {newText.trim().length} / {RECOMMENDED_MAX_CHARS} karakter disarankan
                  </span>
                }
                error={newTextError ?? undefined}
              >
                <textarea
                  id="quote-text"
                  rows={3}
                  value={newText}
                  onChange={(e) => {
                    setNewText(e.target.value);
                    if (newTextError) setNewTextError(null);
                  }}
                  placeholder="Tulis teks singkat yang mudah dibaca jamaah dari jarak jauh"
                  className={`${inputClassName} min-h-24`}
                />
              </FormField>

              <FormField id="quote-source" label="Sumber Riwayat / Keterangan">
                <input
                  id="quote-source"
                  type="text"
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  placeholder="Contoh: HR. Bukhari & Muslim"
                  className={inputClassName}
                />
              </FormField>

              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>
                  {busy ? "Menyimpan..." : "Tambahkan Mutiara & Hadits"}
                </Button>
              </div>
            </SectionCard>
          </form>

          {items.length === 0 ? (
            <EmptyState
              title="Belum ada Mutiara & Hadits tersimpan"
              description="Tambahkan minimal satu hadits atau nasihat adab melalui formulir di atas agar tampil di layar TV."
            />
          ) : (
            <SectionCard
              title="Daftar Mutiara Manual"
              description="Kelola urutan tayang dan status aktif item."
              icon={BookOpenText}
            >
              <motion.ul layout className="space-y-3">
                <AnimatePresence initial={false}>
                  {items.map((item, idx) => {
                    const isEditingThis = editingId === item.id;
                    const isRecentlyMoved = recentlyMovedId === item.id;
                    return (
                      <motion.li
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={SPRING_SNAPPY}
                        key={item.id}
                        className={`rounded-xl border p-4 transition-colors duration-300 ${
                          isEditingThis
                            ? "border-primary bg-secondary-container/25"
                            : isRecentlyMoved
                              ? "border-tertiary bg-tertiary-container/30 ring-2 ring-tertiary/65"
                              : "border-outline/22 bg-surface-container/35"
                        }`}
                      >
                        {isEditingThis ? (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-primary">Mengubah Mutiara #{idx + 1}</span>
                            </div>
                            <FormField
                              id={`edit-quote-text-${item.id}`}
                              label="Teks Mutiara / Hadits / Ayat"
                              error={editError ?? undefined}
                            >
                              <textarea
                                id={`edit-quote-text-${item.id}`}
                                rows={3}
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                className={`${inputClassName} min-h-24`}
                              />
                            </FormField>
                            <FormField id={`edit-quote-source-${item.id}`} label="Sumber Riwayat / Keterangan">
                              <input
                                id={`edit-quote-source-${item.id}`}
                                type="text"
                                value={editSource}
                                onChange={(e) => setEditSource(e.target.value)}
                                className={inputClassName}
                              />
                            </FormField>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() => setEditingId(null)}
                                className="text-xs"
                              >
                                Batal
                              </Button>
                              <Button
                                type="button"
                                disabled={busy}
                                onClick={() => void onSaveInlineEdit(item)}
                                className="text-xs"
                              >
                                {busy ? "Menyimpan..." : "Simpan Perubahan"}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="tabular-nums rounded-[6px] border border-outline/20 bg-surface px-2 py-0.5 font-mono text-xs font-bold text-on-surface-variant">
                                  #{idx + 1}
                                </span>
                                <Badge tone={item.active ? "success" : "neutral"}>
                                  {item.active ? "Aktif" : "Disembunyikan"}
                                </Badge>
                                <span className="text-xs font-bold text-primary">{item.source}</span>
                              </div>
                              <p className="text-sm leading-relaxed text-on-surface">{item.text}</p>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={item.active}
                                disabled={busy}
                                onClick={() => void onToggleActive(item)}
                                className={`inline-flex min-h-11 items-center rounded-[10px] border px-3.5 text-xs font-bold transition-colors disabled:opacity-40 ${
                                  item.active
                                    ? "border-primary/35 bg-secondary-container text-on-secondary-container"
                                    : "border-outline/35 bg-surface text-on-surface hover:bg-surface-container-high"
                                }`}
                              >
                                {item.active ? "Tayang" : "Disembunyikan"}
                              </button>
                              <button
                                type="button"
                                disabled={busy || idx === 0}
                                aria-label={`Naikkan urutan mutiara ${idx + 1}`}
                                onClick={() => void onMove(idx, -1)}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface text-on-surface hover:bg-surface-container-high disabled:opacity-40"
                              >
                                <ArrowUp className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busy || idx === items.length - 1}
                                aria-label={`Turunkan urutan mutiara ${idx + 1}`}
                                onClick={() => void onMove(idx, 1)}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface text-on-surface hover:bg-surface-container-high disabled:opacity-40"
                              >
                                <ArrowDown className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => startInlineEdit(item)}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-outline/35 bg-surface px-3.5 text-xs font-bold text-on-surface hover:bg-surface-container-high"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Ubah</span>
                              </button>
                              <ItemActionMenu
                                label={`Menu lainnya untuk mutiara ${idx + 1}`}
                                disabled={busy}
                                items={[
                                  {
                                    label: "Naikkan Urutan",
                                    icon: <ArrowUp className="h-4 w-4" aria-hidden="true" />,
                                    disabled: idx === 0,
                                    onSelect: () => void onMove(idx, -1),
                                  },
                                  {
                                    label: "Turunkan Urutan",
                                    icon: <ArrowDown className="h-4 w-4" aria-hidden="true" />,
                                    disabled: idx === items.length - 1,
                                    onSelect: () => void onMove(idx, 1),
                                  },
                                  {
                                    label: "Hapus Mutiara",
                                    icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
                                    danger: true,
                                    onSelect: () => setDeleteTarget(item),
                                  },
                                ]}
                              />
                            </div>
                          </div>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </motion.ul>
            </SectionCard>
          )}
        </div>

        {/* Right Column: Plain Clean Ivory Quote Preview Inside 16:9 TV Frame */}
        <div className="noor-card p-5 xl:sticky xl:top-6">
          <TvPreviewFrame
            label={newText.trim().length > 0 ? "Pratinjau Kutipan Baru di TV (16:9)" : "Pratinjau Kutipan di TV (16:9)"}
            mosqueName={mosqueData.config.name}
            mosqueAddress={mosqueData.config.address}
            logoUrl={mosqueData.config.logoUrl}
          >
            <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center space-y-2 text-center">
              <span className="rounded-[5px] border border-[#145A41]/25 bg-[#E3EFE8] px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#145A41] uppercase">
                Mutiara &amp; Hadits
              </span>
              <div className="h-px w-24 bg-[#D9B45B]/65" aria-hidden="true" />
              <p className="line-clamp-3 text-xs font-bold leading-snug text-[#11241B] italic sm:text-sm">
                &ldquo;{previewQuoteText}&rdquo;
              </p>
              <div className="h-px w-24 bg-[#D9B45B]/65" aria-hidden="true" />
              <p className="truncate text-[10px] font-bold text-[#145A41] sm:text-xs">{previewQuoteSource}</p>
            </div>
          </TvPreviewFrame>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Mutiara & Hadits?"
        description="Item yang dihapus akan hilang dari daftar tampilan TV pada sinkronisasi berikutnya."
        confirmLabel="Ya, Hapus"
        danger
        busy={busy}
        onConfirm={() => void onConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
