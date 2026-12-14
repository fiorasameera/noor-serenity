"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  History,
  Package,
  Trash2,
  X,
} from "lucide-react";
import {
  BORROWABLE_ASSETS,
  REGISTRATION_PROGRAMS,
} from "@/data";
import { useDrawer } from "@/components/layout/DrawerContext";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { ModalShell } from "./ModalShell";

interface SubmissionRecord {
  id: string;
  kind: "peminjaman" | "pendaftaran";
  createdAt: string;
  name: string;
  summary: string;
  whatsappUrl: string;
}

const SUBMISSIONS_STORAGE_KEY = "mjrc-submissions";

function readInitialHistory(): SubmissionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SUBMISSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SubmissionRecord =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as SubmissionRecord).id === "string" &&
        ((item as SubmissionRecord).kind === "peminjaman" ||
          (item as SubmissionRecord).kind === "pendaftaran") &&
        typeof (item as SubmissionRecord).name === "string" &&
        typeof (item as SubmissionRecord).summary === "string" &&
        typeof (item as SubmissionRecord).createdAt === "string" &&
        typeof (item as SubmissionRecord).whatsappUrl === "string" &&
        (item as SubmissionRecord).whatsappUrl.startsWith("https://wa.me/")
    );
  } catch {
    return [];
  }
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ActionFormsDrawer() {
  const { activeOverlay, closeAll, showToast } = useDrawer();

  if (activeOverlay?.type !== "actionForm") return null;

  const instanceKey = `${activeOverlay.tab}-${activeOverlay.preset?.assetId ?? ""}-${
    activeOverlay.preset?.programId ?? ""
  }`;

  return (
    <ActionFormsDrawerInner
      key={instanceKey}
      initialTab={activeOverlay.tab}
      preset={activeOverlay.preset}
      onClose={closeAll}
      showToast={showToast}
    />
  );
}

function ActionFormsDrawerInner({
  initialTab,
  preset,
  onClose,
  showToast,
}: {
  initialTab: "peminjaman" | "pendaftaran";
  preset?: { programId?: string; assetId?: string };
  onClose: () => void;
  showToast: (msg: string) => void;
}) {
  const todayIso = getTodayIso();
  const { contact, profile } = usePublicSite();
  const [tab, setTab] = useState<"peminjaman" | "pendaftaran">(initialTab);
  const [history, setHistory] = useState<SubmissionRecord[]>(readInitialHistory);
  const [submittedRecord, setSubmittedRecord] = useState<SubmissionRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Peminjaman state
  const [borrowName, setBorrowName] = useState("");
  const [borrowBlock, setBorrowBlock] = useState("");
  const [borrowWa, setBorrowWa] = useState("");
  const [borrowAssetId, setBorrowAssetId] = useState(
    preset?.assetId ?? BORROWABLE_ASSETS[0].id
  );
  const [borrowQty, setBorrowQty] = useState("1");
  const [borrowStart, setBorrowStart] = useState(todayIso);
  const [borrowEnd, setBorrowEnd] = useState(todayIso);
  const [borrowPurpose, setBorrowPurpose] = useState("");

  // Pendaftaran state
  const [regName, setRegName] = useState("");
  const [regAge, setRegAge] = useState("");
  const [regBlock, setRegBlock] = useState("");
  const [regWa, setRegWa] = useState("");
  const [regProgramId, setRegProgramId] = useState(
    preset?.programId ?? REGISTRATION_PROGRAMS[0].id
  );
  const [regNotes, setRegNotes] = useState("");

  const persistRecord = (record: SubmissionRecord) => {
    const updated = [record, ...history].slice(0, 10);
    setHistory(updated);
    let savedLocally = true;
    try {
      window.localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      savedLocally = false;
    }
    setSubmittedRecord(record);
    showToast(
      savedLocally
        ? "Pengajuan tersimpan! Silakan lanjut konfirmasi via WhatsApp."
        : "Pengajuan dibuat (penyimpanan riwayat lokal tidak tersedia)."
    );
  };

  const handleBorrowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = borrowName.trim();
    const cleanBlock = borrowBlock.trim();
    const cleanWa = borrowWa.trim();
    const cleanPurpose = borrowPurpose.trim();
    const qtyNum = Number(borrowQty);

    if (cleanName.length < 3 || cleanBlock.length < 2 || cleanPurpose.length < 4) {
      setFormError("Mohon isi nama, alamat blok, dan keperluan dengan lengkap.");
      return;
    }
    if (!/^[0-9+\-\s]{9,16}$/.test(cleanWa)) {
      setFormError("Format nomor WhatsApp tidak valid (9–16 digit).");
      return;
    }
    if (!Number.isInteger(qtyNum) || qtyNum < 1 || qtyNum > 150) {
      setFormError("Jumlah unit harus bilangan bulat antara 1 hingga 150.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(borrowStart) || !/^\d{4}-\d{2}-\d{2}$/.test(borrowEnd)) {
      setFormError("Mohon pilih tanggal pinjam dan tanggal kembali yang valid.");
      return;
    }
    if (borrowStart < todayIso) {
      setFormError("Tanggal pinjam tidak boleh lebih awal dari hari ini.");
      return;
    }
    if (borrowEnd < borrowStart) {
      setFormError("Tanggal kembali tidak boleh lebih awal dari tanggal pinjam.");
      return;
    }

    const asset =
      BORROWABLE_ASSETS.find((a) => a.id === borrowAssetId) ?? BORROWABLE_ASSETS[0];
    const diffDays =
      Math.round(
        (new Date(borrowEnd).getTime() - new Date(borrowStart).getTime()) /
          (1000 * 60 * 60 * 24)
      ) + 1;

    if (!Number.isFinite(diffDays) || diffDays < 1 || diffDays > asset.maxDays) {
      setFormError(
        `Durasi pinjam ${asset.name} maksimal ${asset.maxDays} hari (Anda memilih ${
          Number.isFinite(diffDays) ? diffDays : 0
        } hari).`
      );
      return;
    }

    const rawText = `Assalamu'alaikum Sekretariat DKM ${profile.name}.\n\n*PENGAJUAN PEMINJAMAN ASET*\nNama: ${cleanName}\nAlamat/Blok: ${cleanBlock}\nNo. WA: ${cleanWa}\nAset: ${asset.name} (${qtyNum} unit)\nTanggal: ${borrowStart} s/d ${borrowEnd}\nKeperluan: ${cleanPurpose.slice(0, 300)}`;
    const waUrl = `https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(
      rawText.slice(0, 1200)
    )}`;

    persistRecord({
      id: `pinjam-${Date.now()}`,
      kind: "peminjaman",
      createdAt: new Date().toLocaleDateString("id-ID"),
      name: cleanName,
      summary: `${asset.name} (${qtyNum} unit) • ${borrowStart}`,
      whatsappUrl: waUrl,
    });
  };

  const handleRegSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = regName.trim();
    const cleanAge = regAge.trim();
    const cleanBlock = regBlock.trim();
    const cleanWa = regWa.trim();
    const cleanNotes = regNotes.trim();

    if (cleanName.length < 3 || cleanAge.length < 2 || cleanBlock.length < 2) {
      setFormError("Mohon lengkapi nama peserta, usia/wali, dan blok domisili.");
      return;
    }
    if (!/^[0-9+\-\s]{9,16}$/.test(cleanWa)) {
      setFormError("Format nomor WhatsApp tidak valid (9–16 digit).");
      return;
    }

    const prog =
      REGISTRATION_PROGRAMS.find((p) => p.id === regProgramId) ??
      REGISTRATION_PROGRAMS[0];
    const rawText = `Assalamu'alaikum Sekretariat DKM ${profile.name}.\n\n*PENDAFTARAN KEGIATAN*\nProgram: ${prog.title}\nNama Peserta: ${cleanName}\nUsia/Wali: ${cleanAge}\nAlamat/Blok: ${cleanBlock}\nNo. WA: ${cleanWa}\nCatatan: ${(cleanNotes || "-").slice(0, 300)}`;
    const waUrl = `https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(
      rawText.slice(0, 1200)
    )}`;

    persistRecord({
      id: `daftar-${Date.now()}`,
      kind: "pendaftaran",
      createdAt: new Date().toLocaleDateString("id-ID"),
      name: cleanName,
      summary: prog.title,
      whatsappUrl: waUrl,
    });
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      window.localStorage.removeItem(SUBMISSIONS_STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast("Riwayat pengajuan lokal dibersihkan.");
  };

  const inputClass =
    "w-full rounded-xl border border-forest/25 bg-limestone px-4 py-2.5 text-base text-forest outline-none transition-colors focus-visible:border-emerald-accent focus-visible:ring-2 focus-visible:ring-emerald-accent/35 md:text-sm";

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      labelledBy="action-drawer-title"
      variant="drawer"
      panelClassName="max-w-xl bg-paper text-forest"
    >
      <div className="sticky top-0 z-10 border-b border-forest/15 bg-paper px-6 py-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="typo-bab text-gold-ink">
              Layanan Sekretariat DKM
            </p>
            <h2
              id="action-drawer-title"
              className="typo-panel mt-1 text-forest"
            >
              {tab === "peminjaman"
                ? "Formulir Peminjaman Aset"
                : "Formulir Pendaftaran Kegiatan"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-forest/20 text-forest hover:border-gold-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Jenis formulir layanan"
          className="mt-4 inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-forest/15 bg-limestone p-1 sm:rounded-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "peminjaman"}
            onClick={() => {
              setTab("peminjaman");
              setSubmittedRecord(null);
              setFormError(null);
            }}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "peminjaman"
                ? "bg-forest text-limestone"
                : "text-muted-sage hover:text-forest"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>Peminjaman Aset</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pendaftaran"}
            onClick={() => {
              setTab("pendaftaran");
              setSubmittedRecord(null);
              setFormError(null);
            }}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "pendaftaran"
                ? "bg-forest text-limestone"
                : "text-muted-sage hover:text-forest"
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Pendaftaran Kegiatan</span>
          </button>
        </div>
      </div>

      <div className="space-y-6 p-6">
        {formError && (
          <div
            role="alert"
            className="rounded-2xl border border-danger-border bg-danger-bg px-4 py-3 text-xs font-semibold text-danger-ink"
          >
            {formError}
          </div>
        )}

        {submittedRecord ? (
          <div className="rounded-3xl border border-gold bg-emerald-deep p-6 text-limestone">
            <div className="flex items-center gap-2 text-gold-light">
              <CheckCircle2 className="h-6 w-6" />
              <h3 className="typo-panel text-limestone">
                Data Tercatat di Perangkat Anda
              </h3>
            </div>
            <p className="typo-isi mt-2 text-limestone/85">
              Ringkasan untuk <strong>{submittedRecord.name}</strong> ({submittedRecord.summary}
              ) telah disimpan di riwayat lokal perangkat Anda. Klik tombol di bawah untuk
              mengirim konfirmasi ke WhatsApp Sekretariat DKM:
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={submittedRecord.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gold px-5 py-3 text-xs font-bold text-emerald-deep hover:bg-gold-light"
              >
                <span>Lanjut Konfirmasi via WhatsApp</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => setSubmittedRecord(null)}
                className="min-h-11 rounded-full border border-gold/40 px-4 py-3 text-xs font-semibold text-limestone hover:border-gold"
              >
                Buat Pengajuan Baru
              </button>
            </div>
          </div>
        ) : tab === "peminjaman" ? (
          <form onSubmit={handleBorrowSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="borrow-name" className="mb-1.5 block text-xs font-semibold text-forest">
                Nama Pemohon / Penanggung Jawab *
              </label>
              <input
                id="borrow-name"
                required
                maxLength={80}
                value={borrowName}
                onChange={(e) => setBorrowName(e.target.value)}
                placeholder="Contoh: Bpk. Ahmad Suryana"
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="borrow-block" className="mb-1.5 block text-xs font-semibold text-forest">
                  Blok / Alamat Royal Campaka *
                </label>
                <input
                  id="borrow-block"
                  required
                  maxLength={80}
                  value={borrowBlock}
                  onChange={(e) => setBorrowBlock(e.target.value)}
                  placeholder="Contoh: Blok B3 No. 12"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="borrow-wa" className="mb-1.5 block text-xs font-semibold text-forest">
                  Nomor WhatsApp Aktif *
                </label>
                <input
                  id="borrow-wa"
                  required
                  type="tel"
                  maxLength={18}
                  value={borrowWa}
                  onChange={(e) => setBorrowWa(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className={`${inputClass} tabular-nums-strict`}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="borrow-asset" className="mb-1.5 block text-xs font-semibold text-forest">
                  Pilih Aset Masjid *
                </label>
                <select
                  id="borrow-asset"
                  value={borrowAssetId}
                  onChange={(e) => setBorrowAssetId(e.target.value)}
                  className={inputClass}
                >
                  {BORROWABLE_ASSETS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.availableUnits})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="borrow-qty" className="mb-1.5 block text-xs font-semibold text-forest">
                  Jumlah Unit *
                </label>
                <input
                  id="borrow-qty"
                  required
                  type="number"
                  min={1}
                  max={150}
                  value={borrowQty}
                  onChange={(e) => setBorrowQty(e.target.value)}
                  className={`${inputClass} tabular-nums-strict`}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="borrow-start" className="mb-1.5 block text-xs font-semibold text-forest">
                  Tanggal Pinjam *
                </label>
                <input
                  id="borrow-start"
                  required
                  type="date"
                  min={todayIso}
                  value={borrowStart}
                  onChange={(e) => setBorrowStart(e.target.value)}
                  className={`${inputClass} tabular-nums-strict`}
                />
              </div>
              <div>
                <label htmlFor="borrow-end" className="mb-1.5 block text-xs font-semibold text-forest">
                  Tanggal Kembali *
                </label>
                <input
                  id="borrow-end"
                  required
                  type="date"
                  min={borrowStart}
                  value={borrowEnd}
                  onChange={(e) => setBorrowEnd(e.target.value)}
                  className={`${inputClass} tabular-nums-strict`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="borrow-purpose" className="mb-1.5 block text-xs font-semibold text-forest">
                Keperluan Kegiatan *
              </label>
              <textarea
                id="borrow-purpose"
                required
                rows={3}
                maxLength={350}
                value={borrowPurpose}
                onChange={(e) => setBorrowPurpose(e.target.value)}
                placeholder="Contoh: Pengajian rutin RT 04 / tasyakuran keluarga"
                className={`${inputClass} textarea-autosize`}
              />
            </div>

            <button
              type="submit"
              className="min-h-11 w-full rounded-full bg-forest px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-limestone transition-colors hover:bg-obsidian"
            >
              Simpan &amp; Lanjut Konfirmasi WhatsApp
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="reg-program" className="mb-1.5 block text-xs font-semibold text-forest">
                Pilih Program / Kegiatan *
              </label>
              <select
                id="reg-program"
                value={regProgramId}
                onChange={(e) => setRegProgramId(e.target.value)}
                className={inputClass}
              >
                {REGISTRATION_PROGRAMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold text-forest">
                Nama Lengkap Peserta / Santri *
              </label>
              <input
                id="reg-name"
                required
                maxLength={80}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Contoh: Muhammad Rayyan / Ibu Sari"
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-age" className="mb-1.5 block text-xs font-semibold text-forest">
                  Usia / Nama Wali (untuk TPA) *
                </label>
                <input
                  id="reg-age"
                  required
                  maxLength={60}
                  value={regAge}
                  onChange={(e) => setRegAge(e.target.value)}
                  placeholder="Contoh: 8 tahun (Wali: Ibu Rina)"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="reg-wa" className="mb-1.5 block text-xs font-semibold text-forest">
                  Nomor WhatsApp Aktif *
                </label>
                <input
                  id="reg-wa"
                  required
                  type="tel"
                  maxLength={18}
                  value={regWa}
                  onChange={(e) => setRegWa(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className={`${inputClass} tabular-nums-strict`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-block" className="mb-1.5 block text-xs font-semibold text-forest">
                Blok / Alamat Domisili *
              </label>
              <input
                id="reg-block"
                required
                maxLength={80}
                value={regBlock}
                onChange={(e) => setRegBlock(e.target.value)}
                placeholder="Contoh: Royal Campaka Blok D2 No. 07"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="reg-notes" className="mb-1.5 block text-xs font-semibold text-forest">
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                id="reg-notes"
                rows={2}
                maxLength={350}
                value={regNotes}
                onChange={(e) => setRegNotes(e.target.value)}
                placeholder="Misal: sudah membaca Iqra jilid 3 / minat divisi media Rema"
                className={`${inputClass} textarea-autosize`}
              />
            </div>

            <button
              type="submit"
              className="min-h-11 w-full rounded-full bg-gold px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-emerald-deep transition-colors hover:bg-gold-light"
            >
              Simpan Pendaftaran &amp; Konfirmasi WhatsApp
            </button>
          </form>
        )}

        <p className="text-xs leading-relaxed text-muted-sage">
          Privasi: Data yang Anda kirim disimpan hanya di browser perangkat Anda (
          <code>localStorage</code>) untuk kemudahan konfirmasi ke WhatsApp resmi sekretariat
          dan dapat dihapus kapan saja.
        </p>

        <div className="border-t border-forest/15 pt-5">
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-sage">
              <History className="h-3.5 w-3.5 text-gold-ink" />
              <span>
                Riwayat Pengajuan (<span className="tabular-nums-strict">{history.length}</span>)
              </span>
            </p>
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-danger-ink hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="mt-2 text-xs text-muted-sage">
              Belum ada riwayat pengajuan di perangkat ini.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-forest/15 bg-limestone px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-forest">
                      {h.name}{" "}
                      <span className="tabular-nums-strict font-normal text-muted-sage">
                        • {h.createdAt}
                      </span>
                    </p>
                    <p className="break-words text-xs text-muted-sage">{h.summary}</p>
                  </div>
                  <a
                    href={h.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-gold-ink hover:underline"
                  >
                    WA →
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
