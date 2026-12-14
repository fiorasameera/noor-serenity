import {
  ArrowRight,
  Barcode,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Plus,
  Wrench,
} from "lucide-react";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { AssetGroupIcon } from "../../components/AssetGroupIcon";
import { Badge, buttonClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { AnimatedNumber } from "../../components/motion/AnimatedNumber";
import { BlurFade } from "../../components/motion/PageTransition";
import { SimansetLogo } from "../../components/SimansetLogo";
import { EmptyState, ErrorState, LoadingState, StatusBanner } from "../../components/StateViews";
import {
  ASSET_CONDITIONS,
  getAssetGroupByCode,
  getConditionMeta,
} from "../../features/assets/assetCatalog";
import { getWibCurrentYear } from "../../features/assets/assetDepreciation";
import { computeAssetDashboardSummary } from "../../features/assets/assetSummary";
import { useAssetsInventory } from "../../hooks/useAssetsInventory";
import { formatRupiah, formatWibDateTime } from "../../lib/emailKey";
import { useSessionStore } from "../../store/useSessionStore";

export function AssetSummaryPage() {
  const navigate = useNavigate();
  const { activeMosqueId, mosqueData } = useSessionStore();
  const { items, meta, loading, error, retry } = useAssetsInventory(activeMosqueId);
  const currentYear = getWibCurrentYear();

  const summary = useMemo(
    () => computeAssetDashboardSummary(items, currentYear),
    [items, currentYear],
  );

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="cards" label="Memuat ringkasan SIMANSET+..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Ringkasan SIMANSET+" description={error} onRetry={retry} />;
  }

  const stickerPct =
    summary.totalPositions > 0
      ? Math.round((summary.stickerVerifiedCount / summary.totalPositions) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan SIMANSET+"
        subtitle="Sistem Manajemen Aset Masjid terintegrasi satu pintu — real-time dengan Web Publik Masjid."
        badge="9 Kelompok Aset"
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/aset/stiker-barcode" className={buttonClassName({ variant: "outline" })}>
              <Barcode className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Stiker Barcode</span>
            </Link>
            <Link to="/aset/inventaris?tambah=1" className={buttonClassName({ variant: "primary" })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Aset</span>
            </Link>
          </div>
        }
      />

      {/* Brand Crest Banner SIMANSET+ */}
      <BlurFade delay={0.02}>
        <section className="noor-emerald-banner relative overflow-hidden rounded-2xl px-5 py-5 sm:px-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-[#D9B45B]/25 via-[#D9B45B] to-[#D9B45B]/25"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <SimansetLogo variant="on-dark" className="h-16 w-auto sm:h-20" />
              <div className="space-y-1">
                <p className="text-xs font-bold tracking-wider text-[#F2D27A] uppercase">
                  {mosqueData.config.name}
                </p>
                <p className="text-sm font-medium text-[#DCE9E1]">
                  Terakhir diperbarui:{" "}
                  <span className="font-mono text-xs font-semibold text-[#FAF6EE]">
                    {meta.updatedAt ? formatWibDateTime(meta.updatedAt) : "Belum ada catatan"}
                  </span>
                </p>
                {meta.lastAuditAt ? (
                  <p className="text-xs text-[#DCE9E1]/85">
                    Opname berkala terakhir: {formatWibDateTime(meta.lastAuditAt)}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#D9B45B]/45 bg-[#12503B] px-3 py-1 text-xs font-bold text-[#F6DF96]">
                Sinkron Web Publik Otomatis
              </span>
            </div>
          </div>
        </section>
      </BlurFade>

      {summary.totalPositions === 0 && summary.disposedPositions === 0 ? (
        <EmptyState
          title="Belum ada aset tercatat di SIMANSET+"
          description="Basis data aset bersih dari data contoh. Mulai catat aset fisik masjid untuk menghasilkan nomor aset 8 digit, penyusutan otomatis, dan stiker barcode."
          actionLabel="Input Aset Pertama"
          onAction={() => navigate("/aset/inventaris?tambah=1")}
        />
      ) : null}

      {/* 4 KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="noor-card p-5">
          <p className="text-xs font-bold tracking-wider text-on-surface-variant uppercase">
            Pos Inventaris Aktif
          </p>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-primary">
            <AnimatedNumber value={summary.totalPositions} format={(v) => `${Math.round(v)} Pos`} />
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">
            {summary.disposedPositions > 0
              ? `${summary.disposedPositions} pos di arsip penghapusan`
              : "Semua pos aktif terdata"}
          </p>
        </div>

        <div className="noor-card p-5">
          <p className="text-xs font-bold tracking-wider text-on-surface-variant uppercase">
            Total Unit Fisik
          </p>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-on-surface">
            <AnimatedNumber value={summary.totalUnits} format={(v) => `${Math.round(v)} Unit`} />
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">Akumulasi seluruh 9 kelompok aset</p>
        </div>

        <div className="noor-card p-5">
          <p className="text-xs font-bold tracking-wider text-on-surface-variant uppercase">
            Total Nilai Perolehan
          </p>
          <p className="tabular-nums mt-2 font-mono text-xl font-bold text-on-surface sm:text-2xl">
            <AnimatedNumber value={summary.totalAcquisitionValue} format={formatRupiah} />
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">Harga awal saat pengadaan</p>
        </div>

        <div className="rounded-2xl border border-[#D9B45B]/55 bg-[#0B3B2B] p-5 text-[#FAF6EE] shadow-sm">
          <p className="text-xs font-bold tracking-wider text-[#F2D27A] uppercase">
            Nilai Buku ({currentYear})
          </p>
          <p className="tabular-nums mt-2 font-mono text-xl font-bold text-[#FAF6EE] sm:text-2xl">
            <AnimatedNumber value={summary.totalBookValue} format={formatRupiah} />
          </p>
          <p className="mt-1 text-xs text-[#DCE9E1]">Setelah penyusutan garis lurus (tayang di Web Publik)</p>
        </div>
      </div>

      {/* 9 Asset Group Summary Grid */}
      <SectionCard
        title="Summary 9 Kelompok Aset"
        description="Klik salah satu kelompok aset untuk melihat atau menambah inventaris pada kelompok tersebut."
        icon={Boxes}
        action={
          <Link to="/aset/ekspor" className={buttonClassName({ variant: "secondary" })}>
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor Laporan</span>
          </Link>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summary.groupSummaries.map((grp) => {
            const metaGrp = getAssetGroupByCode(grp.groupCode);
            return (
              <Link
                key={grp.groupCode}
                to={`/aset/inventaris?kelompok=${grp.groupCode}`}
                className="group flex flex-col justify-between gap-3 rounded-xl border border-outline/20 bg-surface-container/45 p-4 transition-all hover:-translate-y-0.5 hover:border-primary/45 hover:bg-surface-container/80 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/20 bg-secondary-container text-primary transition-colors group-hover:bg-primary group-hover:text-on-primary">
                      <AssetGroupIcon iconKey={metaGrp.iconKey} />
                    </span>
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-primary">
                        KODE {grp.groupCode}
                      </span>
                      <h3 className="text-sm font-bold leading-snug text-on-surface">
                        {metaGrp.name}
                      </h3>
                    </div>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </div>

                <div className="flex items-baseline justify-between gap-2 border-t border-outline/15 pt-2.5">
                  <span className="tabular-nums font-mono text-lg font-extrabold text-primary">
                    {grp.totalUnits} UNIT
                  </span>
                  <span className="tabular-nums font-mono text-xs font-semibold text-on-surface-variant">
                    {grp.totalPositions} Pos · {formatRupiah(grp.totalBookValue)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </SectionCard>

      {/* Bottom 2-Column Insights: Verifikasi Barcode & Kondisi 3P */}
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Verifikasi Stiker Barcode"
          description="Pastikan seluruh aset fisik sudah ditempeli stiker barcode Code 128."
          icon={ClipboardCheck}
          action={
            <Link to="/aset/stiker-barcode" className={buttonClassName({ variant: "outline" })}>
              Kelola Stiker
            </Link>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm font-bold">
              <span className="text-on-surface">Progres Penempelan Stiker</span>
              <span className="tabular-nums font-mono text-primary">
                {summary.stickerVerifiedCount} / {summary.totalPositions} Pos ({stickerPct}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-surface-container-high">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${stickerPct}%` }}
              />
            </div>
            {summary.stickerPendingCount > 0 ? (
              <StatusBanner
                kind="info"
                message={`Masih ada ${summary.stickerPendingCount} pos aset yang belum ditandai terpasang stiker barcode.`}
              />
            ) : summary.totalPositions > 0 ? (
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Seluruh pos aset aktif sudah terverifikasi stiker fisiknya.</span>
              </div>
            ) : null}
          </div>
        </SectionCard>

        <SectionCard
          title="Kondisi Aset & Antrean 3P"
          description="Pemantauan kebutuhan Perawatan, Perbaikan, dan Penghapusan aset."
          icon={Wrench}
          action={
            <Link to="/aset/tindakan-3p" className={buttonClassName({ variant: "outline" })}>
              Buka Modul 3P
            </Link>
          }
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ASSET_CONDITIONS.map((c) => (
              <div
                key={c.code}
                className="rounded-xl border border-outline/20 bg-surface-container/50 px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <Badge tone={c.badgeTone}>{c.shortLabel}</Badge>
                </div>
                <p className="tabular-nums mt-1.5 font-mono text-lg font-bold text-on-surface">
                  {summary.conditionCounts[c.code] ?? 0} Pos
                </p>
              </div>
            ))}
          </div>

          {summary.priorityActionItems.length > 0 ? (
            <div className="space-y-2 border-t border-outline/15 pt-3">
              <p className="text-xs font-bold text-on-surface-variant uppercase">
                Perlu Perhatian Segera ({summary.priorityActionItems.length} Pos)
              </p>
              <ul className="space-y-1.5">
                {summary.priorityActionItems.slice(0, 3).map((item) => {
                  const metaCond = getConditionMeta(item.condition);
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-outline/15 bg-surface px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-primary">{item.assetNumber}</span>{" "}
                        <span className="font-semibold text-on-surface">{item.name}</span>
                      </div>
                      <Badge tone={metaCond.badgeTone}>{metaCond.recommended3P}</Badge>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </SectionCard>
      </div>
    </div>
  );
}
