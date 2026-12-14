import {
  ArchiveRestore,
  Barcode,
  CalendarCheck2,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AssetFormModal } from "../../components/AssetFormModal";
import { BarcodeDisplay } from "../../components/BarcodeDisplay";
import {
  Badge,
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
} from "../../components/FormControls";
import { ItemActionMenu } from "../../components/ItemActionMenu";
import { EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import {
  ASSET_CONDITIONS,
  ASSET_GROUPS,
  getAssetGroupByCode,
  getConditionMeta,
  getProcurementSourceLabel,
  getStatusCategoryLabel,
  getSubGroupDisplay,
  resolveConditionFromPercent,
} from "../../features/assets/assetCatalog";
import {
  calculateAssetDepreciation,
  getWibCurrentYear,
} from "../../features/assets/assetDepreciation";
import {
  createAssetAtomic,
  recordPeriodicInspectionAtomic,
  restoreDisposedAssetAtomic,
  updateAssetAtomic,
  type AssetFormInput,
} from "../../features/assets/assetRepository";
import { renderBarcodeStickerPng } from "../../features/assets/exportAssetReport";
import { useAssetsInventory } from "../../hooks/useAssetsInventory";
import { formatRupiah, formatWibDateTime } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type {
  AssetConditionCode,
  AssetGroupCode,
  AssetRecord,
  AssetStatusCategory,
  ProcurementSource,
} from "../../types/assets";

type SortMode = "ASSET_NUMBER" | "NEWEST" | "VALUE_DESC" | "CONDITION_ASC";

export function AssetsInventoryPage() {
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const { items, meta, loading, error, retry } = useAssetsInventory(activeMosqueId);
  const [searchParams, setSearchParams] = useSearchParams();

  const initialGroupParam = searchParams.get("kelompok") ?? "ALL";
  const initialCreateOpen = searchParams.get("tambah") === "1";

  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>(initialGroupParam);
  const [conditionFilter, setConditionFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [stickerFilter, setStickerFilter] = useState<"ALL" | "VERIFIED" | "PENDING">("ALL");
  const [showDisposed, setShowDisposed] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("ASSET_NUMBER");

  const [formOpen, setFormOpen] = useState(initialCreateOpen);
  const [editingItem, setEditingItem] = useState<AssetRecord | null>(null);
  const [detailItem, setDetailItem] = useState<AssetRecord | null>(null);

  const [inspectTarget, setInspectTarget] = useState<AssetRecord | null>(null);
  const [inspectQty, setInspectQty] = useState("1");
  const [inspectPct, setInspectPct] = useState("90");
  const [inspectCond, setInspectCond] = useState<AssetConditionCode>("BAIK");
  const [inspectNotes, setInspectNotes] = useState("");

  const [saving, setSaving] = useState(false);

  const currentYear = getWibCurrentYear();

  const nextPreviewSequence = useMemo(() => {
    const maxExisting = items.reduce((max, it) => Math.max(max, Number(it.sequenceNumber) || 0), 0);
    return Math.max(Number(meta.nextSequence) || 1, maxExisting + 1);
  }, [items, meta.nextSequence]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (!showDisposed && item.disposedAt) return false;
      if (groupFilter !== "ALL" && item.groupCode !== groupFilter) return false;
      if (conditionFilter !== "ALL" && item.condition !== conditionFilter) return false;
      if (statusFilter !== "ALL" && item.statusCategory !== statusFilter) return false;
      if (sourceFilter !== "ALL" && item.procurementSource !== sourceFilter) return false;
      if (stickerFilter === "VERIFIED" && !item.stickerVerified) return false;
      if (stickerFilter === "PENDING" && item.stickerVerified) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.assetNumber.toLowerCase().includes(q) ||
        getSubGroupDisplay(item).toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        (item.notes ?? "").toLowerCase().includes(q)
      );
    });

    if (sortMode === "NEWEST") {
      return [...list].sort((a, b) => b.createdAt - a.createdAt);
    }
    if (sortMode === "VALUE_DESC") {
      return [...list].sort((a, b) => {
        const valA = calculateAssetDepreciation(a, currentYear).totalBookValue;
        const valB = calculateAssetDepreciation(b, currentYear).totalBookValue;
        return valB - valA;
      });
    }
    if (sortMode === "CONDITION_ASC") {
      return [...list].sort((a, b) => a.conditionPercent - b.conditionPercent);
    }
    return [...list].sort(
      (a, b) => a.groupCode.localeCompare(b.groupCode) || a.assetNumber.localeCompare(b.assetNumber),
    );
  }, [
    items,
    showDisposed,
    groupFilter,
    conditionFilter,
    statusFilter,
    sourceFilter,
    stickerFilter,
    query,
    sortMode,
    currentYear,
  ]);

  const filteredTotals = useMemo(() => {
    let units = 0;
    let bookValue = 0;
    for (const item of filteredItems) {
      if (item.disposedAt) continue;
      units += item.quantity;
      bookValue += calculateAssetDepreciation(item, currentYear).totalBookValue;
    }
    return { positions: filteredItems.length, units, bookValue };
  }, [filteredItems, currentYear]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="table" label="Memuat daftar inventaris SIMANSET+..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Daftar Inventaris" description={error} onRetry={retry} />;
  }

  const userEmail = user?.email ?? "pengurus@masjid.or.id";

  function openCreateForm() {
    setEditingItem(null);
    setFormOpen(true);
    setDetailItem(null);
  }

  function openEditForm(item: AssetRecord) {
    setEditingItem(item);
    setFormOpen(true);
    setDetailItem(null);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingItem(null);
    if (searchParams.has("tambah")) {
      const next = new URLSearchParams(searchParams);
      next.delete("tambah");
      setSearchParams(next, { replace: true });
    }
  }

  function openInspectModal(item: AssetRecord) {
    setInspectTarget(item);
    setInspectQty(String(item.quantity));
    setInspectPct(String(item.conditionPercent));
    setInspectCond(item.condition);
    setInspectNotes(item.notes ?? "");
  }

  async function handleSaveAsset(payload: AssetFormInput) {
    if (!activeMosqueId) return;
    setSaving(true);
    try {
      if (editingItem) {
        await updateAssetAtomic(activeMosqueId, userEmail, editingItem, payload, items);
        showToast.success(`Perubahan aset "${payload.name}" (${editingItem.assetNumber}) disimpan.`);
      } else {
        const created = await createAssetAtomic(activeMosqueId, userEmail, payload, items);
        showToast.success(`Aset "${created.name}" disimpan dengan Nomor Aset ${created.assetNumber}.`);
      }
      closeForm();
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan data aset."));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveInspection() {
    if (!activeMosqueId || !inspectTarget) return;
    const qtyNum = Number.parseInt(inspectQty, 10);
    const pctNum = Number.parseInt(inspectPct, 10);
    if (!Number.isInteger(qtyNum) || qtyNum < 0) {
      showToast.error("Jumlah unit harus bilangan bulat >= 0.");
      return;
    }
    if (!Number.isInteger(pctNum) || pctNum < 0 || pctNum > 100) {
      showToast.error("Persentase kondisi harus antara 0% dan 100%.");
      return;
    }
    setSaving(true);
    try {
      await recordPeriodicInspectionAtomic(
        activeMosqueId,
        userEmail,
        inspectTarget,
        {
          quantity: qtyNum,
          condition: inspectCond,
          conditionPercent: pctNum,
          notes: inspectNotes,
        },
        items,
      );
      showToast.success(`Update berkala aset ${inspectTarget.assetNumber} tersimpan.`);
      setInspectTarget(null);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan update berkala."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreDisposed(item: AssetRecord) {
    if (!activeMosqueId) return;
    setSaving(true);
    try {
      await restoreDisposedAssetAtomic(activeMosqueId, userEmail, item, 1, "PERLU_PERAWATAN", 70, items);
      showToast.success(`Aset ${item.assetNumber} dipulihkan ke inventaris aktif.`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memulihkan aset."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadSticker(item: AssetRecord) {
    try {
      const { blob, filename } = await renderBarcodeStickerPng(item, mosqueData?.config?.name ?? "Masjid");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengunduh PNG stiker."));
    }
  }

  const validDefaultGroup = ASSET_GROUPS.some((g) => g.code === groupFilter)
    ? (groupFilter as AssetGroupCode)
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar & Input Aset (SIMANSET+)"
        subtitle="Pendataan 11 field aset fisik, penomoran otomatis 8 digit, penyusutan garis lurus, dan barcode Code 128."
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/aset/stiker-barcode"
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-outline/35 bg-surface px-4 text-sm font-bold text-on-surface hover:bg-surface-container"
            >
              <Barcode className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Cetak Stiker</span>
            </Link>
            <Button type="button" onClick={openCreateForm}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Aset</span>
            </Button>
          </div>
        }
      />

      <AssetFormModal
        open={formOpen}
        editingItem={editingItem}
        defaultGroupCode={validDefaultGroup}
        previewSequenceNumber={nextPreviewSequence}
        saving={saving}
        onClose={closeForm}
        onSubmit={handleSaveAsset}
      />

      {/* Detail Asset Modal */}
      {detailItem ? (
        <SectionCard
          title={`Detail Aset: ${detailItem.name}`}
          description={`Nomor Aset ${detailItem.assetNumber} · ${getAssetGroupByCode(detailItem.groupCode).name}`}
          action={
            <Button type="button" variant="ghost" size="icon" aria-label="Tutup detail" onClick={() => setDetailItem(null)}>
              <X className="h-4 w-4" />
            </Button>
          }
        >
          {(() => {
            const dep = calculateAssetDepreciation(detailItem, currentYear);
            const condMeta = getConditionMeta(detailItem.condition);
            return (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-8">
                  <div className="grid gap-3 rounded-xl border border-outline/20 bg-surface-container/40 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold text-on-surface-variant uppercase">Kelompok &amp; Sub-Kelompok</p>
                      <p className="mt-0.5 font-semibold text-on-surface">
                        {detailItem.groupCode} — {getAssetGroupByCode(detailItem.groupCode).name}
                      </p>
                      <p className="text-xs text-primary font-bold">{getSubGroupDisplay(detailItem)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-surface-variant uppercase">Lokasi &amp; Status</p>
                      <p className="mt-0.5 font-semibold text-on-surface">{detailItem.location}</p>
                      <p className="text-xs text-on-surface-variant">{getStatusCategoryLabel(detailItem.statusCategory)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-surface-variant uppercase">Jumlah &amp; Tahun</p>
                      <p className="tabular-nums mt-0.5 font-mono font-bold text-on-surface">
                        {detailItem.quantity} {detailItem.unit} · Tahun {detailItem.acquisitionYear}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-surface-variant uppercase">Sumber Pengadaan</p>
                      <p className="mt-0.5 font-semibold text-on-surface">
                        {getProcurementSourceLabel(detailItem.procurementSource, detailItem.procurementSourceCustom)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-surface-variant uppercase">Kondisi Fisik</p>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge tone={condMeta.badgeTone}>
                          {condMeta.label} ({detailItem.conditionPercent}%)
                        </Badge>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-surface-variant uppercase">Update Berkala Terakhir</p>
                      <p className="mt-0.5 text-xs text-on-surface">
                        {detailItem.lastInspectedAt
                          ? `${formatWibDateTime(detailItem.lastInspectedAt)} (${detailItem.lastInspectedBy})`
                          : `Dicatat ${formatWibDateTime(detailItem.createdAt)}`}
                      </p>
                    </div>
                    {detailItem.notes ? (
                      <div className="sm:col-span-2">
                        <p className="text-xs font-bold text-on-surface-variant uppercase">Keterangan</p>
                        <p className="mt-0.5 text-sm text-on-surface">{detailItem.notes}</p>
                      </div>
                    ) : null}
                  </div>

                  {/* Tabel Rincian Penyusutan */}
                  <div className="rounded-xl border border-outline/20 bg-surface p-4 text-xs">
                    <p className="mb-2 text-sm font-bold text-on-surface">Rincian Nilai &amp; Penyusutan Garis Lurus</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div className="rounded-lg bg-surface-container/50 p-2.5">
                        <span className="text-on-surface-variant">Harga Perolehan / Unit</span>
                        <p className="tabular-nums mt-0.5 font-mono text-sm font-bold text-on-surface">
                          {formatRupiah(detailItem.acquisitionPricePerUnit)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-surface-container/50 p-2.5">
                        <span className="text-on-surface-variant">
                          Penyusutan / Tahun ({dep.usefulLifeYears} thn)
                        </span>
                        <p className="tabular-nums mt-0.5 font-mono text-sm font-bold text-on-surface">
                          {formatRupiah(dep.annualDepreciationPerUnit)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-secondary-container/70 p-2.5">
                        <span className="text-on-secondary-container font-semibold">
                          Nilai Buku / Unit ({currentYear})
                        </span>
                        <p className="tabular-nums mt-0.5 font-mono text-sm font-bold text-primary">
                          {formatRupiah(dep.bookValuePerUnit)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-outline/20 bg-surface-container/40 p-4 lg:col-span-4">
                  <div className="flex flex-col items-center gap-2 text-center">
                    <p className="text-xs font-bold text-on-surface-variant uppercase">Stiker Identitas Aset</p>
                    <BarcodeDisplay value={detailItem.assetNumber} size="lg" />
                    <Badge tone={detailItem.stickerVerified ? "success" : "neutral"}>
                      {detailItem.stickerVerified ? "Stiker Terpasang" : "Belum Diverifikasi"}
                    </Badge>
                  </div>

                  <div className="flex w-full flex-col gap-2">
                    <Button type="button" variant="outline" onClick={() => void handleDownloadSticker(detailItem)}>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Unduh Stiker PNG</span>
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => openInspectModal(detailItem)}>
                      <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
                      <span>Update Berkala / Opname</span>
                    </Button>
                    <Button type="button" onClick={() => openEditForm(detailItem)}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      <span>Edit Identitas Aset</span>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
        </SectionCard>
      ) : null}

      {/* Periodic Inspection Modal Card */}
      {inspectTarget ? (
        <SectionCard
          title={`Update Berkala (Opname): ${inspectTarget.name}`}
          description={`Nomor Aset ${inspectTarget.assetNumber} · Perbarui jumlah aktual lapangan dan kondisi terkini.`}
          icon={CalendarCheck2}
          action={
            <Button type="button" variant="ghost" size="icon" aria-label="Tutup form opname" onClick={() => setInspectTarget(null)}>
              <X className="h-4 w-4" />
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="op-qty" label={`Jumlah Aktual (${inspectTarget.unit})`}>
              <input
                id="op-qty"
                type="number"
                min={0}
                value={inspectQty}
                onChange={(e) => setInspectQty(e.target.value)}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>
            <FormField id="op-cond" label="Kondisi Terkini">
              <select
                id="op-cond"
                value={inspectCond}
                onChange={(e) => {
                  const c = e.target.value as AssetConditionCode;
                  setInspectCond(c);
                  setInspectPct(String(getConditionMeta(c).defaultPct));
                }}
                className={inputClassName}
              >
                {ASSET_CONDITIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.shortLabel} ({c.rangeLabel})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="op-pct" label="Persentase Kondisi (%)">
              <input
                id="op-pct"
                type="number"
                min={0}
                max={100}
                value={inspectPct}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(100, Number.parseInt(e.target.value || "0", 10) || 0));
                  setInspectPct(String(v));
                  setInspectCond(resolveConditionFromPercent(v));
                }}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>
          </div>
          <FormField id="op-notes" label="Catatan Pemeriksaan">
            <input
              id="op-notes"
              type="text"
              value={inspectNotes}
              onChange={(e) => setInspectNotes(e.target.value)}
              className={inputClassName}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={() => setInspectTarget(null)}>
              Batal
            </Button>
            <Button type="button" disabled={saving} onClick={() => void handleSaveInspection()}>
              {saving ? "Menyimpan..." : "Simpan Update Berkala"}
            </Button>
          </div>
        </SectionCard>
      ) : null}

      {/* Search & Multi-Filter Toolbar */}
      <section aria-label="Filter Inventaris SIMANSET+" className="noor-card space-y-3 p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari nama aset, nomor aset, atau lokasi"
              placeholder="Cari nama, nomor aset (8 digit), lokasi..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`${inputClassName} pl-10`}
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter Kelompok Aset"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className={inputClassName}
            >
              <option value="ALL">Semua Kelompok (10–90)</option>
              {ASSET_GROUPS.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.code} — {g.shortName}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter Kondisi Aset"
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className={inputClassName}
            >
              <option value="ALL">Semua Kondisi</option>
              {ASSET_CONDITIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.shortLabel} ({c.rangeLabel})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Urutkan Daftar Aset"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className={inputClassName}
            >
              <option value="ASSET_NUMBER">Urut Kode</option>
              <option value="NEWEST">Terbaru</option>
              <option value="VALUE_DESC">Nilai Tertinggi</option>
              <option value="CONDITION_ASC">Kondisi Terendah</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline/15 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Status Aset"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | AssetStatusCategory)}
              className="min-h-10 rounded-[8px] border border-outline/35 bg-surface px-2.5 font-semibold text-on-surface"
            >
              <option value="ALL">Semua Status</option>
              <option value="INVENTORY">Inventory Aset</option>
              <option value="HABIS_PAKAI">Aset Habis Pakai</option>
            </select>

            <select
              aria-label="Filter Sumber Pengadaan"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as "ALL" | ProcurementSource)}
              className="min-h-10 rounded-[8px] border border-outline/35 bg-surface px-2.5 font-semibold text-on-surface"
            >
              <option value="ALL">Semua Sumber</option>
              <option value="KAS">Pembelian Kas</option>
              <option value="WAKAF">Wakaf</option>
              <option value="HIBAH">Hibah</option>
              <option value="LAINNYA">Lainnya</option>
            </select>

            <select
              aria-label="Filter Verifikasi Stiker"
              value={stickerFilter}
              onChange={(e) => setStickerFilter(e.target.value as "ALL" | "VERIFIED" | "PENDING")}
              className="min-h-10 rounded-[8px] border border-outline/35 bg-surface px-2.5 font-semibold text-on-surface"
            >
              <option value="ALL">Semua Stiker</option>
              <option value="VERIFIED">Stiker Terpasang</option>
              <option value="PENDING">Belum Ditempel</option>
            </select>

            <label className="inline-flex min-h-10 items-center gap-1.5 rounded-[8px] border border-outline/25 bg-surface-container/60 px-2.5 font-semibold text-on-surface">
              <input
                type="checkbox"
                checked={showDisposed}
                onChange={(e) => setShowDisposed(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Tampilkan Arsip Penghapusan</span>
            </label>
          </div>

          <p className="tabular-nums font-mono font-bold text-on-surface-variant">
            Menampilkan {filteredTotals.positions} Pos · {filteredTotals.units} Unit · Nilai Buku{" "}
            <span className="text-primary">{formatRupiah(filteredTotals.bookValue)}</span>
          </p>
        </div>
      </section>

      {/* Inventory Table (Desktop) & Cards (Mobile) */}
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada aset di database SIMANSET+"
          description="Database inventaris saat ini kosong (tanpa data dummy). Klik tombol di bawah untuk mulai mencatat aset fisik pertama masjid."
          actionLabel="Tambah Aset Pertama"
          onAction={openCreateForm}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="Tidak ada aset yang cocok dengan filter"
          description="Ubah kata kunci pencarian atau reset filter untuk melihat seluruh inventaris masjid."
          actionLabel="Reset Filter"
          onAction={() => {
            setQuery("");
            setGroupFilter("ALL");
            setConditionFilter("ALL");
            setStatusFilter("ALL");
            setSourceFilter("ALL");
            setStickerFilter("ALL");
          }}
        />
      ) : (
        <>
          {/* Desktop Table matching Module Output Table */}
          <div className="noor-card hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-outline/20 bg-surface-container/70 text-[11px] font-bold tracking-wider text-on-surface-variant uppercase">
                  <th className="px-4 py-3">Nama Aset</th>
                  <th className="px-3 py-3">Nomor Aset</th>
                  <th className="px-3 py-3">Kelompok Aset</th>
                  <th className="px-3 py-3 text-right">Jumlah</th>
                  <th className="px-3 py-3 text-right">Nilai Penyusutan/Unit</th>
                  <th className="px-3 py-3">Kondisi Aset</th>
                  <th className="px-3 py-3">Status Aset</th>
                  <th className="px-3 py-3">Lokasi Aset</th>
                  <th className="px-3 py-3">Barcode Aset</th>
                  <th className="px-3 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/15">
                {filteredItems.map((item) => {
                  const group = getAssetGroupByCode(item.groupCode);
                  const cond = getConditionMeta(item.condition);
                  const dep = calculateAssetDepreciation(item, currentYear);
                  const isDisposed = Boolean(item.disposedAt);

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors hover:bg-surface-container/40 ${
                        isDisposed ? "opacity-65" : ""
                      }`}
                    >
                      <td className="max-w-[230px] px-4 py-3 align-top">
                        <p className="text-sm font-bold text-on-surface">{item.name}</p>
                        <p className="mt-0.5 text-[11px] font-semibold text-primary">
                          {getSubGroupDisplay(item)} · Thn {item.acquisitionYear}
                        </p>
                        {isDisposed ? (
                          <Badge tone="danger" className="mt-1">
                            Dihapusbukukan
                          </Badge>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 align-top font-mono text-xs font-bold text-primary">
                        {item.assetNumber}
                      </td>
                      <td className="max-w-[160px] px-3 py-3 align-top text-on-surface">
                        <span className="font-mono font-bold text-on-surface-variant">{group.code}</span>{" "}
                        · {group.shortName}
                      </td>
                      <td className="tabular-nums px-3 py-3 align-top text-right font-mono font-bold text-on-surface">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="tabular-nums px-3 py-3 align-top text-right">
                        <p className="font-mono font-bold text-on-surface">
                          {formatRupiah(dep.bookValuePerUnit)}
                        </p>
                        {item.statusCategory === "INVENTORY" && dep.annualDepreciationPerUnit > 0 ? (
                          <p className="font-mono text-[10px] text-on-surface-variant">
                            -{formatRupiah(dep.annualDepreciationPerUnit)}/thn
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 align-top">
                        <Badge tone={cond.badgeTone}>
                          {cond.shortLabel} ({item.conditionPercent}%)
                        </Badge>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <Badge tone={item.statusCategory === "INVENTORY" ? "primary" : "neutral"}>
                          {item.statusCategory === "INVENTORY" ? "INVENTORY" : "HABIS PAKAI"}
                        </Badge>
                      </td>
                      <td className="max-w-[150px] px-3 py-3 align-top text-on-surface">
                        {item.location}
                      </td>
                      <td className="px-3 py-3 align-top">
                        <BarcodeDisplay value={item.assetNumber} size="sm" showNumber={false} />
                      </td>
                      <td className="px-3 py-3 align-top text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Detail ${item.name}`}
                            onClick={() => setDetailItem(item)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <ItemActionMenu
                            label={`Aksi untuk ${item.name}`}
                            disabled={saving}
                            items={[
                              {
                                label: "Edit Identitas",
                                icon: <Pencil className="h-3.5 w-3.5" aria-hidden="true" />,
                                onSelect: () => openEditForm(item),
                              },
                              {
                                label: "Update Berkala / Opname",
                                icon: <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />,
                                onSelect: () => openInspectModal(item),
                                disabled: isDisposed,
                              },
                              {
                                label: "Unduh Stiker PNG",
                                icon: <Download className="h-3.5 w-3.5" aria-hidden="true" />,
                                onSelect: () => void handleDownloadSticker(item),
                              },
                              ...(isDisposed
                                ? [
                                    {
                                      label: "Pulihkan dari Arsip",
                                      icon: <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />,
                                      onSelect: () => void handleRestoreDisposed(item),
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 lg:hidden">
            {filteredItems.map((item) => {
              const group = getAssetGroupByCode(item.groupCode);
              const cond = getConditionMeta(item.condition);
              const dep = calculateAssetDepreciation(item, currentYear);
              const isDisposed = Boolean(item.disposedAt);

              return (
                <article
                  key={item.id}
                  className={`noor-card space-y-3 p-4 ${isDisposed ? "opacity-70" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-primary">
                          {item.assetNumber}
                        </span>
                        <Badge tone="neutral">
                          {group.code} · {group.shortName}
                        </Badge>
                        <Badge tone={cond.badgeTone}>
                          {cond.shortLabel} ({item.conditionPercent}%)
                        </Badge>
                      </div>
                      <h3 className="text-base font-bold text-on-surface">{item.name}</h3>
                      <p className="text-xs text-on-surface-variant">
                        {getSubGroupDisplay(item)} · {item.location}
                      </p>
                    </div>

                    <ItemActionMenu
                      label={`Aksi untuk ${item.name}`}
                      disabled={saving}
                      items={[
                        {
                          label: "Lihat Detail & Penyusutan",
                          icon: <Eye className="h-3.5 w-3.5" aria-hidden="true" />,
                          onSelect: () => setDetailItem(item),
                        },
                        {
                          label: "Edit Identitas",
                          icon: <Pencil className="h-3.5 w-3.5" aria-hidden="true" />,
                          onSelect: () => openEditForm(item),
                        },
                        {
                          label: "Update Berkala / Opname",
                          icon: <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />,
                          onSelect: () => openInspectModal(item),
                          disabled: isDisposed,
                        },
                        {
                          label: "Unduh Stiker PNG",
                          icon: <Download className="h-3.5 w-3.5" aria-hidden="true" />,
                          onSelect: () => void handleDownloadSticker(item),
                        },
                      ]}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline/15 pt-3">
                    <div className="space-y-0.5 text-xs">
                      <p className="text-on-surface-variant">
                        Jumlah:{" "}
                        <strong className="tabular-nums font-mono text-on-surface">
                          {item.quantity} {item.unit}
                        </strong>{" "}
                        · {item.statusCategory === "INVENTORY" ? "Inventory" : "Habis Pakai"}
                      </p>
                      <p className="text-on-surface-variant">
                        Nilai Buku/Unit ({currentYear}):{" "}
                        <strong className="tabular-nums font-mono text-primary">
                          {formatRupiah(dep.bookValuePerUnit)}
                        </strong>
                      </p>
                    </div>

                    <BarcodeDisplay value={item.assetNumber} size="sm" />
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline/18 bg-surface-container/40 px-4 py-3 text-xs text-on-surface-variant">
        <span>
          Butuh mencatat pemeliharaan, servis, atau penghapusan aset rusak?
        </span>
        <Link to="/aset/tindakan-3p" className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline">
          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Buka Modul Tindakan 3P</span>
        </Link>
      </div>
    </div>
  );
}
