import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownLeft, ArrowUpRight, Receipt, WalletCards } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";
import { Button, FormField, inputClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { AnimatedNumber } from "../../components/motion/AnimatedNumber";
import { LoadingState } from "../../components/StateViews";
import {
  computeWeeklySummary,
  extractCustomRange,
  formatIsoShortId,
  resolveLatestActiveWeekOffset,
} from "../../features/finance/financeCalculator";
import {
  saveTransactionAndSyncSummary,
  softDeleteTransactionAndSyncSummary,
} from "../../features/finance/saveTransaction";
import { useFinanceLedger } from "../../hooks/useFinanceLedger";
import { formatRupiah, getWibTodayIso } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { SPRING_SNAPPY } from "../../lib/motionTokens";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";

const ONE_WEEK_MS = 7 * 86_400_000;

const txSchema = z.object({
  type: z.enum(["IN", "OUT"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal transaksi wajib diisi."),
  title: z.string().trim().min(3, "Uraian minimal 3 karakter.").max(120),
  amount: z
    .number({ error: "Nominal wajib diisi angka bulat." })
    .int("Nominal harus bilangan bulat Rupiah.")
    .positive("Nominal harus lebih besar dari Rp 0.")
    .max(5_000_000_000),
});

type TxValues = z.infer<typeof txSchema>;

const TITLE_PRESETS: Record<"IN" | "OUT", string[]> = {
  IN: [
    "Infaq Jumat",
    "Rekap Infaq dan Shodaqoh",
    "Donasi Jamaah",
    "Infaq Kotak Amal",
  ],
  OUT: [
    "Operasional rutin masjid dan lain-lain",
    "Insentif Imam, Muadzin, dan Khotib Jumat",
    "Insentif Marbot",
    "Pembayaran Listrik & Wifi Masjid",
  ],
};

const AMOUNT_PRESETS = [50_000, 100_000, 150_000, 300_000, 500_000];

function formatGroupedDigits(value?: number): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return "";
  return new Intl.NumberFormat("id-ID").format(Math.round(value));
}

export function FinanceInputPage() {
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const { items, closings = [], latestClosing = null, loading } = useFinanceLedger(activeMosqueId);

  const {
    control,
    register,
    setValue,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TxValues>({
    resolver: zodResolver(txSchema),
    defaultValues: {
      type: "IN",
      date: getWibTodayIso(),
      title: "",
      amount: undefined,
    },
  });

  const selectedType = useWatch({ control, name: "type" }) ?? "IN";
  const watchedTitle = useWatch({ control, name: "title" }) ?? "";
  const watchedAmount = useWatch({ control, name: "amount" });
  const [baseNowMs] = useState(() => Date.now());

  const cycleMode = mosqueData?.config.financeDisplay?.cycleMode ?? "FRIDAY_TO_THURSDAY";
  const customRange = extractCustomRange(mosqueData?.config.financeDisplay);
  const liveSummary = useMemo(() => {
    const activeWeekOffset = resolveLatestActiveWeekOffset(items, cycleMode, baseNowMs, customRange);
    return computeWeeklySummary(
      items,
      cycleMode,
      baseNowMs + activeWeekOffset * ONE_WEEK_MS,
      0,
      mosqueData?.financeSummary?.ledgerRev ?? 1,
      closings,
      customRange,
    );
  }, [items, cycleMode, customRange, baseNowMs, mosqueData?.financeSummary?.ledgerRev, closings]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="form" label="Menyiapkan buku kas masjid..." />;
  }

  const summary = items.length > 0 ? liveSummary : mosqueData.financeSummary;
  const recentActive = items.filter((tx) => !tx.deletedAt).slice(0, 6);

  async function onSubmit(values: TxValues) {
    if (!activeMosqueId || !user?.email || !mosqueData) return;
    if (latestClosing && values.date <= latestClosing.cutoffDate) {
      showToast.error(
        `Buku kas hingga ${formatIsoShortId(latestClosing.cutoffDate)} sudah ditutup. Pilih tanggal setelah ${formatIsoShortId(latestClosing.cutoffDate)}.`,
      );
      return;
    }
    try {
      const currentRev = mosqueData.financeSummary?.ledgerRev ?? 1;
      const autoCategory = values.type === "IN" ? "Pemasukan" : "Pengeluaran";
      const showOnWeb = mosqueData.config.financeDisplay?.showOnWeb !== false;
      const { summary: nextSummary, transaction } = await saveTransactionAndSyncSummary(
        activeMosqueId,
        user.email,
        {
          ...values,
          category: autoCategory,
        },
        items,
        cycleMode,
        currentRev,
        closings,
        showOnWeb,
        customRange,
      );

      const userEmail = user.email;
      const snapshotList = [...items, transaction];
      showToast.success(
        `Transaksi "${values.title}" (${formatRupiah(values.amount)}) tersimpan. Saldo menjadi ${formatRupiah(nextSummary.closingBalance)}.`,
        {
          label: "Urungkan",
          onClick: async () => {
            await softDeleteTransactionAndSyncSummary(
              activeMosqueId,
              userEmail,
              transaction,
              snapshotList,
              cycleMode,
              nextSummary.ledgerRev,
              closings,
              showOnWeb,
              customRange,
            );
            showToast.info(`Transaksi "${values.title}" dibatalkan.`);
          },
        },
      );

      reset({
        type: values.type,
        date: values.date,
        title: "",
        amount: undefined,
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan transaksi kas."));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catat Transaksi Kas"
        subtitle="Setiap transaksi yang disimpan langsung memperbarui saldo mingguan dan laporan kas yang tayang di layar TV."
        action={
          <Link
            to="/kas/riwayat"
            className="inline-flex min-h-11 items-center rounded-[10px] border border-outline/35 bg-surface px-4 text-sm font-bold text-on-surface shadow-2xs transition-colors hover:bg-surface-container"
          >
            Lihat Riwayat Mutasi
          </Link>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr] xl:items-start">
        {/* Left: Input Form */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <SectionCard
            title="Formulir Mutasi Kas"
            description="Pilih jenis pemasukan atau pengeluaran, masukkan nominal, lalu simpan."
            icon={WalletCards}
          >
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-on-surface">Jenis Transaksi</legend>
              <LayoutGroup id="tx-type-toggle">
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ["IN", "Pemasukan (Kas Masuk)", ArrowDownLeft],
                      ["OUT", "Pengeluaran (Kas Keluar)", ArrowUpRight],
                    ] as const
                  ).map(([val, label, Icon]) => {
                    const isSelected = selectedType === val;
                    return (
                      <label
                        key={val}
                        className={`relative flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-center text-sm font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
                          isSelected
                            ? val === "IN"
                              ? "border-primary text-on-secondary-container"
                              : "border-error/55 text-on-error-container"
                            : "border-outline/30 bg-surface-container/60 text-on-surface hover:bg-surface-container-high"
                        }`}
                      >
                        {isSelected ? (
                          <motion.span
                            layoutId="tx-type-pill"
                            transition={SPRING_SNAPPY}
                            aria-hidden="true"
                            className={`absolute inset-0 rounded-[11px] ${
                              val === "IN" ? "bg-secondary-container" : "bg-error-container"
                            }`}
                          />
                        ) : null}
                        <input
                          type="radio"
                          value={val}
                          {...register("type")}
                          onChange={() => {
                            setValue("type", val);
                          }}
                          className="sr-only"
                        />
                        <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="relative z-10">{label}</span>
                      </label>
                    );
                  })}
                </div>
              </LayoutGroup>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="tx-date" label="Tanggal Transaksi (WIB)" error={errors.date?.message}>
                <input
                  id="tx-date"
                  type="date"
                  className={`${inputClassName} font-mono tabular-nums`}
                  {...register("date")}
                />
              </FormField>

              <FormField
                id="tx-amount"
                label="Nominal (Rupiah)"
                labelRight={
                  Number.isFinite(watchedAmount) && (watchedAmount ?? 0) > 0 ? (
                    <span className="rounded-[6px] border border-primary/20 bg-secondary-container px-2.5 py-0.5 font-mono text-xs font-bold text-on-secondary-container">
                      {formatRupiah(watchedAmount ?? 0)}
                    </span>
                  ) : null
                }
                error={errors.amount?.message}
              >
                <div>
                  <Controller
                    control={control}
                    name="amount"
                    render={({ field }) => (
                      <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm font-bold text-on-surface-variant">
                          Rp
                        </span>
                        <input
                          id="tx-amount"
                          type="text"
                          inputMode="numeric"
                          value={formatGroupedDigits(field.value)}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, "");
                            if (!digits) {
                              field.onChange(undefined);
                              return;
                            }
                            const num = Number.parseInt(digits, 10);
                            field.onChange(Number.isFinite(num) ? num : undefined);
                          }}
                          onBlur={field.onBlur}
                          placeholder="250.000"
                          aria-invalid={Boolean(errors.amount)}
                          aria-describedby={errors.amount ? "tx-amount-error" : undefined}
                          className={`${inputClassName} pl-11 font-mono text-lg font-bold tabular-nums`}
                        />
                      </div>
                    )}
                  />
                </div>
              </FormField>
            </div>

            <div className="flex flex-wrap gap-2">
              {AMOUNT_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setValue("amount", amt, { shouldValidate: true, shouldDirty: true })}
                  className={`min-h-11 rounded-[10px] border px-3 font-mono text-xs font-bold transition-colors ${
                    watchedAmount === amt
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline/28 bg-surface-container text-on-surface hover:bg-surface-container-high"
                  }`}
                >
                  {formatRupiah(amt)}
                </button>
              ))}
            </div>

            <FormField id="tx-title" label="Uraian / Keterangan Transaksi" error={errors.title?.message}>
              <div>
                <input
                  id="tx-title"
                  type="text"
                  placeholder="Contoh: Infaq Jumat atau Operasional rutin masjid"
                  className={inputClassName}
                  {...register("title")}
                />
                <div className="flex flex-wrap gap-2 pt-2.5">
                  {TITLE_PRESETS[selectedType].map((preset) => {
                    const isSelected = watchedTitle.trim().toLowerCase() === preset.toLowerCase();
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setValue("title", preset, { shouldValidate: true, shouldDirty: true })}
                        className={`min-h-11 rounded-[10px] border px-3.5 text-xs font-bold transition-colors ${
                          isSelected
                            ? "border-primary bg-primary text-on-primary"
                            : "border-outline/28 bg-surface-container text-on-surface hover:bg-surface-container-high"
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            </FormField>

            <div className="flex justify-end pt-1">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan & Menghitung Saldo..." : "Simpan Transaksi Kas"}
              </Button>
            </div>
          </SectionCard>
        </form>

        {/* Right: Sticky Live Balance + Recent Transactions */}
        <div className="space-y-5 xl:sticky xl:top-6">
          {summary ? (
            <div className="space-y-3">
              <div className="noor-emerald-banner rounded-2xl p-5">
                <p className="text-[11px] font-bold tracking-wider text-[#F2D27A] uppercase">
                  Saldo Kas Saat Ini
                </p>
                <p className="tabular-nums mt-1 font-mono text-2xl font-bold whitespace-nowrap text-[#FAF6EE]">
                  <AnimatedNumber value={summary.closingBalance} format={formatRupiah} />
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[#12503B]/90 px-3 py-2">
                    <p className="text-[11px] text-[#DCE9E1]">Pemasukan ({summary.periodLabel})</p>
                    <p className="tabular-nums mt-0.5 font-mono text-sm font-bold text-[#FAF6EE]">
                      + <AnimatedNumber value={summary.totalIncome} format={formatRupiah} />
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#07291D]/85 px-3 py-2">
                    <p className="text-[11px] text-[#DCE9E1]">Pengeluaran ({summary.periodLabel})</p>
                    <p className="tabular-nums mt-0.5 font-mono text-sm font-bold text-[#F2D27A]">
                      - <AnimatedNumber value={summary.totalExpense} format={formatRupiah} />
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {recentActive.length > 0 ? (
            <SectionCard
              title="Transaksi Terakhir Tercatat"
              icon={Receipt}
              action={
                <Link
                  to="/kas/riwayat"
                  className="inline-flex min-h-11 items-center text-xs font-bold text-primary hover:underline"
                >
                  Lihat semua
                </Link>
              }
            >
              <ul className="divide-y divide-outline/15">
                {recentActive.map((tx) => {
                  const isIncome = tx.type === "IN";
                  return (
                    <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-bold ${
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
            </SectionCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
