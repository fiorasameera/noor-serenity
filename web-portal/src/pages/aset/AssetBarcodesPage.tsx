import { Barcode, CheckCircle2, Download, Printer, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { BarcodeDisplay } from "../../components/BarcodeDisplay";
import { Badge, Button, inputClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { SimansetLogo } from "../../components/SimansetLogo";
import { EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import { ASSET_GROUPS, getAssetGroupByCode } from "../../features/assets/assetCatalog";
import { batchVerifyStickersAtomic } from "../../features/assets/assetRepository";
import { renderBarcodeStickerPng } from "../../features/assets/exportAssetReport";
import { useAssetsInventory } from "../../hooks/useAssetsInventory";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { AssetRecord } from "../../types/assets";

type PrintLayout = "a4" | "thermal";

export function AssetBarcodesPage() {
  const navigate = useNavigate();
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const { items, loading, error, retry } = useAssetsInventory(activeMosqueId);

  const [statusTab, setStatusTab] = useState<"PENDING" | "VERIFIED" | "ALL">("PENDING");
  const [groupFilter, setGroupFilter] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [printLayout, setPrintLayout] = useState<PrintLayout>("a4");
  const [busy, setBusy] = useState(false);

  const activeItems = useMemo(() => items.filter((i) => !i.disposedAt), [items]);

  const visibleItems = useMemo(() => {
    return activeItems.filter((item) => {
      if (statusTab === "PENDING" && item.stickerVerified) return false;
      if (statusTab === "VERIFIED" && !item.stickerVerified) return false;
      if (groupFilter !== "ALL" && item.groupCode !== groupFilter) return false;
      return true;
    });
  }, [activeItems, statusTab, groupFilter]);

  const printableItems = useMemo(() => {
    if (selectedIds.length === 0) return visibleItems;
    const set = new Set(selectedIds);
    return activeItems.filter((item) => set.has(item.id));
  }, [activeItems, visibleItems, selectedIds]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="cards" label="Memuat daftar stiker barcode aset..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Stiker Barcode" description={error} onRetry={retry} />;
  }

  const userEmail = user?.email ?? "pengurus@masjid.or.id";
  const selectedSet = new Set(selectedIds);

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function selectAllVisible() {
    setSelectedIds(visibleItems.map((i) => i.id));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  async function handleBatchVerify(verified: boolean) {
    if (!activeMosqueId) return;
    const targetIds = selectedIds.length > 0 ? selectedIds : visibleItems.map((i) => i.id);
    if (targetIds.length === 0) return;

    setBusy(true);
    try {
      await batchVerifyStickersAtomic(activeMosqueId, userEmail, targetIds, verified, items);
      setSelectedIds([]);
      showToast.success(
        verified
          ? `${targetIds.length} pos aset ditandai sudah ditempel stiker barcode.`
          : `${targetIds.length} pos aset dikembalikan ke status belum ditempel.`,
      );
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui status verifikasi stiker."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadStickerPng(item: AssetRecord) {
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

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-6">
        <PageHeader
          title="Verifikasi & Stiker Barcode"
          subtitle="Cetak label barcode Code 128 dari Nomor Aset 8 digit dan catat status penempelan stiker fisik pada barang."
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={printableItems.length === 0}
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Cetak {printableItems.length} Stiker</span>
              </Button>
            </div>
          }
        />

        <SectionCard
          title="Pengaturan Filter & Cetak Stiker"
          description="Pilih format kertas (Grid A4 untuk kertas stiker biasa atau Thermal 50×30mm) lalu pilih aset yang akan dicetak atau diverifikasi."
          icon={Barcode}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "PENDING", label: `Belum Ditempel (${activeItems.filter((i) => !i.stickerVerified).length})` },
                  { id: "VERIFIED", label: `Sudah Ditempel (${activeItems.filter((i) => i.stickerVerified).length})` },
                  { id: "ALL", label: `Semua (${activeItems.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(t.id);
                    setSelectedIds([]);
                  }}
                  className={`min-h-11 rounded-[10px] border px-3.5 text-xs font-bold transition-colors ${
                    statusTab === t.id
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline/30 bg-surface-container text-on-surface hover:bg-surface-container-high"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter Kelompok Aset"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className={`${inputClassName} min-h-11 w-auto`}
              >
                <option value="ALL">Semua Kelompok</option>
                {ASSET_GROUPS.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.code} — {g.shortName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Format Kertas Cetak Stiker"
                value={printLayout}
                onChange={(e) => setPrintLayout(e.target.value as PrintLayout)}
                className={`${inputClassName} min-h-11 w-auto`}
              >
                <option value="a4">Cetak Grid A4 (3 Kolom)</option>
                <option value="thermal">Label Thermal (50×30mm)</option>
              </select>
            </div>
          </div>

          {visibleItems.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline/15 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" onClick={selectAllVisible}>
                  Pilih Semua ({visibleItems.length})
                </Button>
                {selectedIds.length > 0 ? (
                  <Button type="button" variant="ghost" onClick={clearSelection}>
                    Bersihkan Pilihan ({selectedIds.length})
                  </Button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {statusTab !== "VERIFIED" ? (
                  <Button
                    type="button"
                    disabled={busy || (selectedIds.length === 0 && visibleItems.length === 0)}
                    onClick={() => void handleBatchVerify(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Tandai Sudah Ditempel ({selectedIds.length > 0 ? selectedIds.length : visibleItems.length})
                    </span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy || (selectedIds.length === 0 && visibleItems.length === 0)}
                    onClick={() => void handleBatchVerify(false)}
                  >
                    <Undo2 className="h-4 w-4" aria-hidden="true" />
                    <span>Batalkan Verifikasi</span>
                  </Button>
                )}
              </div>
            </div>
          ) : null}
        </SectionCard>

        {activeItems.length === 0 ? (
          <EmptyState
            title="Belum ada aset untuk dicetak stikernya"
            description="Tambahkan aset terlebih dahulu di Daftar & Input Aset."
            actionLabel="Input Aset Baru"
            onAction={() => navigate("/aset/inventaris?tambah=1")}
          />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            title="Tidak ada aset pada tab verifikasi ini"
            description="Semua aset pada kategori ini sudah memiliki status berbeda."
          />
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => {
              const checked = selectedSet.has(item.id);
              const group = getAssetGroupByCode(item.groupCode);
              return (
                <div
                  key={item.id}
                  className={`noor-card flex flex-col justify-between gap-3 p-4 transition-colors ${
                    checked ? "border-primary bg-secondary-container/25" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex min-w-0 cursor-pointer items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOne(item.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-primary"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-on-surface">{item.name}</p>
                        <p className="text-xs text-on-surface-variant">
                          {group.code} · {group.shortName} · {item.location}
                        </p>
                      </div>
                    </label>
                    <Badge tone={item.stickerVerified ? "success" : "neutral"}>
                      {item.stickerVerified ? "Terpasang" : "Belum"}
                    </Badge>
                  </div>

                  <div className="flex flex-col items-center rounded-xl border border-outline/15 bg-surface-container/45 p-3">
                    <BarcodeDisplay value={item.assetNumber} size="md" />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleDownloadStickerPng(item)}
                      className="flex-1"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Unduh PNG</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Print-Only Sticker Sheet */}
      <section
        aria-label="Lembar Cetak Stiker Barcode SIMANSET+"
        className={`hidden print:block ${
          printLayout === "thermal" ? "simanset-print-thermal" : "simanset-print-a4"
        }`}
      >
        <div
          className={
            printLayout === "thermal"
              ? "space-y-3"
              : "grid grid-cols-3 gap-3"
          }
        >
          {printableItems.map((item) => {
            const group = getAssetGroupByCode(item.groupCode);
            return (
              <div
                key={item.id}
                className="break-inside-avoid rounded-lg border-2 border-[#0B3B2B] bg-[#FFFFFF] p-2.5 text-[#11241B]"
              >
                <div className="flex items-center justify-between border-b border-[#0B3B2B]/25 pb-1">
                  <SimansetLogo variant="light" compact className="h-5 w-auto" />
                  <span className="font-mono text-[9px] font-bold text-[#0B3B2B]">
                    KODE {group.code}
                  </span>
                </div>
                <p className="mt-1 truncate text-[11px] font-bold text-[#11241B]">{item.name}</p>
                <p className="truncate text-[9px] text-[#3B4F43]">
                  {mosqueData.config.name} · {item.location}
                </p>
                <div className="mt-1.5 flex justify-center">
                  <BarcodeDisplay value={item.assetNumber} size="sm" />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
