"use client";

import React from "react";
import { Building2, Shield, Users, X } from "lucide-react";
import { useDrawer } from "@/components/layout/DrawerContext";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { ModalShell } from "./ModalShell";

export function DkmDrawer() {
  const { activeOverlay, closeAll } = useDrawer();
  const { dkmStructure } = usePublicSite();
  const isOpen = activeOverlay?.type === "dkm";

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={closeAll}
      labelledBy="dkm-drawer-title"
      variant="drawer"
      panelClassName="max-w-2xl bg-paper text-forest"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-forest/15 bg-paper px-6 py-5">
        <div>
          <p className="typo-bab text-gold-ink">
            {dkmStructure.period}
          </p>
          <h2
            id="dkm-drawer-title"
            className="typo-panel mt-1 text-forest"
          >
            Bagan Lengkap Pengurus DKM
          </h2>
        </div>
        <button
          type="button"
          onClick={closeAll}
          aria-label="Tutup bagan DKM"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-forest/20 text-forest hover:border-gold-ink hover:bg-limestone"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="space-y-8 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-forest/15 bg-limestone p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-ink">
              <Shield className="h-4 w-4" />
              <span>Pelindung</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm">
              {dkmStructure.protectors.map((p) => (
                <li key={p.name}>
                  <p className="font-semibold text-forest">{p.name}</p>
                  <p className="text-xs text-muted-sage">{p.focus}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-forest/15 bg-limestone p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-ink">
              <Users className="h-4 w-4" />
              <span>Dewan Penasehat</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm">
              {dkmStructure.advisors.map((a) => (
                <li key={a.name}>
                  <p className="font-semibold text-forest">{a.name}</p>
                  <p className="text-xs text-muted-sage">{a.focus}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-gold-ink">
            <Building2 className="h-4 w-4" />
            <span>Pengurus Harian Inti</span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {dkmStructure.coreExecutives.map((exec) => (
              <div
                key={exec.name}
                className="rounded-2xl border border-forest/15 bg-limestone p-4"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-gold-ink">
                  {exec.role}
                </p>
                <p className="font-head mt-1 text-xl font-semibold tracking-[-0.015em] text-forest">
                  {exec.name}
                </p>
                <p className="mt-1 text-xs text-muted-sage">{exec.focus}</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-ink">
            Seksi &amp; Bidang Operasional
          </p>
          <div className="mt-3 space-y-4">
            {dkmStructure.divisions.map((div) => (
              <div
                key={div.id}
                className="rounded-2xl border border-forest/15 bg-limestone p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-head text-xl font-semibold tracking-[-0.015em] text-forest sm:text-2xl">
                    {div.name}
                  </h3>
                  <span className="rounded-full bg-emerald-deep px-3 py-1 text-xs font-semibold text-gold-light">
                    Koord: {div.coordinator}
                  </span>
                </div>
                <p className="typo-isi mt-2 text-muted-sage">
                  {div.mandate}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {div.members.map((m) => (
                    <span
                      key={m}
                      className="rounded-full border border-forest/15 bg-paper px-3 py-1 text-xs font-medium text-forest"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
