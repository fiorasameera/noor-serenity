import { Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Badge, Button, FormField, inputClassName, PageHeader } from "../../components/FormControls";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import { extractCustomRange, formatIsoShortId } from "../../features/finance/financeCalculator";
import {
  restoreTransactionAndSyncSummary,
  softDeleteTransactionAndSyncSummary,
  updateTransactionAndSyncSummary,
} from "../../features/finance/saveTransaction";
import { useFinanceLedger } from "../../hooks/useFinanceLedger";
import { formatRupiah, formatWibDateTime } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { LedgerTransaction } from "../../types/mosque";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const PAGE_SIZE = 25;

type SortMode = "NEWEST" | "OLDEST" | "AMOUNT_DESC";

interface EditFieldErrors {
  date?: string;
  category?: string;
  title?: string;
  amount?: string;
}

function formatYearMonthId(ym: string): string {
  const [y, m] = ym.split("-");
  const monthIdx = Number(m) - 1;
  if (!y || !Number.isInteger(monthIdx) || monthIdx < 0 || monthIdx > 11) return ym;
  return `${MONTH_NAMES_ID[monthIdx]} ${y}`;
}

export function FinanceHistoryPage() {
  const navigate = useNavigate();
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const { items, closings = [], latestClosing = null, loading, error, retry } = useFinanceLedger(activeMosqueId);
  const [query, setQuery] = useState("");
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("NEWEST");
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const [editTarget, setEditTarget] = useState<LedgerTransaction | null>(null);
  const [editType, setEditType] = useState<"IN" | "OUT">("IN");
  const [editDate, setEditDate] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editAmountDigits, setEditAmountDigits] = useState("");
  const [editErrors, setEditErrors] = useState<EditFieldErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<LedgerTransaction | null>(null);
  const [busy, setBusy] = useState(false);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    items.forEach((tx) => set.add(tx.date.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [items]);

  const runningBalanceById = useMemo(() => {
    const chronological = [...items]
      .filter((tx) => !tx.deletedAt)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    const map = new Map<string, number>();
    let running = 0;
    for (const tx of chronological) {
      running += tx.type === "IN" ? tx.amount : -tx.amount;
      map.set(tx.id, running);
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((tx) => {
      if (!includeDeleted && tx.deletedAt) return false;
      if (monthFilter !== "ALL" && !tx.date.startsWith(monthFilter)) return false;
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.updatedBy.toLowerCase().includes(q)
      );
    });

    if (sortMode === "OLDEST") {
      return [...list].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    }
    if (sortMode === "AMOUNT_DESC") {
      return [...list].sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date));
    }
    return list;
  }, [items, includeDeleted, monthFilter, typeFilter, query, sortMode]);

  const pagedRows = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);

  const filterTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    filtered.forEach((tx) => {
      if (tx.deletedAt) return;
      if (tx.type === "IN") income += tx.amount;
      else expense += tx.amount;
    });
    return { income, expense };
  }, [filtered]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="table" label="Memuat riwayat mutasi kas..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat mutasi kas" description={error} onRetry={retry} />;
  }

  const cycleMode = mosqueData.config.financeDisplay?.cycleMode ?? "FRIDAY_TO_THURSDAY";
  const customRange = extractCustomRange(mosqueData.config.financeDisplay);

  function openEditModal(tx: LedgerTransaction) {
    setEditTarget(tx);
    setEditType(tx.type);
    setEditDate(tx.date);
    setEditTitle(tx.title);
    setEditAmountDigits(String(tx.amount));
    setEditErrors({});
  }

  async function onConfirmEdit() {
    if (!activeMosqueId || !user?.email || !editTarget || !mosqueData) return;

    const nextErrors: EditFieldErrors = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate)) {
      nextErrors.date = "Tanggal transaksi wajib diisi dengan format yang benar.";
    } else if (latestClosing && (editTarget.date <= latestClosing.cutoffDate || editDate <= latestClosing.cutoffDate)) {
      nextErrors.date = `Periode hingga ${formatIsoShortId(latestClosing.cutoffDate)} sudah ditutup buku.`;
    }
    if (editTitle.trim().length < 3) {
      nextErrors.title = "Uraian minimal 3 karakter.";
    }
    const numericAmount = Number.parseInt(editAmountDigits.replace(/\D/g, ""), 10);
    if (!Number.isInteger(numericAmount) || numericAmount <= 0) {
      nextErrors.amount = "Nominal harus lebih besar dari Rp 0.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setEditErrors(nextErrors);
      return;
    }

    setEditErrors({});
    setBusy(true);
    try {
      const resolvedCategory =
        editTarget.category?.trim() || (editType === "IN" ? "Pemasukan" : "Pengeluaran");
      const showOnWeb = mosqueData.config.financeDisplay?.showOnWeb !== false;
      await updateTransactionAndSyncSummary(
        activeMosqueId,
        user.email,
        editTarget,
        {
          type: editType,
          date: editDate,
          category: resolvedCategory,
          title: editTitle.trim(),
          amount: numericAmount,
        },
        items,
        cycleMode,
        mosqueData.financeSummary?.ledgerRev ?? 1,
        closings,
        showOnWeb,
        customRange,
      );
      setEditTarget(null);
      showToast.success("Transaksi diperbarui dan saldo akhir dihitung ulang.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui transaksi."));
    } finally {
      setBusy(false);
    }
  }

  async function onConfirmSoftDelete() {
    if (!activeMosqueId || !user?.email || !deleteTarget || !mosqueData) return;
    if (latestClosing && deleteTarget.date <= latestClosing.cutoffDate) {
      showToast.error(
        `Transaksi pada atau sebelum tutup buku ${formatIsoShortId(latestClosing.cutoffDate)} terkunci dan tidak dapat dihapus.`,
      );
      setDeleteTarget(null);
      return;
    }
    const backupTarget = { ...deleteTarget };
    const userEmail = user.email;
    const currentRev = mosqueData.financeSummary?.ledgerRev ?? 1;
    const showOnWeb = mosqueData.config.financeDisplay?.showOnWeb !== false;
    setBusy(true);
    try {
      const nextSummary = await softDeleteTransactionAndSyncSummary(
        activeMosqueId,
        userEmail,
        backupTarget,
        items,
        cycleMode,
        currentRev,
        closings,
        showOnWeb,
        customRange,
      );
      setDeleteTarget(null);
      showToast.success(`Transaksi "${backupTarget.title}" dihapus dari saldo aktif.`, {
        label: "Urungkan",
        onClick: async () => {
          await restoreTransactionAndSyncSummary(
            activeMosqueId,
            userEmail,
            backupTarget,
            items,
            cycleMode,
            nextSummary.ledgerRev,
            closings,
            showOnWeb,
            customRange,
          );
          showToast.info(`Transaksi "${backupTarget.title}" dikembalikan.`);
        },
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menghapus transaksi."));
    } finally {
      setBusy(false);
    }
  }

  const formattedEditAmount = editAmountDigits
    ? new Intl.NumberFormat("id-ID").format(Number.parseInt(editAmountDigits, 10) || 0)
    : "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Riwayat Mutasi Kas"
        subtitle="Cari, saring per bulan atau jenis transaksi, koreksi, dan pantau saldo berjalan kas masjid."
        action={
          <Link
            to="/kas/input"
            className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-4 py-2 text-sm font-bold text-on-primary shadow-xs transition-colors hover:bg-primary-hover"
          >
            Catat Transaksi Baru
          </Link>
        }
      />

      {/* Filter & Sort Bar */}
      <div className="noor-card grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5">
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="kas-search" className="text-xs font-semibold text-on-surface-variant">
            Cari Uraian atau Pencatat
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              id="kas-search"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Contoh: kotak jumat, listrik..."
              className={`${inputClassName} pl-9`}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="kas-month" className="text-xs font-semibold text-on-surface-variant">
            Filter Bulan
          </label>
          <select
            id="kas-month"
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            className={inputClassName}
          >
            <option value="ALL">Semua Bulan</option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {formatYearMonthId(ym)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="kas-type" className="text-xs font-semibold text-on-surface-variant">
            Jenis Transaksi
          </label>
          <select
            id="kas-type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as "ALL" | "IN" | "OUT");
              setVisibleLimit(PAGE_SIZE);
            }}
            className={inputClassName}
          >
            <option value="ALL">Semua Jenis</option>
            <option value="IN">Pemasukan Saja</option>
            <option value="OUT">Pengeluaran Saja</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="kas-sort" className="text-xs font-semibold text-on-surface-variant">
            Urutan
          </label>
          <select
            id="kas-sort"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className={inputClassName}
          >
            <option value="NEWEST">Terbaru</option>
            <option value="OLDEST">Terlama</option>
            <option value="AMOUNT_DESC">Nominal Tertinggi</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline/15 pt-3 sm:col-span-2 lg:col-span-5">
          <label className="flex min-h-11 items-center gap-2 text-xs font-semibold text-on-surface-variant">
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => setIncludeDeleted(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Tampilkan transaksi yang sudah dihapus (riwayat audit)</span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold sm:justify-end">
            <Badge>
              Ditampilkan: <strong className="font-mono text-on-surface">{filtered.length}</strong> transaksi
            </Badge>
            <Badge tone="success" className="font-mono">
              +{formatRupiah(filterTotals.income)}
            </Badge>
            <Badge tone="neutral" className="font-mono">
              -{formatRupiah(filterTotals.expense)}
            </Badge>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? "Belum ada catatan kas masjid" : "Tidak ada mutasi kas yang cocok"}
          description={
            items.length === 0
              ? "Catat pemasukan infaq atau pengeluaran pertama untuk mulai menyusun buku kas masjid."
              : "Coba ubah kata kunci pencarian atau pilih rentang bulan lain."
          }
          actionLabel={items.length === 0 ? "Catat Transaksi Pertama" : undefined}
          onAction={items.length === 0 ? () => navigate("/kas/input") : undefined}
        />
      ) : (
        <>
          {/* Mobile Stacked Cards */}
          <ul className="space-y-3 md:hidden">
            {pagedRows.map((tx) => {
              const isDeleted = Boolean(tx.deletedAt);
              const isIncome = tx.type === "IN";
              const bal = runningBalanceById.get(tx.id);
              return (
                <li
                  key={tx.id}
                  className={`noor-card space-y-2 p-4 ${isDeleted ? "opacity-65" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge tone={isIncome ? "success" : "neutral"}>
                        {isIncome ? "MASUK" : "KELUAR"}
                      </Badge>
                      <p
                        className={`mt-1.5 font-bold ${
                          isIncome ? "text-primary" : "text-error"
                        } ${isDeleted ? "line-through" : ""}`}
                      >
                        {tx.title}
                      </p>
                      <p className="text-xs text-on-surface-variant">{formatIsoShortId(tx.date)}</p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`tabular-nums font-mono text-sm font-bold ${
                          isIncome ? "text-primary" : "text-error"
                        }`}
                      >
                        {isIncome ? "+" : "-"} {formatRupiah(tx.amount)}
                      </p>
                      {!isDeleted && bal !== undefined ? (
                        <p className="tabular-nums mt-0.5 font-mono text-xs text-on-surface-variant">
                          Saldo: {formatRupiah(bal)}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-xs text-on-surface-variant">
                    Dicatat/diubah: {tx.updatedBy} ({formatWibDateTime(tx.updatedAt)})
                    {isDeleted ? ` | Dihapus oleh ${tx.deletedBy}` : ""}
                  </p>

                  {!isDeleted ? (
                    <div className="flex gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openEditModal(tx)}
                        className="flex-1 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Koreksi</span>
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => setDeleteTarget(tx)}
                        className="flex-1 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus</span>
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          {/* Desktop / Tablet Table */}
          <div className="noor-card hidden overflow-hidden md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-outline/20 bg-surface-container text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                <tr>
                  <th className="px-4 py-3.5">Tanggal</th>
                  <th className="px-4 py-3.5">Uraian &amp; Pencatat</th>
                  <th className="px-4 py-3.5">Jenis</th>
                  <th className="px-4 py-3.5 text-right">Nominal</th>
                  <th className="px-4 py-3.5 text-right">Saldo</th>
                  <th className="px-4 py-3.5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/15">
                {pagedRows.map((tx) => {
                  const isDeleted = Boolean(tx.deletedAt);
                  const isIncome = tx.type === "IN";
                  const bal = runningBalanceById.get(tx.id);
                  return (
                    <tr
                      key={tx.id}
                      className={`transition-colors hover:bg-surface-container/55 ${isDeleted ? "opacity-60" : ""}`}
                    >
                      <td className="tabular-nums whitespace-nowrap px-4 py-3.5 font-mono text-xs text-on-surface-variant">
                        {formatIsoShortId(tx.date)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p
                          className={`font-bold ${
                            isIncome ? "text-primary" : "text-error"
                          } ${isDeleted ? "line-through" : ""}`}
                        >
                          {tx.title}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Diperbarui: {tx.updatedBy}{" "}
                          <span className="whitespace-nowrap">({formatWibDateTime(tx.updatedAt)})</span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={isIncome ? "success" : "neutral"}>
                          {isIncome ? "MASUK" : "KELUAR"}
                        </Badge>
                      </td>
                      <td
                        className={`tabular-nums whitespace-nowrap px-4 py-3.5 text-right font-mono font-bold ${
                          isIncome ? "text-primary" : "text-error"
                        }`}
                      >
                        {isIncome ? "+" : "-"} {formatRupiah(tx.amount)}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-semibold text-on-surface-variant">
                        {!isDeleted && bal !== undefined ? formatRupiah(bal) : "-"}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {!isDeleted ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Koreksi transaksi ${tx.title}`}
                              onClick={() => openEditModal(tx)}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface-container text-on-surface transition-colors hover:bg-surface-container-high"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus transaksi ${tx.title}`}
                              onClick={() => setDeleteTarget(tx)}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-error/35 bg-error-container text-on-error-container transition-opacity hover:opacity-90"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-on-error-container">Dihapus</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filtered.length > pagedRows.length ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
              >
                Muat {Math.min(PAGE_SIZE, filtered.length - pagedRows.length)} Transaksi Berikutnya (sisa{" "}
                {filtered.length - pagedRows.length})
              </Button>
            </div>
          ) : null}
        </>
      )}

      {/* Edit Modal with inline field-level errors inside the dialog */}
      <ConfirmDialog
        open={Boolean(editTarget)}
        title="Koreksi Transaksi Kas"
        description="Perubahan akan mencatat jejak audit dan langsung menghitung ulang saldo akhir."
        confirmLabel="Simpan Koreksi"
        busy={busy}
        onConfirm={() => void onConfirmEdit()}
        onCancel={() => {
          setEditTarget(null);
          setEditErrors({});
        }}
      >
        <div className="space-y-3 pt-1">
          <FormField id="edit-tx-type" label="Jenis">
            <select
              id="edit-tx-type"
              value={editType}
              onChange={(e) => setEditType(e.target.value as "IN" | "OUT")}
              className={inputClassName}
            >
              <option value="IN">Pemasukan</option>
              <option value="OUT">Pengeluaran</option>
            </select>
          </FormField>
          <FormField id="edit-tx-date" label="Tanggal" error={editErrors.date}>
            <input
              id="edit-tx-date"
              type="date"
              value={editDate}
              onChange={(e) => {
                setEditDate(e.target.value);
                if (editErrors.date) setEditErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </FormField>
          <FormField id="edit-tx-title" label="Uraian" error={editErrors.title}>
            <input
              id="edit-tx-title"
              type="text"
              value={editTitle}
              onChange={(e) => {
                setEditTitle(e.target.value);
                if (editErrors.title) setEditErrors((prev) => ({ ...prev, title: undefined }));
              }}
              className={inputClassName}
            />
          </FormField>
          <FormField id="edit-tx-amount" label="Nominal (Rp)" error={editErrors.amount}>
            <input
              id="edit-tx-amount"
              type="text"
              inputMode="numeric"
              value={formattedEditAmount}
              onChange={(e) => {
                setEditAmountDigits(e.target.value.replace(/\D/g, ""));
                if (editErrors.amount) setEditErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </FormField>
        </div>
      </ConfirmDialog>

      {/* Soft Delete Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi Ini?"
        description="Transaksi akan disembunyikan dari saldo aktif dan tetap tersimpan sebagai catatan audit."
        confirmLabel="Ya, Hapus Transaksi"
        danger
        busy={busy}
        onConfirm={() => void onConfirmSoftDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
