import { get, ref } from "firebase/database";
import { Tv } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import {
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
  SwitchControl,
  UnsavedChangesBar,
} from "../../components/FormControls";
import { LoadingState } from "../../components/StateViews";
import {
  clampEndDateForStart,
  computeWeeklySummary,
  countInclusiveDays,
  extractCustomRange,
  getMaxEndDateIso,
  getPreviousMonthRangeIso,
  getWeeklyPeriodRange,
  isValidIsoDate,
  MAX_CUSTOM_RANGE_DAYS,
  validateCustomDateRange,
} from "../../features/finance/financeCalculator";
import { updateFinanceDisplayAndRecalculate } from "../../features/finance/saveTransaction";
import { UnsavedChangesPrompt } from "../../hooks/useUnsavedChangesGuard";
import { getWibTodayIso } from "../../lib/emailKey";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type {
  CustomDateRange,
  CycleMode,
  FinanceClosingRecord,
  FinanceDisplayConfig,
  LedgerTransaction,
} from "../../types/mosque";

const ONE_WEEK_MS = 7 * 86_400_000;

export function FinanceTvSettingsPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const [draft, setDraft] = useState<FinanceDisplayConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [nowMs] = useState(() => Date.now());

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="form" label="Memuat pengaturan penayangan kas di TV..." />;
  }

  const baseConfig: FinanceDisplayConfig = {
    showOnTv: mosqueData.config.financeDisplay?.showOnTv ?? true,
    showOnWeb: mosqueData.config.financeDisplay?.showOnWeb ?? true,
    cycleMode: mosqueData.config.financeDisplay?.cycleMode ?? "FRIDAY_TO_THURSDAY",
    customStartDate: mosqueData.config.financeDisplay?.customStartDate ?? "",
    customEndDate: mosqueData.config.financeDisplay?.customEndDate ?? "",
    chairmanName: mosqueData.config.financeDisplay?.chairmanName,
    treasurerName: mosqueData.config.financeDisplay?.treasurerName,
  };
  const current: FinanceDisplayConfig = draft ?? baseConfig;
  const showOnWeb = current.showOnWeb ?? true;
  const isCustomRange = current.cycleMode === "CUSTOM_RANGE";
  const customStart = current.customStartDate ?? "";
  const customEnd = current.customEndDate ?? "";
  const customRangeError = isCustomRange
    ? validateCustomDateRange(customStart, customEnd, MAX_CUSTOM_RANGE_DAYS)
    : null;
  const customDaysCount =
    isCustomRange && isValidIsoDate(customStart) && isValidIsoDate(customEnd) && customStart <= customEnd
      ? countInclusiveDays(customStart, customEnd)
      : null;
  const activeCustomRange: CustomDateRange | undefined =
    isCustomRange && customRangeError === null
      ? { startDate: customStart, endDate: customEnd }
      : undefined;

  function handleCycleModeChange(nextMode: CycleMode) {
    if (nextMode === "CUSTOM_RANGE") {
      const fallback = getWeeklyPeriodRange("FRIDAY_TO_THURSDAY", nowMs);
      setDraft({
        ...current,
        cycleMode: nextMode,
        customStartDate: isValidIsoDate(current.customStartDate) ? current.customStartDate : fallback.periodStart,
        customEndDate: isValidIsoDate(current.customEndDate) ? current.customEndDate : fallback.periodEnd,
      });
    } else {
      setDraft({ ...current, cycleMode: nextMode });
    }
  }

  function handleCustomStartChange(nextStart: string) {
    const nextEnd = isValidIsoDate(nextStart)
      ? clampEndDateForStart(nextStart, customEnd || nextStart, MAX_CUSTOM_RANGE_DAYS)
      : customEnd;
    setDraft({ ...current, customStartDate: nextStart, customEndDate: nextEnd });
  }

  function applyCustomPreset(kind: "THIS_WEEK" | "LAST_WEEK" | "THIS_MONTH" | "LAST_MONTH") {
    if (kind === "THIS_WEEK") {
      const r = getWeeklyPeriodRange("FRIDAY_TO_THURSDAY", nowMs);
      setDraft({ ...current, cycleMode: "CUSTOM_RANGE", customStartDate: r.periodStart, customEndDate: r.periodEnd });
    } else if (kind === "LAST_WEEK") {
      const r = getWeeklyPeriodRange("FRIDAY_TO_THURSDAY", nowMs - ONE_WEEK_MS);
      setDraft({ ...current, cycleMode: "CUSTOM_RANGE", customStartDate: r.periodStart, customEndDate: r.periodEnd });
    } else if (kind === "LAST_MONTH") {
      const r = getPreviousMonthRangeIso(nowMs);
      setDraft({ ...current, cycleMode: "CUSTOM_RANGE", customStartDate: r.startDate, customEndDate: r.endDate });
    } else {
      const todayWib = getWibTodayIso(nowMs);
      setDraft({
        ...current,
        cycleMode: "CUSTOM_RANGE",
        customStartDate: `${todayWib.slice(0, 8)}01`,
        customEndDate: todayWib,
      });
    }
  }

  async function onSave() {
    if (!activeMosqueId || !mosqueData) return;
    if (customRangeError) {
      showToast.error(customRangeError);
      return;
    }
    setSaving(true);
    try {
      const [ledgerSnap, closingsSnap] = await Promise.all([
        get(ref(db, `financeLedger/${activeMosqueId}`)),
        get(ref(db, `financeClosings/${activeMosqueId}`)).catch(() => null),
      ]);
      const ledgerItems: LedgerTransaction[] = ledgerSnap.exists()
        ? Object.entries(ledgerSnap.val() as Record<string, Omit<LedgerTransaction, "id">>).map(
            ([id, val]) => ({ id, ...val }),
          )
        : [];
      const closingRecords: FinanceClosingRecord[] =
        closingsSnap && closingsSnap.exists()
          ? Object.entries(closingsSnap.val() as Record<string, Omit<FinanceClosingRecord, "id">>).map(
              ([id, val]) => ({ id, ...val }),
            )
          : [];

      await updateFinanceDisplayAndRecalculate(
        activeMosqueId,
        current.showOnTv,
        current.cycleMode,
        ledgerItems,
        mosqueData.financeSummary?.ledgerRev ?? 1,
        {
          chairmanName: mosqueData.config.financeDisplay?.chairmanName,
          treasurerName: mosqueData.config.financeDisplay?.treasurerName,
        },
        closingRecords,
        showOnWeb,
        extractCustomRange(current),
      );
      setDraft(null);
      showToast.success("Pengaturan Tampil Kas TV & Web serta rekap periode berhasil diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan pengaturan Tampil Kas TV."));
    } finally {
      setSaving(false);
    }
  }

  const previewWindow = computeWeeklySummary(
    [],
    activeCustomRange ? "CUSTOM_RANGE" : current.cycleMode === "MONDAY_TO_SUNDAY" ? "MONDAY_TO_SUNDAY" : "FRIDAY_TO_THURSDAY",
    nowMs,
    0,
    1,
    [],
    activeCustomRange,
  );

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={draft !== null} />

      <PageHeader
        title="Tampil Kas TV & Web"
        subtitle="Atur penayangan laporan kas di layar TV dan Web Publik, serta pilih siklus tutup buku mingguan."
        action={
          <Link
            to="/kas/ringkasan"
            className="inline-flex min-h-11 items-center rounded-[10px] border border-outline/35 bg-surface px-4 text-sm font-bold text-on-surface shadow-2xs transition-colors hover:bg-surface-container"
          >
            Lihat Ringkasan Kas
          </Link>
        }
      />

      <SectionCard
        title="Pengaturan Tayang Laporan Kas di TV & Web Publik"
        description="Menyinkronkan tampilan slide kas di Android TV dan ringkasan transparansi kas di Website Publik."
        icon={Tv}
      >
        <SwitchControl
          id="kas-tv-toggle"
          label="Tampilkan Slide Laporan Kas di Layar TV"
          description="Jika dimatikan, slide laporan kas akan dilewati otomatis dari rotasi layar utama TV."
          checked={current.showOnTv}
          onChange={(next) => setDraft({ ...current, showOnTv: next })}
        />

        <SwitchControl
          id="kas-web-toggle"
          label="Tampilkan Ringkasan Kas di Web Publik"
          description="Aktif secara default agar saldo kas, grafik 6 bulan, dan mutasi terbaru di Web Publik otomatis sesuai buku kas."
          checked={showOnWeb}
          onChange={(next) => setDraft({ ...current, showOnWeb: next })}
        />

        <FormField
          id="kas-cycle-mode"
          label="Siklus / Periode Buku Kas TV & Web"
          hint="Jumat-Kamis direkomendasikan untuk laporan rutin mingguan, atau pilih Tanggal Tertentu untuk mengunci rentang tanggal khusus di layar TV."
        >
          <select
            id="kas-cycle-mode"
            value={current.cycleMode}
            onChange={(e) => handleCycleModeChange(e.target.value as CycleMode)}
            className={inputClassName}
          >
            <option value="FRIDAY_TO_THURSDAY">Jumat s.d. Kamis (Rekomendasi DKM)</option>
            <option value="MONDAY_TO_SUNDAY">Senin s.d. Minggu</option>
            <option value="CUSTOM_RANGE">Pilih Tanggal Tertentu (Periode Kustom)</option>
          </select>
        </FormField>

        {isCustomRange ? (
          <div className="space-y-3 rounded-xl border border-primary/25 bg-secondary-container/35 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="kas-custom-start" label="Tanggal Mulai">
                <input
                  id="kas-custom-start"
                  type="date"
                  required
                  value={customStart}
                  onChange={(e) => handleCustomStartChange(e.target.value)}
                  className={inputClassName}
                />
              </FormField>
              <FormField id="kas-custom-end" label="Tanggal Akhir">
                <input
                  id="kas-custom-end"
                  type="date"
                  required
                  min={isValidIsoDate(customStart) ? customStart : undefined}
                  max={isValidIsoDate(customStart) ? getMaxEndDateIso(customStart, MAX_CUSTOM_RANGE_DAYS) : undefined}
                  value={customEnd}
                  onChange={(e) => setDraft({ ...current, customEndDate: e.target.value })}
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
              <span>Maksimal {MAX_CUSTOM_RANGE_DAYS} hari (1 bulan) agar tampilan tidak penuh</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-on-surface-variant">Preset cepat:</span>
              <Button type="button" variant="outline" onClick={() => applyCustomPreset("THIS_WEEK")} className="text-xs">
                Pekan Ini (Jum–Kam)
              </Button>
              <Button type="button" variant="outline" onClick={() => applyCustomPreset("LAST_WEEK")} className="text-xs">
                Pekan Lalu (Jum–Kam)
              </Button>
              <Button type="button" variant="outline" onClick={() => applyCustomPreset("THIS_MONTH")} className="text-xs">
                Bulan Ini
              </Button>
              <Button type="button" variant="outline" onClick={() => applyCustomPreset("LAST_MONTH")} className="text-xs">
                Bulan Lalu
              </Button>
            </div>
            {customRangeError ? (
              <p className="text-xs font-semibold text-error">{customRangeError}</p>
            ) : null}
          </div>
        ) : null}

        <div className="noor-card-muted flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-on-surface-variant">
          <span>
            {isCustomRange
              ? "Rentang tanggal yang akan dikunci di TV & Web: "
              : "Periode pekan aktif untuk siklus ini: "}
            <span className="font-mono font-bold text-primary">{previewWindow.periodLabel}</span>
          </span>
          <span className="font-bold text-on-surface">
            {current.showOnTv ? "Ditayangkan di TV" : "Disembunyikan dari TV"}
          </span>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="button" disabled={saving || Boolean(customRangeError)} onClick={() => void onSave()}>
            {saving ? "Menghitung Ulang & Menyimpan..." : "Simpan Pengaturan Kas TV"}
          </Button>
        </div>
      </SectionCard>

      <UnsavedChangesBar
        dirty={draft !== null}
        busy={saving}
        saveLabel="Simpan Pengaturan Kas TV"
        onDiscard={() => setDraft(null)}
        onSave={() => void onSave()}
      />
    </div>
  );
}
