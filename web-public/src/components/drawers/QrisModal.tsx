"use client";

import React, { useState } from "react";
import { ArrowUpRight, Copy, Info, QrCode, X } from "lucide-react";
import { useDrawer } from "@/components/layout/DrawerContext";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { ModalShell } from "./ModalShell";

export function QrisModal() {
  const { activeOverlay, closeAll, showToast } = useDrawer();
  const { bankAccounts, qrisPrimary, qrisBaznas, treasurerInfo, accountsIsLive, profile } =
    usePublicSite();
  const [qrisTab, setQrisTab] = useState<"utama" | "baznas">("utama");
  const isOpen = activeOverlay?.type === "qris";

  const activeQris = qrisTab === "utama" ? qrisPrimary : qrisBaznas;

  const copyNum = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num.replace(/\s+/g, ""));
      showToast(`Nomor rekening ${num} disalin.`);
    } catch {
      showToast(`Rekening: ${num}`);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={closeAll}
      labelledBy="qris-modal-title"
      variant="center"
      panelClassName="max-w-md border border-gold/40 bg-emerald-deep p-6 text-limestone"
    >
      <div className="flex items-center justify-between gap-4 border-b border-gold/20 pb-4">
        <div>
          <p className="typo-bab inline-flex items-center gap-1.5 text-gold-light">
            <QrCode className="h-3.5 w-3.5" />
            <span>Salurkan Infaq, Zakat &amp; Wakaf</span>
          </p>
          <h2 id="qris-modal-title" className="typo-panel mt-1 text-limestone">
            QRIS &amp; Rekening Masjid
          </h2>
        </div>
        <button
          type="button"
          onClick={closeAll}
          aria-label="Tutup modal QRIS"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-gold/30 text-limestone hover:text-gold-light"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 2-tab QRIS Utama vs QRIS BAZNAS */}
      <div
        role="tablist"
        aria-label="Pilih kanal QRIS"
        className="mt-4 grid grid-cols-2 rounded-full border border-gold/25 bg-obsidian p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={qrisTab === "utama"}
          onClick={() => setQrisTab("utama")}
          className={`min-h-10 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            qrisTab === "utama"
              ? "bg-gold text-emerald-deep"
              : "text-limestone/80 hover:text-gold-light"
          }`}
        >
          QRIS Utama (Infaq)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={qrisTab === "baznas"}
          onClick={() => setQrisTab("baznas")}
          className={`min-h-10 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            qrisTab === "baznas"
              ? "bg-gold text-emerald-deep"
              : "text-limestone/80 hover:text-gold-light"
          }`}
        >
          QRIS BAZNAS / UPZ
        </button>
      </div>

      {(!accountsIsLive || !activeQris.imageUrl) && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-gold/30 bg-obsidian px-3.5 py-2.5 text-xs text-limestone/85">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-light" />
          <span>
            <strong>Data Contoh:</strong> Gambar QRIS{" "}
            {qrisTab === "utama" ? "Utama" : "BAZNAS"} belum diunggah melalui Portal Bendahara DKM.
          </span>
        </div>
      )}

      <div className="mt-4 rounded-2xl bg-paper p-5 text-center text-forest shadow-inner">
        <p className="typo-bab text-gold-ink">
          {qrisTab === "utama"
            ? "QRIS Utama — Infak & Operasional"
            : "QRIS BAZNAS — Zakat, Wakaf & Santunan"}
        </p>
        <p className="font-head mt-1 text-xl font-bold tracking-[-0.02em] text-forest">
          {activeQris.merchantName}
        </p>
        <p className="font-mono-tech tabular-nums-strict text-xs text-muted-sage">
          NMID: {activeQris.nmid} • {activeQris.city}
        </p>

        <div className="mx-auto my-4 flex h-44 w-44 items-center justify-center overflow-hidden rounded-xl border-2 border-forest/20 bg-paper p-2">
          {activeQris.imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={activeQris.imageUrl}
              alt={`QRIS Resmi ${activeQris.merchantName}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <svg
              viewBox="0 0 120 120"
              className="h-full w-full"
              role="img"
              aria-label={`Ilustrasi QRIS Prototipe ${activeQris.merchantName}`}
            >
              <rect width="120" height="120" fill="#FAF8F4" />
              <rect x="8" y="8" width="28" height="28" fill="none" stroke="#071E19" strokeWidth="5" />
              <rect x="16" y="16" width="12" height="12" fill="#071E19" />
              <rect x="84" y="8" width="28" height="28" fill="none" stroke="#071E19" strokeWidth="5" />
              <rect x="92" y="16" width="12" height="12" fill="#071E19" />
              <rect x="8" y="84" width="28" height="28" fill="none" stroke="#071E19" strokeWidth="5" />
              <rect x="16" y="92" width="12" height="12" fill="#071E19" />
              <path
                d="M44 10h8v8h-8zM60 10h8v8h-8zM44 26h16v8H44zM68 26h8v8h-8zM10 46h8v8h-8zM26 46h14v8H26zM48 46h24v8H48zM80 46h8v16h-8zM98 46h12v8H98zM10 62h16v8H10zM34 62h8v14h-8zM52 62h16v12H52zM94 62h16v8H94zM44 82h10v8H44zM62 82h16v8H62zM86 82h24v8H86zM44 98h18v12H44zM70 98h12v12H70zM90 98h20v12H90z"
                fill="#071E19"
              />
              <circle cx="60" cy="60" r="7" fill="#C8A253" />
            </svg>
          )}
        </div>

        <p className="text-xs text-muted-sage">
          {activeQris.imageUrl
            ? "Scan melalui dompet digital & m-banking nasional"
            : "Ilustrasi QRIS simulasi • Mendukung dompet digital & m-banking nasional"}
        </p>
      </div>

      <div className="mt-4 space-y-2.5">
        {bankAccounts.map((acc) => (
          <div
            key={acc.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/25 bg-obsidian px-4 py-3 text-xs"
          >
            <div>
              <p className="font-semibold text-gold-light">{acc.bankName}</p>
              <p className="tabular-nums-strict font-mono-tech text-sm font-semibold text-limestone">
                {acc.accountNumber}
              </p>
              <p className="text-[11px] text-limestone/75">a.n. {acc.accountHolder}</p>
            </div>
            <button
              type="button"
              onClick={() => copyNum(acc.accountNumber)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-gold/35 px-3.5 py-1.5 text-xs font-semibold text-gold-light transition-colors hover:bg-gold hover:text-emerald-deep"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Salin</span>
            </button>
          </div>
        ))}
      </div>

      <a
        href={`https://wa.me/${treasurerInfo.whatsapp}?text=${encodeURIComponent(
          `Assalamu'alaikum ${treasurerInfo.name} (${profile.name}), saya telah menyalurkan infak/donasi via QRIS atau transfer bank.`,
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        className="cta-sheen mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-gold px-5 py-3 text-xs font-bold text-emerald-deep transition-colors hover:bg-gold-light"
      >
        <span>Konfirmasi Donasi via WhatsApp Bendahara</span>
        <ArrowUpRight className="h-4 w-4" />
      </a>
    </ModalShell>
  );
}
