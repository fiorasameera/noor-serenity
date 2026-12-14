"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Copy,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { SPECIAL_PROGRAMS_REPORT } from "@/data";
import { CashFlowChart } from "@/components/ui/CashFlowChart";
import { RollingCounter, TypewriterText } from "@/components/motion/KineticText";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { useDrawer } from "@/components/layout/DrawerContext";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { formatIdr } from "@/lib/format";

export function Chapter6Transparency() {
  const [financeTab, setFinanceTab] = useState<"kas" | "khusus">("kas");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { isCalmMode } = useMotionMode();
  const { openFinance, openQris, showToast } = useDrawer();
  const {
    profile,
    financeSummary,
    cashflowPoints,
    ledgerEntries,
    bankAccounts,
    treasurerInfo,
    accountsIsLive,
    assetGroupSummaries,
    totalAssetUnits,
    assetsIsLive,
  } = usePublicSite();

  const recentLedgerActivities = ledgerEntries.slice(0, 5);

  const handleCopyAccount = async (id: string, accountNumber: string) => {
    const clean = accountNumber.replace(/\s+/g, "");
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedId(id);
      showToast(`Nomor rekening ${accountNumber} berhasil disalin.`);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      showToast(`Salin manual nomor rekening: ${accountNumber}`);
    }
  };

  return (
    <section
      id="chapter-6"
      className="relative bg-limestone py-16 text-forest sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="typo-subbab text-forest">
              <span className="typo-bab mb-2.5 block text-gold-ink sm:mb-3">
                06 · Transparansi Kas, Program Khusus, Rekening &amp; Aset
              </span>
              <TypewriterText
                text="Transparansi Amanah Umat"
                cursorColorClass="bg-gold-ink"
              />
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-forest/15 bg-paper px-4 py-2 text-xs font-medium text-forest">
            <ShieldCheck className="h-4 w-4 text-gold-ink" />
            <span>
              {financeSummary.periodLabel} •{" "}
              {financeSummary.isLive ? "Data Live DKM" : "Data Contoh"}
            </span>
          </div>
        </div>

        {/* 4 Rolling Counter KPI Cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-emerald-deep bg-emerald-deep p-4 text-limestone shadow-md sm:rounded-3xl sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-light sm:tracking-[0.16em]">
              Saldo Kas Umum Saat Ini
            </p>
            <p className="typo-num mt-2 text-lg font-bold text-gold-light sm:mt-3 sm:text-2xl xl:text-3xl">
              <RollingCounter
                value={financeSummary.generalCashBalance}
                prefix="Rp"
                format="currency-idr"
              />
            </p>
          </div>

          <div className="rounded-2xl border border-forest/15 bg-paper p-4 text-forest shadow-sm sm:rounded-3xl sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-sage sm:tracking-[0.16em]">
              Nilai Aset Masjid Tercatat
            </p>
            <p className="typo-num mt-2 text-lg font-bold text-forest sm:mt-3 sm:text-2xl xl:text-3xl">
              <RollingCounter
                value={financeSummary.totalAssetValue}
                prefix="Rp"
                format="currency-idr"
              />
            </p>
          </div>

          <div className="rounded-2xl border border-forest/15 bg-paper p-4 text-forest shadow-sm sm:rounded-3xl sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-sage sm:tracking-[0.16em]">
              Pemasukan Bulan Ini
            </p>
            <p className="typo-num mt-2 text-lg font-bold text-forest sm:mt-3 sm:text-2xl xl:text-3xl">
              <RollingCounter
                value={financeSummary.monthlyIncome}
                prefix="Rp"
                format="currency-idr"
              />
            </p>
          </div>

          <div className="rounded-2xl border border-forest/15 bg-paper p-4 text-forest shadow-sm sm:rounded-3xl sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-sage sm:tracking-[0.16em]">
              Pengeluaran Operasional
            </p>
            <p className="typo-num mt-2 text-lg font-bold text-forest sm:mt-3 sm:text-2xl xl:text-3xl">
              <RollingCounter
                value={financeSummary.monthlyExpense}
                prefix="Rp"
                format="currency-idr"
              />
            </p>
          </div>
        </div>

        {/* Interactive Cashflow & Program Khusus Dashboard */}
        <div className="mt-8 rounded-3xl border border-forest/15 bg-paper p-5 shadow-sm sm:mt-10 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-forest/15 pb-6">
            <div>
              <h3 className="typo-panel text-forest">
                Rekapitulasi Keuangan &amp; Program Khusus
              </h3>
            </div>

            <div
              role="tablist"
              aria-label="Filter laporan keuangan"
              className="inline-flex flex-wrap rounded-full border border-forest/15 bg-limestone p-1"
            >
              {[
                { id: "kas", label: "Kas" },
                { id: "khusus", label: "Program Khusus" },
              ].map((t) => {
                const isActive = financeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setFinanceTab(t.id as typeof financeTab)}
                    className={`relative min-h-11 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? "text-limestone"
                        : "text-muted-sage hover:text-forest"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={
                          isCalmMode ? undefined : "chapter6-finance-pill"
                        }
                        className="absolute inset-0 rounded-full bg-forest"
                        transition={
                          isCalmMode
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 380, damping: 32 }
                        }
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {financeTab === "kas" ? (
              <motion.div
                key="kas"
                initial={isCalmMode ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={isCalmMode ? undefined : { opacity: 0, y: -6 }}
                transition={
                  isCalmMode
                    ? { duration: 0 }
                    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                }
                className="mt-8 grid gap-8 lg:grid-cols-12"
              >
              {/* Smooth CashFlow Curve Visualization */}
              <div className="min-w-0 lg:col-span-8">
                <CashFlowChart points={cashflowPoints} />
              </div>

              {/* Recent Activities Panel */}
              <div className="flex flex-col justify-between border-t border-forest/15 pt-6 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
                <div>
                  <h4 className="font-head text-2xl font-semibold text-forest">
                    Aktivitas Terbaru
                  </h4>
                  <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.16em] text-gold-ink">
                    Rincian Transaksi Terkini
                  </p>

                  <ul className="mt-5 divide-y divide-forest/10">
                    {recentLedgerActivities.map((entry) => {
                      const isIncome = entry.type === "Pemasukan";
                      return (
                        <li
                          key={entry.id}
                          className="py-3 first:pt-0 last:pb-0"
                        >
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <span className="truncate font-medium text-muted-sage">
                              {entry.date} • {entry.category}
                            </span>
                            <span
                              className={`tabular-nums-strict font-mono-tech shrink-0 font-semibold ${
                                isIncome
                                  ? "text-emerald-accent"
                                  : "text-gold-ink"
                              }`}
                            >
                              {isIncome ? "+" : "-"}
                              {formatIdr(entry.amount)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium leading-snug text-forest">
                            {entry.description}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="mt-5 border-t border-forest/15 pt-3">
                  <button
                    type="button"
                    onClick={() => openFinance("kas")}
                    className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-emerald-accent hover:underline"
                  >
                    <span>Lihat Semua di Buku Kas</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              </motion.div>
            ) : (
              <motion.div
                key="khusus"
                initial={isCalmMode ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={isCalmMode ? undefined : { opacity: 0, y: -6 }}
                transition={
                  isCalmMode
                    ? { duration: 0 }
                    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                }
                className="mt-8 grid divide-y divide-forest/15 border-t border-forest/15 pt-6 lg:grid-cols-3 lg:divide-x lg:divide-y-0"
              >
              {SPECIAL_PROGRAMS_REPORT.map((prog) => {
                const ratio = Math.min(1, prog.collectedAmount / prog.targetAmount);
                const pct = Math.round(ratio * 100);
                return (
                  <div
                    key={prog.id}
                    className="flex flex-col justify-between py-5 first:pt-0 last:pb-0 lg:px-6 lg:py-0 lg:first:pl-0 lg:last:pr-0"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-sand px-3 py-0.5 text-xs font-bold text-gold-ink">
                          {prog.status}
                        </span>
                        <span className="tabular-nums-strict font-mono-tech text-xs font-semibold text-emerald-accent">
                          {pct}% Terpenuhi
                        </span>
                      </div>
                      <h4 className="font-head mt-3 text-xl font-semibold text-forest sm:text-2xl">
                        {prog.name}
                      </h4>
                      <p className="mt-2 text-xs leading-relaxed text-muted-sage">
                        {prog.summary}
                      </p>

                      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-sand">
                        <motion.div
                          initial={isCalmMode ? false : { scaleX: 0 }}
                          animate={{ scaleX: ratio }}
                          transition={
                            isCalmMode
                              ? { duration: 0 }
                              : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }
                          }
                          className="h-full origin-left rounded-full bg-emerald-accent"
                        />
                      </div>

                      <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs font-medium text-forest">
                        <span className="tabular-nums-strict">
                          Terkumpul: {formatIdr(prog.collectedAmount)}
                        </span>
                        <span className="tabular-nums-strict">
                          Target: {formatIdr(prog.targetAmount)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 border-t border-forest/15 pt-4">
                      <p className="tabular-nums-strict text-xs font-semibold uppercase tracking-wider text-gold-ink">
                        Realisasi Pengeluaran ({formatIdr(prog.spentAmount)})
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {prog.breakdown.map((b) => (
                          <li key={b.item} className="flex justify-between gap-2">
                            <span className="text-muted-sage">{b.item}</span>
                            <span className="tabular-nums-strict font-mono-tech shrink-0 font-semibold text-forest">
                              {formatIdr(b.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Dual Grid: Official Bank & QRIS Card + Asset Summary */}
        <div className="mt-8 grid gap-6 sm:mt-10 lg:grid-cols-12">
          <div className="relative overflow-hidden rounded-3xl border border-forest/15 bg-paper p-6 text-forest shadow-sm sm:p-7 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="typo-panel text-forest">
                  Salurkan Infak, Zakat &amp; Wakaf
                </h3>
                <p className="mt-1 inline-flex items-center text-xs font-semibold uppercase tracking-[0.16em] text-gold-ink">
                  <span>
                    {accountsIsLive
                      ? "Rekening & QRIS Resmi DKM"
                      : "Rekening & QRIS Masjid (Data Contoh)"}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={openQris}
                className="cta-sheen inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-xs font-bold text-limestone shadow-sm transition-[background-color,transform] duration-200 hover:bg-obsidian active:scale-[0.97]"
              >
                <QrCode className="h-4 w-4 text-gold-light" />
                <span>Tampilkan QRIS Resmi</span>
              </button>
            </div>

            <div className="mt-6 grid divide-y divide-forest/15 border-t border-forest/15 pt-5 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              {bankAccounts.map((acc) => {
                const isCopied = copiedId === acc.id;
                return (
                  <div
                    key={acc.id}
                    className="py-4 first:pt-0 last:pb-0 sm:px-5 sm:py-0 sm:first:pl-0 sm:last:pr-0"
                  >
                    <p className="text-xs font-semibold text-gold-ink">
                      {acc.bankName}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="tabular-nums-strict font-mono-tech text-lg font-semibold text-forest sm:text-xl">
                        {acc.accountNumber}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCopyAccount(acc.id, acc.accountNumber)}
                        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-forest/20 bg-limestone px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:border-gold-ink hover:bg-forest hover:text-limestone"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-forest">
                      a.n. {acc.accountHolder}
                    </p>
                    <p className="mt-1 text-xs text-muted-sage">{acc.purpose}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-forest/15 pt-4 text-xs">
              <p className="text-muted-sage">
                Konfirmasi Bendahara:{" "}
                <strong className="text-forest">{treasurerInfo.name}</strong>
              </p>
              <a
                href={`https://wa.me/${treasurerInfo.whatsapp}?text=${encodeURIComponent(
                  `Assalamu'alaikum Bendahara ${profile.name}, saya ingin mengonfirmasi transfer infak/donasi.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-emerald-accent hover:underline"
              >
                <span>Konfirmasi via WhatsApp</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Laporan Aset Masjid SIMANSET+ Preview */}
          <div className="flex flex-col justify-between rounded-3xl border border-forest/15 bg-paper p-6 text-forest shadow-sm sm:p-7 lg:col-span-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="typo-panel text-forest">
                  Rekap Aset SIMANSET+
                </h3>
                <span className="tabular-nums-strict font-mono-tech rounded-full bg-sand px-3 py-0.5 text-xs font-bold text-forest">
                  {totalAssetUnits} Unit
                </span>
              </div>
              <p className="mt-1 inline-flex items-center text-xs font-semibold uppercase tracking-[0.16em] text-gold-ink">
                <span>
                  {assetsIsLive
                    ? "Data Live SIMANSET+ DKM"
                    : "Belum ada aset terdata di SIMANSET+"}
                </span>
              </p>
              <p className="typo-isi mt-2 text-muted-sage">
                Ringkasan 9 kelompok aset wakaf dan inventaris operasional tercatat oleh Bidang
                Sarana &amp; Prasarana.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2 border-y border-forest/15 py-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {assetGroupSummaries.map((grp) => (
                  <div
                    key={grp.groupCode}
                    className="flex items-center justify-between gap-2 rounded-xl border border-forest/10 bg-limestone/70 px-3 py-2"
                  >
                    <p className="min-w-0 truncate text-xs font-semibold text-forest">
                      <span className="font-mono-tech mr-1 text-gold-ink">{grp.groupCode}</span>
                      {grp.shortName}
                    </p>
                    <p className="tabular-nums-strict font-mono-tech shrink-0 text-xs font-bold text-emerald-accent">
                      {grp.totalUnits} Unit
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => openFinance("aset")}
              className="cta-sheen mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-3 text-xs font-bold text-limestone transition-[background-color,transform] duration-200 hover:bg-obsidian active:scale-[0.97]"
            >
              <span>Lihat Laporan Inventaris Aset Lengkap</span>
              <ArrowUpRight className="h-4 w-4 text-gold-light" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
