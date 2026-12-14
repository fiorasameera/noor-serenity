"use client";

import React, { useState } from "react";
import { FileSpreadsheet, PackageCheck, Search, X } from "lucide-react";
import { SIMANSET_ASSET_GROUPS } from "@/data";
import { useDrawer } from "@/components/layout/DrawerContext";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { formatIdr } from "@/lib/format";
import { ModalShell } from "./ModalShell";

export function FinanceAssetsDrawer() {
  const { activeOverlay, closeAll } = useDrawer();
  if (activeOverlay?.type !== "finance") return null;

  return (
    <FinanceAssetsDrawerInner
      key={activeOverlay.tab}
      initialTab={activeOverlay.tab}
      onClose={closeAll}
    />
  );
}

function FinanceAssetsDrawerInner({
  initialTab,
  onClose,
}: {
  initialTab: "kas" | "aset";
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"kas" | "aset">(initialTab);
  const [ledgerFilter, setLedgerFilter] = useState<"Semua" | "Pemasukan" | "Pengeluaran">(
    "Semua"
  );
  const [assetFilter, setAssetFilter] = useState<string>("Semua");
  const [assetSearch, setAssetSearch] = useState<string>("");
  const { ledgerEntries, assets, profile } = usePublicSite();

  const filteredLedger =
    ledgerFilter === "Semua"
      ? ledgerEntries
      : ledgerEntries.filter((l) => l.type === ledgerFilter);

  const normalizedSearch = assetSearch.trim().toLowerCase();
  const filteredAssets = assets.filter((a) => {
    if (assetFilter !== "Semua" && a.groupCode !== assetFilter) return false;
    if (!normalizedSearch) return true;
    return (
      a.name.toLowerCase().includes(normalizedSearch) ||
      a.assetNumber.toLowerCase().includes(normalizedSearch) ||
      a.subGroup.toLowerCase().includes(normalizedSearch) ||
      a.location.toLowerCase().includes(normalizedSearch)
    );
  });

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      labelledBy="finance-drawer-title"
      variant="drawer"
      panelClassName="max-w-3xl bg-paper text-forest"
    >
      <div className="sticky top-0 z-10 border-b border-forest/15 bg-paper px-6 py-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="typo-bab text-gold-ink">
              Audit Terbuka {profile.name}
            </p>
            <h2
              id="finance-drawer-title"
              className="typo-panel mt-1 text-forest"
            >
              {tab === "kas" ? "Buku Kas & Transaksi Terkini" : "Inventaris & Aset Masjid"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup laporan"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-forest/20 text-forest hover:border-gold-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Jenis laporan transparansi"
          className="mt-4 inline-flex rounded-full border border-forest/15 bg-limestone p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "kas"}
            onClick={() => setTab("kas")}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "kas" ? "bg-forest text-limestone" : "text-muted-sage hover:text-forest"
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Buku Kas</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "aset"}
            onClick={() => setTab("aset")}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "aset" ? "bg-forest text-limestone" : "text-muted-sage hover:text-forest"
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            <span>Laporan Aset</span>
          </button>
        </div>
      </div>

      <div className="p-6">
        {tab === "kas" ? (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              {(["Semua", "Pemasukan", "Pengeluaran"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setLedgerFilter(f)}
                  className={`min-h-11 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    ledgerFilter === f
                      ? "bg-forest text-limestone"
                      : "border border-forest/15 bg-limestone text-forest hover:border-gold-ink"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {filteredLedger.length === 0 ? (
              <div className="rounded-2xl border border-forest/15 bg-limestone p-8 text-center">
                <p className="text-sm text-muted-sage">
                  Tidak ada catatan transaksi untuk filter ini.
                </p>
                <button
                  type="button"
                  onClick={() => setLedgerFilter("Semua")}
                  className="mt-3 min-h-11 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-limestone"
                >
                  Tampilkan Semua
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredLedger.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest/15 bg-limestone p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            entry.type === "Pemasukan"
                              ? "bg-emerald-deep/10 text-emerald-deep"
                              : "bg-sand text-gold-ink"
                          }`}
                        >
                          {entry.type}
                        </span>
                        <span className="font-medium text-muted-sage">{entry.date}</span>
                        <span className="font-semibold text-gold-ink">• {entry.category}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-forest">
                        {entry.description}
                      </p>
                    </div>
                    <p
                      className={`tabular-nums-strict font-mono-tech text-sm font-semibold ${
                        entry.type === "Pemasukan" ? "text-emerald-deep" : "text-gold-ink"
                      }`}
                    >
                      {entry.type === "Pemasukan" ? "+" : "-"} {formatIdr(entry.amount)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="mb-4 space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-sage" />
                <input
                  type="search"
                  aria-label="Cari aset masjid"
                  placeholder="Cari nama aset, nomor aset 8 digit, atau lokasi..."
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  className="min-h-11 w-full rounded-full border border-forest/20 bg-limestone pr-4 pl-10 text-xs font-medium text-forest placeholder:text-muted-sage focus:border-gold-ink focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setAssetFilter("Semua")}
                  className={`min-h-10 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                    assetFilter === "Semua"
                      ? "bg-forest text-limestone"
                      : "border border-forest/15 bg-limestone text-forest hover:border-gold-ink"
                  }`}
                >
                  Semua ({assets.length})
                </button>
                {SIMANSET_ASSET_GROUPS.map((grp) => (
                  <button
                    key={grp.code}
                    type="button"
                    onClick={() => setAssetFilter(grp.code)}
                    className={`min-h-10 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      assetFilter === grp.code
                        ? "bg-forest text-limestone"
                        : "border border-forest/15 bg-limestone text-forest hover:border-gold-ink"
                    }`}
                  >
                    {grp.code} • {grp.shortName}
                  </button>
                ))}
              </div>
            </div>

            {assets.length === 0 ? (
              <div className="rounded-2xl border border-forest/15 bg-limestone p-8 text-center">
                <p className="text-sm font-medium text-forest">
                  Inventaris aset masjid sedang dalam proses pendataan melalui SIMANSET+.
                </p>
                <p className="mt-1 text-xs text-muted-sage">
                  Data aset resmi akan tampil otomatis di sini segera setelah dicatat oleh pengurus DKM.
                </p>
              </div>
            ) : filteredAssets.length === 0 ? (
              <div className="rounded-2xl border border-forest/15 bg-limestone p-8 text-center">
                <p className="text-sm text-muted-sage">
                  Tidak ada aset pada filter atau pencarian ini.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAssetFilter("Semua");
                    setAssetSearch("");
                  }}
                  className="mt-3 min-h-11 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-limestone"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAssets.map((ast) => {
                  const isDangerCond = ast.condition === "RUSAK" || ast.condition === "MUSNAH_HILANG";
                  const isWarnCond =
                    ast.condition === "PERLU_PERAWATAN" || ast.condition === "PERLU_PERBAIKAN";
                  return (
                    <div
                      key={ast.id}
                      className="rounded-2xl border border-forest/15 bg-limestone p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tech tabular-nums-strict text-xs font-semibold text-gold-ink">
                          #{ast.assetNumber} • {ast.groupCode} {ast.groupName}
                        </span>
                        <span
                          className={`rounded-full px-3 py-0.5 text-xs font-semibold ring-1 ${
                            isDangerCond
                              ? "bg-danger-bg text-danger-ink ring-danger-border"
                              : isWarnCond
                                ? "bg-sand text-gold-ink ring-gold/40"
                                : "bg-paper text-emerald-deep ring-forest/15"
                          }`}
                        >
                          {ast.conditionLabel} ({ast.conditionPercent}%)
                        </span>
                      </div>
                      <h3 className="font-head mt-1.5 text-lg font-semibold tracking-[-0.015em] text-forest">
                        {ast.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-sage">
                        {ast.subGroup} • Lokasi: <strong className="text-forest">{ast.location}</strong> • {ast.statusLabel}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-forest/10 pt-2 text-xs text-muted-sage">
                        <span className="tabular-nums-strict">
                          Jumlah: <strong className="text-forest">{ast.quantity} {ast.unit}</strong> •
                          Perolehan {ast.acquisitionYear} ({ast.procurementSourceLabel})
                        </span>
                        <span className="font-mono-tech tabular-nums-strict font-semibold text-forest">
                          Nilai Buku/Unit: {formatIdr(ast.bookValuePerUnit)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
}
