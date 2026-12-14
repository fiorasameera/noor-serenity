import { push, ref } from "firebase/database";
import { ArrowDown, ArrowUp, Check, Film, ImageIcon, Images, Pencil, Trash2, Upload, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ChangeEvent, type DragEvent } from "react";
import { Badge, NumberStepper, PageHeader, SectionCard } from "../../components/FormControls";
import { AnimatedDisclosure } from "../../components/motion/AnimatedDisclosure";
import { ConfirmDialog, EmptyState, LoadingState } from "../../components/StateViews";
import { sha256Hex } from "../../lib/crypto";
import { formatBytes, getWibTodayIso } from "../../lib/emailKey";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { compressImageToWebP, validateMp4Video } from "../../lib/mediaProcessor";
import { SPRING_SNAPPY } from "../../lib/motionTokens";
import { buildOrderUpdates, sortOrderedMap } from "../../lib/orderedList";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { deleteFromMosqueStorage, uploadToMosqueStorage } from "../../lib/supabase";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { MediaItem } from "../../types/mosque";

const MAX_MEDIA_ITEMS = 25;

interface UploadJob {
  id: string;
  name: string;
  progressText: string;
}

export function MediaGalleryPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const [posterDurationSec, setPosterDurationSec] = useState(20);
  const [uploadJobs, setUploadJobs] = useState<UploadJob[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [durationDrafts, setDurationDrafts] = useState<Record<string, number>>({});
  const [expiryDrafts, setExpiryDrafts] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);
  const [recentlyMovedId, setRecentlyMovedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (!recentlyMovedId) return;
    const timer = window.setTimeout(() => setRecentlyMovedId(null), 1200);
    return () => window.clearTimeout(timer);
  }, [recentlyMovedId]);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="cards" label="Memuat galeri media masjid..." />;
  }

  const items = sortOrderedMap(mosqueData.mediaItems);
  const totalBytes = items.reduce((acc, item) => acc + (item.sizeBytes || 0), 0);
  const todayIso = getWibTodayIso();
  const uploading = uploadJobs.length > 0;

  async function processAndUploadFiles(fileList: FileList | File[]) {
    if (!activeMosqueId) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const availableSlots = MAX_MEDIA_ITEMS - items.length;
    if (availableSlots <= 0) {
      showToast.error(
        `Kuota media masjid penuh (${MAX_MEDIA_ITEMS} berkas). Hapus media lama sebelum mengunggah yang baru.`,
      );
      return;
    }

    const batch = files.slice(0, availableSlots);
    if (files.length > availableSlots) {
      showToast.info(`Hanya ${availableSlots} berkas pertama yang diproses karena batas kuota ${MAX_MEDIA_ITEMS} media.`);
    }

    let successCount = 0;
    let currentOrderBase = items.length;
    const currentHashes = new Map<string, { storagePath: string; url: string }>();
    items.forEach((m) => currentHashes.set(m.sha256, { storagePath: m.storagePath, url: m.url }));

    for (let idx = 0; idx < batch.length; idx += 1) {
      const file = batch[idx];
      const jobId = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `job-${idx}-${file.size}`;
      setUploadJobs((prev) => [...prev, { id: jobId, name: file.name, progressText: "Menyiapkan berkas..." }]);

      const setJobStep = (progressText: string) => {
        setUploadJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, progressText } : j)));
      };

      try {
        const isVideo = file.type === "video/mp4" || file.name.toLowerCase().endsWith(".mp4");
        let uploadBlob: Blob;
        let ext: "webp" | "mp4";
        let mimeType: "image/webp" | "video/mp4";
        let durationSec = Math.min(60, Math.max(10, posterDurationSec));

        if (isVideo) {
          setJobStep("Memeriksa video MP4...");
          const meta = await validateMp4Video(file);
          uploadBlob = file;
          ext = "mp4";
          mimeType = "video/mp4";
          durationSec = meta.durationSec;
        } else {
          setJobStep("Mengoptimalkan ukuran gambar...");
          uploadBlob = await compressImageToWebP(file, 1920);
          ext = "webp";
          mimeType = "image/webp";
        }

        const hash = await sha256Hex(uploadBlob);
        const existing = currentHashes.get(hash);

        let path: string;
        let publicUrl: string;
        if (existing) {
          path = existing.storagePath;
          publicUrl = existing.url;
        } else {
          setJobStep(`Mengunggah (${formatBytes(uploadBlob.size)})...`);
          const uploaded = await uploadToMosqueStorage({
            mosqueId: activeMosqueId,
            sha256: hash,
            file: uploadBlob,
            ext,
            mimeType,
            isLogo: false,
          });
          path = uploaded.path;
          publicUrl = uploaded.publicUrl;
          currentHashes.set(hash, { storagePath: path, url: publicUrl });
        }

        const newId = push(ref(db, `mosques/${activeMosqueId}/mediaItems`)).key;
        if (!newId) throw new Error("Gagal membuat ID item media.");

        currentOrderBase += 1;
        setJobStep("Menyimpan ke daftar tayang TV...");
        await commitMosqueUpdate(activeMosqueId, {
          [`mosques/${activeMosqueId}/mediaItems/${newId}`]: {
            type: isVideo ? "VIDEO" : "IMAGE",
            url: publicUrl,
            storagePath: path,
            sha256: hash,
            sizeBytes: uploadBlob.size,
            durationSec,
            order: currentOrderBase,
            title: file.name,
          },
        });
        successCount += 1;
      } catch (err) {
        showToast.error(`${file.name}: ${toFriendlyError(err, "Gagal mengunggah berkas.")}`);
      } finally {
        setUploadJobs((prev) => prev.filter((j) => j.id !== jobId));
      }
    }

    if (successCount > 0) {
      showToast.success(`${successCount} media berhasil ditambahkan ke galeri TV.`);
    }
  }

  function onPickMedia(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (files && files.length > 0) {
      void processAndUploadFiles(files);
    }
    e.target.value = "";
  }

  function onDropFiles(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    if (uploading) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processAndUploadFiles(e.dataTransfer.files);
    }
  }

  async function onSaveTitle(item: MediaItem) {
    if (!activeMosqueId || busy) return;
    const clean = titleDraft.trim();
    if (!clean) {
      showToast.error("Judul media tidak boleh kosong.");
      return;
    }
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/mediaItems/${item.id}/title`]: clean,
      });
      setEditingTitleId(null);
      showToast.success(`Judul media diperbarui menjadi "${clean}".`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui judul media."));
    } finally {
      setBusy(false);
    }
  }

  async function onSaveDuration(item: MediaItem) {
    if (!activeMosqueId || busy) return;
    const raw = durationDrafts[item.id] ?? item.durationSec;
    const clamped = Math.min(60, Math.max(10, Math.round(Number.isFinite(raw) ? raw : item.durationSec)));
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/mediaItems/${item.id}/durationSec`]: clamped,
      });
      setDurationDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      showToast.success(`Durasi tampil "${item.title ?? "Poster"}" diperbarui menjadi ${clamped} detik.`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui durasi media."));
    } finally {
      setBusy(false);
    }
  }

  async function onSaveExpiry(item: MediaItem, nextDate: string) {
    if (!activeMosqueId || busy) return;
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/mediaItems/${item.id}/expiresAt`]: nextDate || null,
      });
      setExpiryDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      showToast.success(nextDate ? `Jadwal berakhir diatur ke ${nextDate}.` : "Batas waktu tayang dihapus.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui jadwal tayang."));
    } finally {
      setBusy(false);
    }
  }

  async function onMove(index: number, dir: -1 | 1) {
    if (!activeMosqueId || busy) return;
    const movedItem = items[index];
    const updates = buildOrderUpdates(`mosques/${activeMosqueId}/mediaItems`, items, index, dir);
    if (!updates) return;
    setBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, updates);
      if (movedItem) setRecentlyMovedId(movedItem.id);
      showToast.success("Urutan media diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengubah urutan media."));
    } finally {
      setBusy(false);
    }
  }

  async function onConfirmDelete() {
    if (!activeMosqueId || !deleteTarget) return;
    setDeleteBusy(true);
    try {
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/mediaItems/${deleteTarget.id}`]: null,
      });

      const stillReferenced = items.some(
        (m) => m.id !== deleteTarget.id && m.sha256 === deleteTarget.sha256,
      );
      if (!stillReferenced && deleteTarget.storagePath) {
        await deleteFromMosqueStorage(activeMosqueId, deleteTarget.storagePath);
      }

      setDeleteTarget(null);
      showToast.success("Media berhasil dihapus dari galeri TV.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menghapus media."));
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Galeri Media Poster & Video"
        subtitle="Unggah poster kajian (JPG/PNG) dan video kegiatan (MP4 maks. 15 MB) untuk ditayangkan bergantian di layar utama TV."
        badge={`${items.length}/${MAX_MEDIA_ITEMS} Media`}
      />

      {/* Quota & Drag-Drop Upload Box */}
      <SectionCard
        title="Pemakaian Kuota & Unggah Media"
        description="Media dikompresi otomatis dan disinkronkan secara aman ke penyimpanan masjid."
        icon={Images}
        action={
          <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
            <span className="rounded-[6px] border border-outline/20 bg-surface-container px-2.5 py-1">
              Tersimpan: <strong className="tabular-nums font-mono text-on-surface">{items.length} / {MAX_MEDIA_ITEMS}</strong>
            </span>
            <span className="rounded-[6px] border border-outline/20 bg-surface-container px-2.5 py-1">
              Total ukuran: <strong className="tabular-nums font-mono text-on-surface">{formatBytes(totalBytes)}</strong>
            </span>
          </div>
        }
      >
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${Math.min(100, (items.length / MAX_MEDIA_ITEMS) * 100)}%` }}
          />
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDropFiles}
          className={`flex flex-col justify-between gap-4 rounded-xl border-2 border-dashed p-5 transition-colors lg:flex-row lg:items-center ${
            dragOver
              ? "border-primary bg-secondary-container"
              : "border-primary/35 bg-surface-container/50"
          }`}
        >
          <div className="space-y-1">
            <p className="text-sm font-bold text-on-surface">
              Tarik &amp; lepas file ke sini, atau pilih beberapa gambar/video
            </p>
            <p className="text-xs text-on-surface-variant">
              Gambar otomatis diperkecil agar ringan di TV. Video MP4 (720p) maksimal 15 MB.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="poster-duration-default" className="text-xs font-semibold text-on-surface-variant">
                Durasi Poster:
              </label>
              <div className="w-52">
                <NumberStepper
                  id="poster-duration-default"
                  value={posterDurationSec}
                  min={10}
                  max={60}
                  step={5}
                  unit="dtk"
                  ariaLabelTarget="durasi poster baru"
                  onStep={(next) => setPosterDurationSec(next)}
                  inputProps={{
                    value: posterDurationSec,
                    onChange: (e) => setPosterDurationSec(Number(e.target.value) || 20),
                  }}
                />
              </div>
            </div>

            <div className="relative shrink-0">
              <input
                id="media-file-input"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4"
                disabled={uploading}
                onChange={onPickMedia}
                className="peer sr-only"
              />
              <label
                htmlFor="media-file-input"
                className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-xs transition-colors hover:bg-primary-hover peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{uploading ? "Mengunggah..." : "Pilih Poster / Video"}</span>
              </label>
            </div>
          </div>
        </div>

        {uploadJobs.length > 0 ? (
          <ul className="space-y-2" aria-live="polite">
            {uploadJobs.map((job) => (
              <li
                key={job.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-secondary-container px-4 py-2.5 text-xs font-semibold text-on-secondary-container"
              >
                <span className="truncate">{job.name}</span>
                <span className="shrink-0">{job.progressText}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </SectionCard>

      {items.length === 0 ? (
        <EmptyState
          title="Belum ada poster atau video di galeri"
          description="Unggah poster kajian atau video dokumentasi kegiatan melalui tombol di atas agar tampil di layar TV."
        />
      ) : (
        <motion.ul layout className="grid gap-4 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {items.map((item, idx) => {
              const isEditingTitle = editingTitleId === item.id;
              const durationValue = durationDrafts[item.id] ?? item.durationSec;
              const durationDirty = durationDrafts[item.id] !== undefined && durationDrafts[item.id] !== item.durationSec;
              const expiryValue = expiryDrafts[item.id] ?? item.expiresAt ?? "";
              const expiryDirty = expiryDrafts[item.id] !== undefined && expiryDrafts[item.id] !== (item.expiresAt ?? "");
              const isExpired = Boolean(item.expiresAt && item.expiresAt < todayIso);
              const isRecentlyMoved = recentlyMovedId === item.id;

              return (
                <motion.li
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  key={item.id}
                  className={`noor-card flex flex-col justify-between gap-3 p-4 transition-colors duration-300 ${
                    isRecentlyMoved
                      ? "border-tertiary bg-tertiary-container/30 ring-2 ring-tertiary/65"
                      : ""
                  }`}
                >
                  <div className="space-y-3">
                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-outline/20 bg-[#0B3B2B]">
                      {item.type === "IMAGE" ? (
                        <img
                          src={item.url}
                          alt={item.title || `Poster ${idx + 1}`}
                          width={640}
                          height={360}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <video
                          src={item.url}
                          controls
                          preload="metadata"
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>

                    {/* Explicit Title Edit */}
                    <div className="space-y-1.5">
                      {isEditingTitle ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Ubah judul media ${idx + 1}`}
                            value={titleDraft}
                            onChange={(e) => setTitleDraft(e.target.value)}
                            className="min-h-11 flex-1 rounded-[10px] border border-primary bg-surface px-3 text-sm font-bold text-on-surface"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            aria-label="Simpan judul media"
                            onClick={() => void onSaveTitle(item)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] bg-primary text-on-primary"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Batal ubah judul"
                            onClick={() => setEditingTitleId(null)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface-container text-on-surface"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            {item.type === "VIDEO" ? (
                              <Film className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            ) : (
                              <ImageIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            )}
                            <p className="truncate text-sm font-bold text-on-surface">
                              {item.title || `Media #${idx + 1}`}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="tabular-nums rounded-[6px] border border-outline/20 bg-surface-container px-2 py-0.5 font-mono text-xs font-bold text-on-surface">
                              #{idx + 1}
                            </span>
                            <button
                              type="button"
                              aria-label={`Ubah judul ${item.title ?? idx + 1}`}
                              onClick={() => {
                                setEditingTitleId(item.id);
                                setTitleDraft(item.title || `Media #${idx + 1}`);
                              }}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface-container text-on-surface hover:bg-surface-container-high"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                        <span className="tabular-nums font-mono">{formatBytes(item.sizeBytes)}</span>
                        {isExpired ? (
                          <Badge tone="danger">Jadwal tayang berakhir ({item.expiresAt})</Badge>
                        ) : item.expiresAt ? (
                          <Badge tone="success">Tayang s.d. {item.expiresAt}</Badge>
                        ) : null}
                      </div>

                      <AnimatedDisclosure
                        summary="Detail teknis berkas"
                        className="text-xs text-on-surface-variant"
                        summaryClassName="text-on-surface-variant"
                      >
                        <p className="break-all font-mono text-xs">
                          Sidik berkas (SHA-256): {item.sha256.slice(0, 16)}...
                        </p>
                      </AnimatedDisclosure>
                    </div>

                    {/* Optional Expiry Date */}
                    <div className="noor-card-muted flex flex-wrap items-center gap-2 p-2.5">
                      <label htmlFor={`exp-${item.id}`} className="text-xs font-semibold text-on-surface-variant">
                        Tayang sampai (opsional):
                      </label>
                      <input
                        id={`exp-${item.id}`}
                        type="date"
                        value={expiryValue}
                        onChange={(e) => setExpiryDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        className="min-h-11 rounded-[10px] border border-outline/35 bg-surface px-2.5 font-mono text-xs text-on-surface"
                      />
                      {expiryDirty ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onSaveExpiry(item, expiryValue)}
                          className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-3 text-xs font-bold text-on-primary"
                        >
                          Simpan
                        </button>
                      ) : item.expiresAt ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onSaveExpiry(item, "")}
                          className="inline-flex min-h-11 items-center rounded-[10px] border border-outline/35 bg-surface px-3 text-xs font-semibold text-on-surface"
                        >
                          Hapus Batas
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline/18 pt-3">
                    {item.type === "IMAGE" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor={`dur-${item.id}`} className="text-xs font-semibold text-on-surface-variant">
                          Durasi:
                        </label>
                        <div className="relative">
                          <input
                            id={`dur-${item.id}`}
                            type="number"
                            min={10}
                            max={60}
                            value={durationValue}
                            onChange={(e) =>
                              setDurationDrafts((prev) => ({ ...prev, [item.id]: Number(e.target.value) }))
                            }
                            className="tabular-nums min-h-11 w-24 rounded-[10px] border border-outline/40 bg-surface pr-9 pl-2.5 font-mono text-sm font-bold text-on-surface"
                          />
                          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs font-bold text-on-surface-variant">
                            dtk
                          </span>
                        </div>
                        {durationDirty ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onSaveDuration(item)}
                            className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-3 text-xs font-bold text-on-primary"
                          >
                            Simpan
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <span className="tabular-nums font-mono text-xs font-semibold text-on-surface-variant">
                        Durasi video: {item.durationSec} dtk
                      </span>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        aria-label={`Naikkan urutan media ${idx + 1}`}
                        onClick={() => void onMove(idx, -1)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface-container text-on-surface disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === items.length - 1}
                        aria-label={`Turunkan urutan media ${idx + 1}`}
                        onClick={() => void onMove(idx, 1)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface-container text-on-surface disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Hapus media ${item.title ?? idx + 1}`}
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-error/35 bg-error-container text-on-error-container disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ul>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Media dari Galeri?"
        description="File akan dihapus dari daftar tayang TV dan penyimpanan masjid."
        confirmLabel="Ya, Hapus Media"
        danger
        busy={deleteBusy}
        onConfirm={() => void onConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
