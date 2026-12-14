import { push, ref } from "firebase/database";
import { ArrowDown, ArrowUp, ListOrdered, Pause, Pencil, Play, ScrollText, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
} from "../../components/FormControls";
import { ItemActionMenu } from "../../components/ItemActionMenu";
import { ConfirmDialog, EmptyState, LoadingState } from "../../components/StateViews";
import { TvPreviewFrame } from "../../components/TvPreviewFrame";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { SPRING_SNAPPY } from "../../lib/motionTokens";
import { buildOrderUpdates, sortOrderedMap } from "../../lib/orderedList";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { RunningTextItem } from "../../types/mosque";

const MAX_ACTIVE_TEXTS = 10;

export function RunningTextPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const [newText, setNewText] = useState("");
  const [newError, setNewError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const [tickerPaused, setTickerPaused] = useState(() =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const [deleteTarget, setDeleteTarget] = useState<RunningTextItem | null>(null);
  const [recentlyMovedId, setRecentlyMovedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!recentlyMovedId) return;
    const timer = window.setTimeout(() => setRecentlyMovedId(null), 1200);
    return () => window.clearTimeout(timer);
  }, [recentlyMovedId]);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="list" label="Memuat daftar Teks Berjalan..." />;
  }

  const items = sortOrderedMap(mosqueData.runningTexts);
  const activeCount = items.filter((item) => item.active).length;

  async function onCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeMosqueId) return;
    const cleanText = newText.trim();
    if (cleanText.length < 5) {
      setNewError("Isi pengumuman minimal 5 karakter.");
      return;
    }
    if (activeCount >= MAX_ACTIVE_TEXTS) {
      showToast.error(`Maksimal ${MAX_ACTIVE_TEXTS} Teks Berjalan aktif sekaligus.`);
      return;
    }

    setNewError(null);
    setBusy(true);
    try {
      const id = push(ref(db, `mosques/${activeMosqueId}/runningTexts`)).key;
      if (!id) throw new Error("Gagal membuat ID Teks Berjalan.");

      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/runningTexts/${id}`]: {
          text: cleanText,
          order: items.length + 1,
          active: true,
        },
      });
      setNewText("");
      showToast.success("Teks Berjalan baru ditambahkan.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan Teks Berjalan."));
    } finally {
      setBusy(false);
    }
  }

  function startInlineEdit(item: RunningTextItem) {
    setEditingId(item.id);
    setEditText(item.text);
    setEditError(null);
  }

  async function onSaveInlineEdit(item: RunningTextItem) {
    if (!activeMosqueId || busy) return;
    const cleanText = editText.trim();
    if (cleanText.length < 5) {
      setEditError("Isi pengumuman minimal 5 karakter.");
      return;
    }

    setEditError(null);
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/runningTexts/${item.id}`]: {
          text: cleanText,
          order: item.order,
          active: item.active,
        },
      });
      setEditingId(null);
      showToast.success("Teks Berjalan diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui Teks Berjalan."));
    } finally {
      setBusy(false);
    }
  }

  async function onToggleActive(item: RunningTextItem) {
    if (!activeMosqueId || busy) return;
    if (!item.active && activeCount >= MAX_ACTIVE_TEXTS) {
      showToast.error(`Maksimal ${MAX_ACTIVE_TEXTS} Teks Berjalan aktif sekaligus.`);
      return;
    }
    const prevActive = item.active;
    const nextActive = !prevActive;
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/runningTexts/${item.id}/active`]: nextActive,
      });
      showToast.success(nextActive ? "Teks Berjalan diaktifkan di TV." : "Teks Berjalan disembunyikan dari TV.", {
        label: "Urungkan",
        onClick: async () => {
          await commitMosqueUpdate(activeMosqueId, {
            [`mosques/${activeMosqueId}/runningTexts/${item.id}/active`]: prevActive,
          });
        },
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengubah status Teks Berjalan."));
    } finally {
      setBusy(false);
    }
  }

  async function onMove(index: number, dir: -1 | 1) {
    if (!activeMosqueId || busy) return;
    const movedItem = items[index];
    const updates = buildOrderUpdates(`mosques/${activeMosqueId}/runningTexts`, items, index, dir);
    if (!updates) return;
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, updates);
      if (movedItem) setRecentlyMovedId(movedItem.id);
      showToast.success("Urutan Teks Berjalan diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengurutkan Teks Berjalan."));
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
        [`mosques/${activeMosqueId}/runningTexts/${deleteTarget.id}`]: null,
      });
      if (editingId === deleteTarget.id) {
        setEditingId(null);
      }
      setDeleteTarget(null);
      showToast.success("Teks Berjalan dihapus.", {
        label: "Urungkan",
        onClick: async () => {
          await commitMosqueUpdate(activeMosqueId, {
            [`mosques/${activeMosqueId}/runningTexts/${backup.id}`]: {
              text: backup.text,
              order: backup.order,
              active: backup.active,
            },
          });
        },
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menghapus Teks Berjalan."));
    } finally {
      setBusy(false);
    }
  }

  const combinedPreview = items
    .filter((i) => i.active)
    .map((i) => i.text)
    .join("   •   ");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teks Berjalan"
        subtitle={`Pengumuman di bagian bawah layar TV. Aktif saat ini: ${activeCount} / ${MAX_ACTIVE_TEXTS} baris.`}
        badge={`${activeCount}/${MAX_ACTIVE_TEXTS} Aktif`}
      />

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr] xl:items-start">
        <div className="space-y-6">
          <form onSubmit={(e) => void onCreateSubmit(e)} noValidate>
            <SectionCard
              title="Tambah Pengumuman Baru"
              description="Pengumuman aktif digabungkan otomatis menjadi teks berjalan halus di bagian bawah TV."
              icon={ScrollText}
            >
              <FormField
                id="rt-text"
                label="Tambah Teks Berjalan Baru"
                labelRight={
                  <span className="font-mono text-xs text-on-surface-variant">{newText.trim().length} karakter</span>
                }
                error={newError ?? undefined}
              >
                <input
                  id="rt-text"
                  type="text"
                  value={newText}
                  onChange={(e) => {
                    setNewText(e.target.value);
                    if (newError) setNewError(null);
                  }}
                  placeholder="Contoh: Hadirilah Kajian Subuh Ahad bersama Ustadz..."
                  className={inputClassName}
                />
              </FormField>

              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>
                  {busy ? "Menyimpan..." : "Tambahkan Pengumuman"}
                </Button>
              </div>
            </SectionCard>
          </form>

          {items.length === 0 ? (
            <EmptyState
              title="Belum ada Teks Berjalan"
              description="Tambahkan pengumuman masjid pada kolom di atas untuk ditampilkan di bagian bawah layar TV."
            />
          ) : (
            <SectionCard
              title="Daftar Pengumuman"
              description="Atur urutan dan visibilitas pengumuman pada pita ticker bawah."
              icon={ListOrdered}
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
                            <FormField
                              id={`edit-rt-${item.id}`}
                              label={`Ubah Pengumuman #${idx + 1}`}
                              error={editError ?? undefined}
                            >
                              <input
                                id={`edit-rt-${item.id}`}
                                type="text"
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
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
                              </div>
                              <p className="text-sm text-on-surface">{item.text}</p>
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
                                aria-label={`Naikkan urutan teks berjalan ${idx + 1}`}
                                onClick={() => void onMove(idx, -1)}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface text-on-surface hover:bg-surface-container-high disabled:opacity-40"
                              >
                                <ArrowUp className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busy || idx === items.length - 1}
                                aria-label={`Turunkan urutan teks berjalan ${idx + 1}`}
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
                                label={`Menu lainnya untuk teks berjalan ${idx + 1}`}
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
                                    label: "Hapus Pengumuman",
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

        {/* Right Sticky Live Ticker Preview */}
        <section
          aria-label="Pratinjau Teks Berjalan"
          className="noor-card space-y-3 p-5 xl:sticky xl:top-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-on-surface-variant">Kontrol Gerak Teks Berjalan TV</span>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTickerPaused((p) => !p)}
              className="text-xs"
            >
              {tickerPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Putar Pratinjau</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Jeda Pratinjau</span>
                </>
              )}
            </Button>
          </div>

          <TvPreviewFrame
            label="Pratinjau Teks Berjalan di Layar TV (16:9)"
            mosqueName={mosqueData.config.name}
            mosqueAddress={mosqueData.config.address}
            logoUrl={mosqueData.config.logoUrl}
            tickerNode={
              <div className={`ticker-marquee ${tickerPaused ? "ticker-marquee-paused" : ""}`}>
                <span className="pr-10 text-[10px] font-medium whitespace-nowrap text-[#FAF6EE]">
                  {combinedPreview || newText.trim() || "Selamat datang di masjid kami. Harap senyapkan ponsel saat sholat."}
                </span>
                <span aria-hidden="true" className="pr-10 text-[10px] font-medium whitespace-nowrap text-[#FAF6EE]">
                  {combinedPreview || newText.trim() || "Selamat datang di masjid kami. Harap senyapkan ponsel saat sholat."}
                </span>
              </div>
            }
          >
            <div className="space-y-1 text-center">
              <p className="text-[10px] font-bold tracking-wider text-[#145A41] uppercase">Posisi Teks Berjalan</p>
              <p className="text-xs font-medium text-[#3B4F43]">
                Pengumuman bergulir mulus di pita hijau berlabel INFO MASJID paling bawah layar TV.
              </p>
            </div>
          </TvPreviewFrame>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Teks Berjalan?"
        description="Baris pengumuman yang dihapus tidak akan tampil lagi di bagian bawah layar TV."
        confirmLabel="Ya, Hapus"
        danger
        busy={busy}
        onConfirm={() => void onConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
