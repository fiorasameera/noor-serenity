import { Download, FileImage, FileSpreadsheet, Printer } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, FormField, inputClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { SimansetLogo } from "../../components/SimansetLogo";
import { EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import { getAssetGroupByCode, getConditionMeta } from "../../features/assets/assetCatalog";
import { calculateAssetDepreciation, getWibCurrentYear } from "../../features/assets/assetDepreciation";
import { computeAssetDashboardSummary } from "../../features/assets/assetSummary";
import {
  downloadAssetsCsv,
  renderAssetSummaryPng,
} from "../../features/assets/exportAssetReport";
import { useAssetsInventory } from "../../hooks/useAssetsInventory";
import { formatRupiah, formatWibDateTime } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";

export function AssetExportPage() {
  const navigate = useNavigate();
  const { activeMosqueId, mosqueData } = useSessionStore();
  const { items, meta, loading, error, retry } = useAssetsInventory(activeMosqueId);

  const [chairmanName, setChairmanName] = useState(
    () => mosqueData?.config?.financeDisplay?.chairmanName ?? "",
  );
  const [sarprasName, setSarprasName] = useState("");
  const [rendering, setRendering] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState("simanset-ringkasan-aset.png");

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="cards" label="Memuat pusat ekspor laporan SIMANSET+..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Laporan & Ekspor" description={error} onRetry={retry} />;
  }

  const currentYear = getWibCurrentYear();
  const activeItems = items.filter((i) => !i.disposedAt);
  const summary = computeAssetDashboardSummary(items, currentYear);

  async function handleGeneratePng(downloadNow: boolean) {
    setRendering(true);
    try {
      const res = await renderAssetSummaryPng({
        mosqueName: mosqueData?.config?.name ?? "Masjid",
        mosqueAddress: mosqueData?.config?.address,
        items,
        chairmanName,
        sarprasName,
      });
      setPreviewUrl(res.dataUrl);
      setPreviewFilename(res.filename);
      if (downloadNow) {
        const a = document.createElement("a");
        a.href = res.dataUrl;
        a.download = res.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast.success("Infografis Ringkasan SIMANSET+ (PNG) berhasil diunduh.");
      }
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal membuat infografis PNG."));
    } finally {
      setRendering(false);
    }
  }

  function handleDownloadCsv() {
    if (items.length === 0) {
      showToast.info("Belum ada data aset untuk diekspor.");
      return;
    }
    downloadAssetsCsv(items, mosqueData?.config?.name ?? "Masjid");
    showToast.success("Berkas CSV inventaris SIMANSET+ berhasil diunduh.");
  }

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-6">
        <PageHeader
          title="Laporan & Ekspor SIMANSET+"
          subtitle="Unduh infografis PNG 4:5 untuk grup WhatsApp jamaah, spreadsheet CSV (Excel), atau cetak laporan inventaris lengkap."
        />

        {items.length === 0 ? (
          <EmptyState
            title="Belum ada aset untuk dilaporkan"
            description="Tambahkan minimal 1 pos aset terlebih dahulu di Daftar & Input Aset."
            actionLabel="Input Aset Baru"
            onAction={() => navigate("/aset/inventaris?tambah=1")}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Infografis PNG 4:5 */}
            <div className="lg:col-span-7">
              <SectionCard
                title="Infografis Ringkasan 9 Kelompok (PNG 4:5)"
                description="Format vertikal 1080×1350px siap dibagikan ke WhatsApp jamaah dan pengurus DKM."
                icon={FileImage}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="exp-chair" label="Nama Ketua DKM (Opsional)">
                    <input
                      id="exp-chair"
                      type="text"
                      placeholder="Mis. H. Muhammad Irfan"
                      value={chairmanName}
                      onChange={(e) => setChairmanName(e.target.value)}
                      className={inputClassName}
                    />
                  </FormField>
                  <FormField id="exp-sarpras" label="Penanggung Jawab Sarpras (Opsional)">
                    <input
                      id="exp-sarpras"
                      type="text"
                      placeholder="Mis. Fajar Ramadhan"
                      value={sarprasName}
                      onChange={(e) => setSarprasName(e.target.value)}
                      className={inputClassName}
                    />
                  </FormField>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={rendering}
                    onClick={() => void handleGeneratePng(false)}
                  >
                    {rendering ? "Memproses..." : "Perbarui Pratinjau"}
                  </Button>
                  <Button
                    type="button"
                    disabled={rendering}
                    onClick={() => void handleGeneratePng(true)}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>{rendering ? "Merender..." : "Unduh Infografis PNG"}</span>
                  </Button>
                </div>

                {previewUrl ? (
                  <div className="overflow-hidden rounded-xl border border-outline/25 bg-surface-container p-3">
                    <img
                      src={previewUrl}
                      alt={`Pratinjau ${previewFilename}`}
                      className="mx-auto max-h-[540px] w-auto rounded-lg shadow-sm"
                    />
                  </div>
                ) : null}
              </SectionCard>
            </div>

            {/* CSV & Print */}
            <div className="space-y-6 lg:col-span-5">
              <SectionCard
                title="Ekspor Spreadsheet CSV (Excel)"
                description="Mencakup seluruh 11 field input, Nomor Aset 8 digit (utuh dengan nol di depan), nilai residu 10%, penyusutan tahunan, dan nilai buku."
                icon={FileSpreadsheet}
              >
                <div className="rounded-xl border border-outline/18 bg-surface-container/50 p-3.5 text-xs text-on-surface-variant">
                  Total baris siap ekspor: <strong className="font-mono text-on-surface">{items.length} Pos</strong>{" "}
                  ({activeItems.length} aktif, {items.length - activeItems.length} arsip penghapusan)
                </div>
                <Button type="button" onClick={handleDownloadCsv} className="w-full">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Unduh CSV Inventaris Lengkap</span>
                </Button>
              </SectionCard>

              <SectionCard
                title="Cetak Laporan Tabel Resmi (PDF / Print)"
                description="Buka dialog cetak browser (Save as PDF atau Printer) dengan format tabel formal berlogo SIMANSET+."
                icon={Printer}
              >
                <Button type="button" variant="secondary" onClick={() => window.print()} className="w-full">
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>Cetak / Simpan PDF Laporan</span>
                </Button>
              </SectionCard>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Formal Report */}
      <section aria-label="Laporan Cetak SIMANSET+" className="hidden print:block bg-[#FFFFFF] text-[#11241B]">
        <div className="flex items-center justify-between border-b-2 border-[#0B3B2B] pb-3">
          <SimansetLogo variant="light" className="h-14 w-auto" />
          <div className="text-right text-xs">
            <p className="text-sm font-bold text-[#0B3B2B]">{mosqueData.config.name}</p>
            <p>{mosqueData.config.address}</p>
            <p className="font-mono">
              Dicetak: {meta.updatedAt ? formatWibDateTime(meta.updatedAt) : `Tahun ${currentYear}`}
            </p>
          </div>
        </div>

        <div className="my-4 grid grid-cols-4 gap-2 text-xs">
          <div className="rounded border border-[#DDD3C2] p-2">
            <p className="font-bold text-[#3B4F43]">Pos Aktif</p>
            <p className="font-mono text-sm font-bold">{summary.totalPositions} Pos</p>
          </div>
          <div className="rounded border border-[#DDD3C2] p-2">
            <p className="font-bold text-[#3B4F43]">Total Unit</p>
            <p className="font-mono text-sm font-bold">{summary.totalUnits} Unit</p>
          </div>
          <div className="rounded border border-[#DDD3C2] p-2">
            <p className="font-bold text-[#3B4F43]">Nilai Perolehan</p>
            <p className="font-mono text-sm font-bold">{formatRupiah(summary.totalAcquisitionValue)}</p>
          </div>
          <div className="rounded border border-[#DDD3C2] p-2">
            <p className="font-bold text-[#3B4F43]">Nilai Buku ({currentYear})</p>
            <p className="font-mono text-sm font-bold">{formatRupiah(summary.totalBookValue)}</p>
          </div>
        </div>

        <table className="w-full border-collapse text-left text-[10px]">
          <thead>
            <tr className="border-b border-[#0B3B2B] bg-[#F3ECDF] font-bold">
              <th className="p-1.5">Nomor Aset</th>
              <th className="p-1.5">Nama Aset</th>
              <th className="p-1.5">Kelompok</th>
              <th className="p-1.5 text-right">Jml</th>
              <th className="p-1.5 text-right">Perolehan/Unit</th>
              <th className="p-1.5 text-right">Nilai Buku/Unit</th>
              <th className="p-1.5">Kondisi</th>
              <th className="p-1.5">Lokasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDD3C2]">
            {activeItems.map((item) => {
              const dep = calculateAssetDepreciation(item, currentYear);
              return (
                <tr key={item.id}>
                  <td className="p-1.5 font-mono font-bold">{item.assetNumber}</td>
                  <td className="p-1.5 font-semibold">{item.name}</td>
                  <td className="p-1.5">{getAssetGroupByCode(item.groupCode).shortName}</td>
                  <td className="p-1.5 text-right font-mono">{item.quantity} {item.unit}</td>
                  <td className="p-1.5 text-right font-mono">{formatRupiah(item.acquisitionPricePerUnit)}</td>
                  <td className="p-1.5 text-right font-mono font-bold">{formatRupiah(dep.bookValuePerUnit)}</td>
                  <td className="p-1.5">{getConditionMeta(item.condition).shortLabel} ({item.conditionPercent}%)</td>
                  <td className="p-1.5">{item.location}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
