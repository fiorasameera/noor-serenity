"use client";

import React, { useState } from "react";
import { ArrowUpRight, Clock, Store, X } from "lucide-react";
import { LOCATION_CONTACT, SERAMBI_ROYAL } from "@/data";
import { useDrawer } from "@/components/layout/DrawerContext";
import { ModalShell } from "./ModalShell";

export function SerambiDrawer() {
  const { activeOverlay, closeAll } = useDrawer();
  const [catFilter, setCatFilter] = useState<string>("Semua");

  const isOpen = activeOverlay?.type === "serambi";

  const categories = [
    "Semua",
    "Kuliner Berat",
    "Kopi & Minuman",
    "Produk Sunnah",
    "UMKM & Busana",
  ];

  const tenants =
    catFilter === "Semua"
      ? SERAMBI_ROYAL.tenants
      : SERAMBI_ROYAL.tenants.filter((t) => t.category === catFilter);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={closeAll}
      labelledBy="serambi-drawer-title"
      variant="drawer"
      panelClassName="max-w-2xl bg-paper text-forest"
    >
      <div className="sticky top-0 z-10 border-b border-forest/15 bg-paper px-6 py-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="typo-bab inline-flex items-center gap-1.5 text-gold-ink">
              <Store className="h-3.5 w-3.5" />
              <span>Sentra UMKM &amp; Kuliner Halal</span>
            </p>
            <h2
              id="serambi-drawer-title"
              className="typo-panel mt-1 text-forest"
            >
              Direktori Tenant Serambi Royal
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAll}
            aria-label="Tutup direktori Serambi Royal"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-forest/20 text-forest hover:border-gold-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`min-h-11 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                catFilter === cat
                  ? "bg-forest text-limestone"
                  : "border border-forest/15 bg-limestone text-forest hover:border-gold-ink"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4 p-6">
        {tenants.length === 0 ? (
          <div className="rounded-2xl border border-forest/15 bg-limestone p-8 text-center">
            <p className="text-sm text-muted-sage">
              Belum ada tenant pada kategori ini.
            </p>
            <button
              type="button"
              onClick={() => setCatFilter("Semua")}
              className="mt-3 min-h-11 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-limestone"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          tenants.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-forest/15 bg-limestone p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-sand px-3 py-0.5 text-xs font-bold text-forest">
                  <span className="font-mono-tech tabular-nums-strict">{t.stallCode}</span> •{" "}
                  {t.category}
                </span>
                <span className="text-xs font-semibold tabular-nums-strict text-gold-ink">
                  {t.priceRange}
                </span>
              </div>
              <h3 className="font-head mt-2.5 text-xl font-semibold tracking-[-0.015em] text-forest sm:text-2xl">
                {t.name}
              </h3>
              <p className="typo-isi mt-1 text-muted-sage">{t.specialty}</p>
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-forest">
                <Clock className="h-3.5 w-3.5 text-gold-ink" />
                <span>Buka: {t.hours}</span>
              </p>
            </div>
          ))
        )}

        <div className="rounded-2xl border border-gold/40 bg-emerald-deep p-6 text-limestone">
          <h3 className="font-head text-xl font-semibold tracking-[-0.02em] text-gold-light sm:text-2xl">
            Ingin Membuka Lapak UMKM di Serambi Royal?
          </h3>
          <p className="typo-isi mt-2 text-limestone/85">
            Terbuka bagi warga Royal Campaka &amp; jamaah sekitar dengan komitmen produk 100%
            halal, higienis, dan mendukung ketertiban lingkungan masjid.
          </p>
          <a
            href={`https://wa.me/${LOCATION_CONTACT.whatsappNumber}?text=${encodeURIComponent(
              "Assalamu'alaikum Sekretariat DKM, saya warga ingin menanyakan ketersediaan lapak UMKM di Serambi Royal."
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-bold text-emerald-deep hover:bg-gold-light"
          >
            <span>Daftar Lapak UMKM via WhatsApp</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </ModalShell>
  );
}
