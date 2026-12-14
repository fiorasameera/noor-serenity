import { ChevronLeft, ChevronRight, Lock, ReceiptText } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Badge, Button, FormField, inputClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { AnimatedDisclosure } from "../../components/motion/AnimatedDisclosure";
import { AnimatedNumber } from "../../components/motion/AnimatedNumber";
import { BlurFade } from "../../components/motion/PageTransition";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import {
  clampEndDateForStart,
  computeBalanceUpToDate,
  computeWeeklySummary,
  countInclusiveDays,
  extractCustomRange,
  filterTransactionsInRange,
  formatCycleModeLabel,
  formatIsoShortId,
  getLastNDaysRangeIso,
  getMaxEndDateIso,
  getPreviousMonthRangeIso,
  getWeeklyPeriodRange,
  isValidIsoDate,
  MAX_CUSTOM_RANGE_DAYS,
  resolveLatestActiveWeekOffset,
  validateCustomDateRange,
} from "../../features/finance/financeCalculator";
import { createFinanceClosingAndSync } from "../../features/finance/saveTransaction";
import { useFinanceLedger } from "../../hooks/useFinanceLedger";
import { formatRupiah, formatWibDateTime, getWibTodayIso } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { CustomDateRange, CycleMode } from "../../types/mosque";

const ONE_WEEK_MS = 7 * 86_400_000;

function formatSignedDiff(diff: number): string {
  if (diff === 0) return "Sama dengan pekan sebelumnya";
  const prefix = diff > 0 ? "Naik" : "Turun";
  return `${prefix} ${formatRupiah(Math.abs(diff))} dr pekan lalu`;
}

export function FinanceSummaryPage() {
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const { items, closings = [], latestClosing = null, loading, error, retry } = useFinanceLedger(activeMosqueId);
  const [baseNowMs] = useState(() => Date.now());
  const [selectionMode, setSelectionMode] = useState<"WEEKLY" | "CUSTOM">("WEEKLY");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [manualWeekOffset, setManualWeekOffset] = useState<number | null>(null);
  const [confirmClosingOpen, setConfirmClosingOpen] = useState(false);
  const [closingBusy, setClosingBusy] = useState(false);

  const financeDisplay = mosqueData?.config.financeDisplay;
  const cycleMode = financeDisplay?.cycleMode ?? "FRIDAY_TO_THURSDAY";
  const customRange = useMemo(() => extractCustomRange(financeDisplay), [financeDisplay]);
  const weeklyAnchorMode: CycleMode = cycleMode === "MONDAY_TO_SUNDAY" ? "MONDAY_TO_SUNDAY" : "FRIDAY_TO_THURSDAY";
  const defaultWeekOffset = useMemo(
    () => resolveLatestActiveWeekOffset(items, cycleMode, baseNowMs, customRange),
    [items, cycleMode, customRange, baseNowMs],
  );
  const weekOffset = manualWeekOffset ?? defaultWeekOffset;
  const targetMs = baseNowMs + weekOffset * ONE_WEEK_MS;

  const customRangeError =
    selectionMode === "CUSTOM"
      ? validateCustomDateRange(customStart, customEnd, MAX_CUSTOM_RANGE_DAYS)
      : null;

  const activeCustomRange = useMemo<CustomDateRange | undefined>(() => {
    if (selectionMode === "CUSTOM") {
      return customRangeError === null ? { startDate: customStart, endDate: customEnd } : undefined;
    }
    return manualWeekOffset === null ? customRange : undefined;
  }, [selectionMode, customRangeError, customStart, customEnd, manualWeekOffset, customRange]);

  const summary = useMemo(
    () =>
      computeWeeklySummary(
        items,
        activeCustomRange ? "CUSTOM_RANGE" : weeklyAnchorMode,
        targetMs,
        0,
        mosqueData?.financeSummary?.ledgerRev ?? 1,
        closings,
        activeCustomRange,
      ),
    [items, activeCustomRange, weeklyAnchorMode, targetMs, mosqueData?.financeSummary?.ledgerRev, closings],
  );

  const prevSummary = useMemo(
    () => computeWeeklySummary(items, weeklyAnchorMode, targetMs - ONE_WEEK_MS, 0, 1, closings),
    [items, weeklyAnchorMode, targetMs, closings],
  );

  const lastCompletedWeekEnd = useMemo(
    () => getWeeklyPeriodRange(weeklyAnchorMode, baseNowMs - ONE_WEEK_MS).periodEnd,
    [weeklyAnchorMode, baseNowMs],
  );

  const pendingClosingPreview = useMemo(
    () => computeBalanceUpToDate(items, lastCompletedWeekEnd, closings),
    [items, lastCompletedWeekEnd, closings],
  );

  const canCloseLastWeek = !latestClosing || lastCompletedWeekEnd > latestClosing.cutoffDate;

  async function onConfirmCreateClosing() {
    if (!activeMosqueId || !user?.email || !mosqueData) return;
    setClosingBusy(true);
    try {
      const { closing } = await createFinanceClosingAndSync(
        activeMosqueId,
        user.email,
        lastCompletedWeekEnd,
        items,
        closings,
        cycleMode,
        mosqueData.financeSummary?.ledgerRev ?? 1,
        `Tutup buku hingga ${formatIsoShortId(lastCompletedWeekEnd)}`,
        mosqueData.config.financeDisplay?.showOnWeb !== false,
        customRange,
      );
      setConfirmClosingOpen(false);
      showToast.success(
        `Tutup buku s.d. ${formatIsoShortId(closing.cutoffDate)} berhasil (Saldo ${formatRupiah(closing.closingBalance)}).`,
      );
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan tutup buku periodik."));
    } finally {
      setClosingBusy(false);
    }
  }

  const weekRows = useMemo(
    () => filterTransactionsInRange(items, summary.periodStart, summary.periodEnd),
    [items, summary.periodStart, summary.periodEnd],
  );

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="cards" label="Menghitung ringkasan kas mingguan..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat ringkasan kas" description={error} onRetry={retry} />;
  }

  const showOnTv = mosqueData.config.financeDisplay?.showOnTv ?? true;
  const hasPrevWeekActivity =
    selectionMode === "WEEKLY" &&
    (prevSummary.totalIncome > 0 || prevSummary.totalExpense > 0 || prevSummary.openingBalance !== 0);
  const netMutations = summary.totalIncome - summary.totalExpense;
  const customDaysCount =
    selectionMode === "CUSTOM" && isValidIsoDate(customStart) && isValidIsoDate(customEnd) && customStart <= customEnd
      ? countInclusiveDays(customStart, customEnd)
      : null;

  function switchToCustomMode() {
    setSelectionMode("CUSTOM");
    setCustomStart(summary.periodStart);
    setCustomEnd(clampEndDateForStart(summary.periodStart, summary.periodEnd, MAX_CUSTOM_RANGE_DAYS));
  }

  function applyCustomPreset(kind: "LAST_7_DAYS" | "THIS_MONTH" | "LAST_MONTH") {
    if (kind === "LAST_7_DAYS") {
      const range = getLastNDaysRangeIso(7, baseNowMs);
      setCustomStart(range.startDate);
      setCustomEnd(range.endDate);
      return;
    }
    if (kind === "LAST_MONTH") {
      const range = getPreviousMonthRangeIso(baseNowMs);
      setCustomStart(range.startDate);
      setCustomEnd(range.endDate);
      return;
    }
    const todayWib = getWibTodayIso(baseNowMs);
    setCustomStart(`${todayWib.slice(0, 8)}01`);
    setCustomEnd(todayWib);
  }

  function onCustomStartChange(nextStart: string) {
    setCustomStart(nextStart);
    if (isValidIsoDate(nextStart)) {
      setCustomEnd(clampEndDateForStart(nextStart, customEnd || nextStart, MAX_CUSTOM_RANGE_DAYS));
    }
  }

  function jumpToDate(isoDate: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
    const pickedMs = new Date(`${isoDate}T12:00:00+07:00`).getTime();
    const currentStart = getWeeklyPeriodRange(weeklyAnchorMode, baseNowMs).periodStart;
    const pickedStart = getWeeklyPeriodRange(weeklyAnchorMode, pickedMs).periodStart;
    const diffDays = Math.round(
      (new Date(`${pickedStart}T00:00:00Z`).getTime() - new Date(`${currentStart}T00:00:00Z`).getTime()) /
        86_400_000,
    );
    const nextOffset = Math.min(0, Math.round(diffDays / 7));
    setManualWeekOffset(nextOffset);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan Kas Mingguan"
        subtitle={`Siklus ${formatCycleModeLabel(cycleMode, customRange)} | Periode ${summary.periodLabel}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/kas/tampil-tv"
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border px-3.5 text-xs font-bold transition-colors ${
                showOnTv
                  ? "border-primary/35 bg-secondary-container text-on-secondary-container"
                  : "border-outline/35 bg-surface-container text-on-surface-variant"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${showOnTv ? "bg-primary" : "bg-outline"}`}
              />
              <span>{showOnTv ? "Ditayangkan di TV" : "Disembunyikan di TV"}</span>
            </Link>
            <Link
              to={
                selectionMode === "CUSTOM" && customRangeError === null
                  ? `/kas/ekspor?dari=${summary.periodStart}&sampai=${summary.periodEnd}`
                  : `/kas/ekspor?pekan=${weekOffset}`
              }
              className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-4 py-2 text-sm font-bold text-on-primary shadow-xs transition-colors hover:bg-primary-hover"
            >
              {selectionMode === "CUSTOM" ? "Ekspor PNG Periode Ini" : "Ekspor PNG Pekan Ini"}
            </Link>
          </div>
        }
      />

      {/* Week / Date Range Selector Bar */}
      <div className="noor-card space-y-3 px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-on-surface-variant">
              {selectionMode === "CUSTOM" ? "Rentang Tanggal:" : "Rentang Pekan:"}
            </span>
            <span className="font-mono text-sm font-bold text-primary">
              {customRangeError ? "Pilih tanggal valid" : summary.periodLabel}
            </span>
            {selectionMode === "WEEKLY" && weekOffset === 0 ? <Badge tone="success">Pekan Berjalan</Badge> : null}
            {selectionMode === "CUSTOM" && customDaysCount !== null && !customRangeError ? (
              <Badge tone="neutral">{customDaysCount} / {MAX_CUSTOM_RANGE_DAYS} hari</Badge>
            ) : null}
          </div>

          <div className="inline-flex rounded-[10px] border border-outline/25 bg-surface-container p-1">
            <button
              type="button"
              onClick={() => setSelectionMode("WEEKLY")}
              className={`min-h-9 rounded-[8px] px-3 text-xs font-bold transition-colors ${
                selectionMode === "WEEKLY"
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
                selectionMode === "CUSTOM"
                  ? "bg-primary text-on-primary shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Pilih Tanggal
            </button>
          </div>
        </div>

        {selectionMode === "WEEKLY" ? (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="jump-week-date" className="sr-only">
              Loncat ke tanggal
            </label>
            <input
              id="jump-week-date"
              type="date"
              max={getWibTodayIso(baseNowMs)}
              value={summary.periodStart}
              onChange={(e) => jumpToDate(e.target.value)}
              className="min-h-11 rounded-[10px] border border-outline/35 bg-surface px-2.5 font-mono text-xs font-semibold text-on-surface"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setManualWeekOffset(weekOffset - 1)}
              className="text-xs"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Pekan Lalu</span>
            </Button>
            {weekOffset !== 0 ? (
              <Button type="button" variant="secondary" onClick={() => setManualWeekOffset(0)} className="text-xs">
                Pekan Ini
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              disabled={weekOffset >= 0}
              onClick={() => setManualWeekOffset(Math.min(0, weekOffset + 1))}
              className="text-xs"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-primary/25 bg-secondary-container/35 p-3.5">
            <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
              <FormField id="summary-custom-start" label="Tanggal Mulai">
                <input
                  id="summary-custom-start"
                  type="date"
                  required
                  value={customStart}
                  onChange={(e) => onCustomStartChange(e.target.value)}
                  className={inputClassName}
                />
              </FormField>
              <FormField id="summary-custom-end" label="Tanggal Akhir">
                <input
                  id="summary-custom-end"
                  type="date"
                  required
                  min={isValidIsoDate(customStart) ? customStart : undefined}
                  max={isValidIsoDate(customStart) ? getMaxEndDateIso(customStart, MAX_CUSTOM_RANGE_DAYS) : undefined}
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className={inputClassName}
                />
              </FormField>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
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
              <span className="text-xs text-on-surface-variant">
                Maksimal {MAX_CUSTOM_RANGE_DAYS} hari (1 bulan) agar laporan tidak penuh
              </span>
            </div>
            {customRangeError ? <p className="text-xs font-semibold text-error">{customRangeError}</p> : null}
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <BlurFade delay={0} className="noor-card p-5">
          <dt className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">Saldo Awal</dt>
          <dd className="tabular-nums mt-2 font-mono text-lg font-bold whitespace-nowrap text-on-surface xl:text-xl">
            <AnimatedNumber value={summary.openingBalance} format={formatRupiah} />
          </dd>
        </BlurFade>
        <BlurFade delay={0.04} className="rounded-2xl border border-primary/25 bg-secondary-container/80 p-5">
          <dt className="text-xs font-bold tracking-wide text-on-secondary-container uppercase">Pemasukan</dt>
          <dd className="tabular-nums mt-2 font-mono text-lg font-bold whitespace-nowrap text-on-secondary-container xl:text-xl">
            + <AnimatedNumber value={summary.totalIncome} format={formatRupiah} />
          </dd>
          {hasPrevWeekActivity ? (
            <dd className="mt-1 text-xs font-medium text-on-secondary-container">
              {formatSignedDiff(summary.totalIncome - prevSummary.totalIncome)}
            </dd>
          ) : null}
        </BlurFade>
        <BlurFade delay={0.08} className="noor-card-muted p-5">
          <dt className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">Pengeluaran</dt>
          <dd className="tabular-nums mt-2 font-mono text-lg font-bold whitespace-nowrap text-error xl:text-xl">
            - <AnimatedNumber value={summary.totalExpense} format={formatRupiah} />
          </dd>
          {hasPrevWeekActivity ? (
            <dd className="mt-1 text-xs font-medium text-on-surface-variant">
              {formatSignedDiff(summary.totalExpense - prevSummary.totalExpense)}
            </dd>
          ) : null}
        </BlurFade>
        <BlurFade delay={0.12} className="noor-emerald-banner rounded-2xl p-5">
          <dt className="text-xs font-bold tracking-wider text-[#F2D27A] uppercase">Saldo Akhir</dt>
          <dd className="tabular-nums mt-2 font-mono text-xl font-bold whitespace-nowrap text-[#FAF6EE] xl:text-2xl">
            <AnimatedNumber value={summary.closingBalance} format={formatRupiah} />
          </dd>
        </BlurFade>
      </dl>

      <SectionCard
        title={selectionMode === "CUSTOM" ? `Mutasi pada Periode Ini (${weekRows.length})` : `Mutasi pada Pekan Ini (${weekRows.length})`}
        icon={ReceiptText}
      >
        {weekRows.length === 0 ? (
          <EmptyState
            title={selectionMode === "CUSTOM" ? "Belum ada transaksi pada periode ini" : "Belum ada transaksi di pekan ini"}
            description="Jika ada pemasukan kotak amal atau pengeluaran pada rentang ini, catat melalui menu Catat Transaksi."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-outline/20 bg-surface">
            <ul className="divide-y divide-outline/15">
              {weekRows.map((tx) => {
                const isIncome = tx.type === "IN";
                return (
                  <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p
                        className={`truncate font-bold ${
                          isIncome ? "text-primary" : "text-error"
                        }`}
                      >
                        {tx.title}
                      </p>
                      <p className="text-xs text-on-surface-variant">{formatIsoShortId(tx.date)}</p>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 font-mono text-sm font-bold ${
                        isIncome ? "text-primary" : "text-error"
                      }`}
                    >
                      {isIncome ? "+" : "-"} {formatRupiah(tx.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between border-t border-outline/25 bg-surface-container/70 px-4 py-3">
              <span className="text-sm font-bold text-on-surface">Total</span>
              <span
                className={`tabular-nums font-mono text-sm font-bold ${
                  netMutations > 0
                    ? "text-primary"
                    : netMutations < 0
                      ? "text-error"
                      : "text-on-surface"
                }`}
              >
                {netMutations > 0
                  ? `+ ${formatRupiah(netMutations)}`
                  : netMutations < 0
                    ? `- ${formatRupiah(Math.abs(netMutations))}`
                    : formatRupiah(0)}
              </span>
            </div>
          </div>
        )}
      </SectionCard>

      {/* Periodic Book Closing */}
      <section className="noor-card px-5 py-2.5">
        <AnimatedDisclosure
          summary={
            latestClosing
              ? `Tutup Buku Periodik (Terakhir s.d. ${formatIsoShortId(latestClosing.cutoffDate)})`
              : "Tutup Buku Periodik (Kunci Saldo Pekan Lalu)"
          }
          className="text-sm text-on-surface"
        >
          <div className="space-y-4 pb-2">
            <div className="noor-card-muted flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="space-y-1 text-xs">
                <p className="font-bold text-on-surface">
                  Kunci Saldo Akhir hingga {formatIsoShortId(lastCompletedWeekEnd)}
                </p>
                <p className="text-on-surface-variant">
                  Saldo akhir terhitung:{" "}
                  <strong className="tabular-nums font-mono text-primary">
                    {formatRupiah(pendingClosingPreview.closingBalance)}
                  </strong>{" "}
                  ({pendingClosingPreview.transactionCount} transaksi baru sejak tutup buku terakhir).
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={!canCloseLastWeek || closingBusy}
                onClick={() => setConfirmClosingOpen(true)}
                className="text-xs"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {canCloseLastWeek ? `Tutup Buku s.d. ${formatIsoShortId(lastCompletedWeekEnd)}` : "Pekan Lalu Sudah Ditutup"}
                </span>
              </Button>
            </div>

            {closings.length > 0 ? (
              <ul className="divide-y divide-outline/15 overflow-hidden rounded-xl border border-outline/20 bg-surface">
                {closings.slice(0, 6).map((rec) => (
                  <li key={rec.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                    <div>
                      <p className="font-bold text-on-surface">
                        Tutup buku s.d. {formatIsoShortId(rec.cutoffDate)}
                      </p>
                      <p className="text-on-surface-variant">
                        Dicatat oleh {rec.closedBy} pada {formatWibDateTime(rec.closedAt)}
                      </p>
                    </div>
                    <span className="tabular-nums font-mono text-sm font-bold text-primary">
                      {formatRupiah(rec.closingBalance)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </AnimatedDisclosure>
      </section>

      <ConfirmDialog
        open={confirmClosingOpen}
        title="Kunci Saldo Tutup Buku?"
        description={`Saldo kas sebesar ${formatRupiah(pendingClosingPreview.closingBalance)} akan dikunci hingga ${formatIsoShortId(lastCompletedWeekEnd)}. Transaksi pada atau sebelum tanggal tersebut tidak dapat diubah lagi.`}
        confirmLabel="Ya, Kunci Tutup Buku"
        busy={closingBusy}
        onConfirm={() => void onConfirmCreateClosing()}
        onCancel={() => setConfirmClosingOpen(false)}
      />
    </div>
  );
}
