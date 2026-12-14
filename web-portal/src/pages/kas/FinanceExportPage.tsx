import { CalendarRange, ChevronLeft, ChevronRight, Download, Loader2, Share2 } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Badge, Button, FormField, inputClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { ErrorState, LoadingState } from "../../components/StateViews";
import { renderFinanceReportPages, type RenderedReportPage } from "../../features/finance/exportReportCanvas";
import {
  clampEndDateForStart,
  computeWeeklySummary,
  countInclusiveDays,
  extractCustomRange,
  filterTransactionsInRange,
  getLastNDaysRangeIso,
  getMaxEndDateIso,
  getPreviousMonthRangeIso,
  isValidIsoDate,
  MAX_CUSTOM_RANGE_DAYS,
  resolveLatestActiveWeekOffset,
  validateCustomDateRange,
} from "../../features/finance/financeCalculator";
import { useFinanceLedger } from "../../hooks/useFinanceLedger";
import { getWibTodayIso } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { CustomDateRange } from "../../types/mosque";

const ONE_WEEK_MS = 7 * 86_400_000;

interface RenderResultState {
  key: string;
  pages: RenderedReportPage[];
  error: string | null;
}

export function FinanceExportPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const { items, closings = [], loading, error, retry } = useFinanceLedger(activeMosqueId);
  const [searchParams, setSearchParams] = useSearchParams();
  const [nowMs] = useState(() => Date.now());

  const financeDisplay = mosqueData?.config.financeDisplay;
  const cycleMode = financeDisplay?.cycleMode ?? "FRIDAY_TO_THURSDAY";
  const customRange = useMemo(() => extractCustomRange(financeDisplay), [financeDisplay]);
  const weeklyAnchorMode = cycleMode === "MONDAY_TO_SUNDAY" ? "MONDAY_TO_SUNDAY" : "FRIDAY_TO_THURSDAY";
  const defaultOffset = resolveLatestActiveWeekOffset(items, cycleMode, nowMs, customRange);

  const isCustomMode = searchParams.has("dari") || searchParams.has("sampai");
  const dariParam = searchParams.get("dari")?.trim() ?? "";
  const sampaiParam = searchParams.get("sampai")?.trim() ?? "";
  const customRangeError = isCustomMode
    ? validateCustomDateRange(dariParam, sampaiParam, MAX_CUSTOM_RANGE_DAYS)
    : null;

  const pekanParam = searchParams.get("pekan");
  const parsedOffset = pekanParam !== null ? Number.parseInt(pekanParam, 10) : defaultOffset;
  const weekOffset = Number.isFinite(parsedOffset) && parsedOffset <= 0 ? parsedOffset : defaultOffset;

  const activeCustomRange = useMemo<CustomDateRange | undefined>(() => {
    if (isCustomMode) {
      return customRangeError === null ? { startDate: dariParam, endDate: sampaiParam } : undefined;
    }
    return cycleMode === "CUSTOM_RANGE" && weekOffset === 0 ? customRange : undefined;
  }, [isCustomMode, customRangeError, dariParam, sampaiParam, cycleMode, weekOffset, customRange]);
  const effectiveCycleMode = activeCustomRange ? "CUSTOM_RANGE" : weeklyAnchorMode;

  const [renderResult, setRenderResult] = useState<RenderResultState>({
    key: "",
    pages: [],
    error: null,
  });

  const targetMs = nowMs + weekOffset * ONE_WEEK_MS;
  const canRender = Boolean(mosqueData && !loading && (!isCustomMode || customRangeError === null));
  const renderKey = canRender
    ? `${activeMosqueId}:${mosqueData?.meta?.syncVersion ?? 0}:${items.length}:${closings.length}:${effectiveCycleMode}:${activeCustomRange?.startDate ?? ""}:${activeCustomRange?.endDate ?? ""}:${weekOffset}`
    : "";

  useEffect(() => {
    if (!mosqueData || loading || !renderKey) return;
    let cancelled = false;

    const summary = computeWeeklySummary(
      items,
      effectiveCycleMode,
      targetMs,
      0,
      mosqueData.financeSummary?.ledgerRev ?? 1,
      closings,
      activeCustomRange,
    );
    const periodRows = filterTransactionsInRange(items, summary.periodStart, summary.periodEnd);

    renderFinanceReportPages({
      mosqueName: mosqueData.config.name,
      mosqueAddress: mosqueData.config.address,
      logoUrl: mosqueData.config.logoUrl,
      summary,
      periodTransactions: periodRows,
      printedAtMs: nowMs,
    })
      .then((rendered) => {
        if (!cancelled) {
          setRenderResult({ key: renderKey, pages: rendered, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRenderResult({
            key: renderKey,
            pages: [],
            error: toFriendlyError(err, "Gagal membuat pratinjau laporan PNG."),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mosqueData, items, closings, loading, effectiveCycleMode, activeCustomRange, targetMs, nowMs, renderKey]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="cards" label="Menyiapkan data laporan kas untuk ekspor PNG..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat buku kas" description={error} onRetry={retry} />;
  }

  const summary = computeWeeklySummary(
    items,
    effectiveCycleMode,
    targetMs,
    0,
    mosqueData.financeSummary?.ledgerRev ?? 1,
    closings,
    activeCustomRange,
  );
  const rendering = Boolean(renderKey) && renderResult.key !== renderKey;
  const pages = customRangeError ? [] : renderResult.pages;
  const customDaysCount =
    isValidIsoDate(dariParam) && isValidIsoDate(sampaiParam) && dariParam <= sampaiParam
      ? countInclusiveDays(dariParam, sampaiParam)
      : null;

  function setWeek(nextOffset: number) {
    const clamped = Math.min(0, nextOffset);
    setSearchParams({ pekan: String(clamped) });
  }

  function switchToCustomMode() {
    const clampedEnd = clampEndDateForStart(summary.periodStart, summary.periodEnd, MAX_CUSTOM_RANGE_DAYS);
    setSearchParams({ dari: summary.periodStart, sampai: clampedEnd });
  }

  function applyCustomPreset(kind: "LAST_7_DAYS" | "THIS_MONTH" | "LAST_MONTH") {
    if (kind === "LAST_7_DAYS") {
      const range = getLastNDaysRangeIso(7, nowMs);
      setSearchParams({ dari: range.startDate, sampai: range.endDate });
      return;
    }
    if (kind === "LAST_MONTH") {
      const range = getPreviousMonthRangeIso(nowMs);
      setSearchParams({ dari: range.startDate, sampai: range.endDate });
      return;
    }
    const todayWib = getWibTodayIso(nowMs);
    setSearchParams({ dari: `${todayWib.slice(0, 8)}01`, sampai: todayWib });
  }

  function onStartDateChange(nextStart: string) {
    if (!isValidIsoDate(nextStart)) {
      setSearchParams({ dari: nextStart, sampai: sampaiParam });
      return;
    }
    const nextEnd = clampEndDateForStart(nextStart, sampaiParam || nextStart, MAX_CUSTOM_RANGE_DAYS);
    setSearchParams({ dari: nextStart, sampai: nextEnd });
  }

  function onEndDateChange(nextEnd: string) {
    setSearchParams({ dari: dariParam, sampai: nextEnd });
  }

  function downloadPage(page: RenderedReportPage) {
    const url = URL.createObjectURL(page.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = page.filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function onShareReport() {
    if (pages.length === 0) return;
    const files = pages.map((p) => new File([p.blob], p.filename, { type: "image/png" }));

    if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare({ files }))) {
      try {
        await navigator.share({
          title: `Laporan Kas ${mosqueData?.config.name ?? "Masjid"}`,
          text: isCustomMode
            ? `Laporan kas ${mosqueData?.config.name ?? "Masjid"} (${summary.periodLabel})`
            : `Laporan kas mingguan ${mosqueData?.config.name ?? "Masjid"} (${summary.periodLabel})`,
          files,
        });
        showToast.success("Laporan berhasil dibagikan.");
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }

    pages.forEach(downloadPage);
    showToast.info("Gambar laporan PNG telah diunduh ke perangkat Anda untuk dikirim via WhatsApp.");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ekspor Laporan Kas PNG"
        subtitle="Pratinjau gambar resolusi tinggi (rasio 4:5) dengan rincian transaksi besar & jelas, siap dibagikan ke grup WhatsApp jamaah."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {rendering ? (
              <span className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] bg-secondary-container px-3 text-xs font-bold text-on-secondary-container">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Merender PNG...</span>
              </span>
            ) : null}
            <Button
              type="button"
              disabled={rendering || pages.length === 0}
              onClick={() => void onShareReport()}
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Bagikan Laporan</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={rendering || pages.length === 0}
              onClick={() => pages.forEach(downloadPage)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh PNG</span>
            </Button>
          </div>
        }
      />

      {renderResult.error ? (
        <ErrorState title="Gagal membuat pratinjau laporan" description={renderResult.error} />
      ) : null}

      <div className={pages.length <= 1 ? "grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start" : "space-y-6"}>
        {/* Top on mobile / Left on desktop: Period & Export Controls */}
        <SectionCard
          title="Pilih Periode Laporan"
          description="Pilih laporan per pekan atau rentang tanggal tertentu (maksimal 31 hari / 1 bulan agar rincian tetap terbaca jelas). Di HP, tombol Bagikan Laporan langsung membuka pilihan WhatsApp."
          icon={CalendarRange}
        >
          <div className="inline-flex rounded-[10px] border border-outline/25 bg-surface-container p-1">
            <button
              type="button"
              onClick={() => setWeek(defaultOffset)}
              className={`min-h-9 rounded-[8px] px-3 text-xs font-bold transition-colors ${
                !isCustomMode
                  ? "bg-primary text-on-primary shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Per Pekan
            </button>
            <button
              type="button"
              onClick={switchToCustomMode}
              className={`min-h-9 rounded-[8px] px-3 text-xs font-bold transition-colors ${
                isCustomMode
                  ? "bg-primary text-on-primary shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Pilih Tanggal
            </button>
          </div>

          <div className="noor-card-muted flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="text-xs font-semibold text-on-surface-variant">Periode aktif</span>
            <span className="font-mono text-sm font-bold text-primary">
              {customRangeError ? "Rentang tanggal belum valid" : summary.periodLabel}
            </span>
          </div>

          {isCustomMode ? (
            <div className="space-y-3 rounded-xl border border-primary/25 bg-secondary-container/35 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField id="export-custom-start" label="Tanggal Mulai">
                  <input
                    id="export-custom-start"
                    type="date"
                    required
                    value={dariParam}
                    onChange={(e) => onStartDateChange(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField id="export-custom-end" label="Tanggal Akhir">
                  <input
                    id="export-custom-end"
                    type="date"
                    required
                    min={isValidIsoDate(dariParam) ? dariParam : undefined}
                    max={isValidIsoDate(dariParam) ? getMaxEndDateIso(dariParam, MAX_CUSTOM_RANGE_DAYS) : undefined}
                    value={sampaiParam}
                    onChange={(e) => onEndDateChange(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
                <span>
                  Durasi:{" "}
                  <strong className="font-mono text-on-surface">
                    {customDaysCount !== null ? `${customDaysCount} / ${MAX_CUSTOM_RANGE_DAYS} hari` : "-"}
                  </strong>
                </span>
                <span>Maksimal {MAX_CUSTOM_RANGE_DAYS} hari (1 bulan)</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-on-surface-variant">Preset cepat:</span>
                <Button type="button" variant="outline" onClick={() => applyCustomPreset("LAST_7_DAYS")} className="text-xs">
                  7 Hari Terakhir
                </Button>
                <Button type="button" variant="outline" onClick={() => applyCustomPreset("THIS_MONTH")} className="text-xs">
                  Bulan Ini
                </Button>
                <Button type="button" variant="outline" onClick={() => applyCustomPreset("LAST_MONTH")} className="text-xs">
                  Bulan Lalu
                </Button>
              </div>

              {customRangeError ? <p className="text-xs font-semibold text-error">{customRangeError}</p> : null}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setWeek(weekOffset - 1)}
                className="flex-1 text-xs sm:flex-none"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Pekan Lalu</span>
              </Button>
              {weekOffset !== 0 ? (
                <Button type="button" variant="secondary" onClick={() => setWeek(0)} className="text-xs">
                  Pekan Ini
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                disabled={weekOffset >= 0}
                onClick={() => setWeek(weekOffset + 1)}
                className="flex-1 text-xs sm:flex-none"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}
        </SectionCard>

        {/* Bottom on mobile / Right on desktop: Rendered PNG Preview */}
        {pages.length === 0 && rendering ? (
          <LoadingState variant="cards" label="Menyiapkan gambar laporan kas..." />
        ) : (
          <div className="space-y-3">
            <div className={pages.length > 1 ? "grid gap-6 lg:grid-cols-2" : ""}>
              {pages.map((page) => (
                <div key={page.pageNumber} className="noor-card space-y-3 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-on-surface">
                        Halaman {page.pageNumber} dari {page.totalPages}
                      </p>
                      <Badge>1080×1350 PNG</Badge>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => downloadPage(page)}
                      className="text-xs"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unduh Hal. {page.pageNumber}</span>
                    </Button>
                  </div>
                  <motion.img
                    key={page.dataUrl.slice(-32)}
                    initial={{ opacity: 0.35 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25 }}
                    src={page.dataUrl}
                    alt={`Pratinjau laporan kas halaman ${page.pageNumber}`}
                    width={1080}
                    height={1350}
                    className="aspect-[4/5] w-full rounded-xl border border-outline/20 object-contain shadow-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
