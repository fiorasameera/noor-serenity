"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUp,
  ArrowUpRight,
  ClipboardCheck,
  HeartHandshake,
  Mail,
  MapPin,
  Package,
  Phone,
} from "lucide-react";
import {
  BORROWABLE_ASSETS,
  BORROWING_STEPS,
  MOSQUE_MOTTO,
  REGISTRATION_PROGRAMS,
  SOCIAL_ZIS_SERVICES,
} from "@/data";
import {
  RtlCalligraphyReveal,
  TypewriterText,
} from "@/components/motion/KineticText";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { useDrawer } from "@/components/layout/DrawerContext";
import { useLenisScroll } from "@/components/motion/LenisProvider";
import { CHAPTER_ITEMS } from "@/components/layout/ChapterRail";
import { usePublicSite } from "@/components/providers/PublicSiteProvider";
import { InstagramIcon } from "@/components/motion/SocialIcons";

export function Chapter8ServicesFooter() {
  const { activeOverlay, openActionForm, openQris } = useDrawer();
  const { isCalmMode } = useMotionMode();
  const { scrollTo } = useLenisScroll();
  const { profile, contact } = usePublicSite();
  const [showInteractiveMap, setShowInteractiveMap] = useState(false);

  const hideIframeBehindOverlay = activeOverlay !== null;

  return (
    <div id="chapter-8" className="relative bg-limestone text-forest">
      {/* Services, Borrowing, Registration & Map */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
        <div>
          <h2 className="typo-subbab text-forest">
            <span className="typo-bab mb-2.5 block text-gold-ink sm:mb-3">
              08 · Layanan Umat, Peminjaman Aset dan Lokasi
            </span>
            <TypewriterText
              text="Melayani Umat Sepenuh Hati"
              cursorColorClass="bg-gold-ink"
            />
          </h2>
        </div>

        {/* Social & ZIS/Wakaf */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5">
          {SOCIAL_ZIS_SERVICES.map((srv) => (
            <div
              key={srv.id}
              className="flex flex-col justify-between rounded-2xl border border-forest/15 bg-paper p-3.5 text-forest sm:rounded-3xl sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                  <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-bold text-forest sm:px-3 sm:py-1">
                    {srv.tag}
                  </span>
                  <HeartHandshake className="hidden h-5 w-5 shrink-0 text-gold-ink sm:block" />
                </div>
                <h3 className="font-head mt-3 text-base font-semibold leading-snug sm:mt-4 sm:text-2xl lg:text-3xl">
                  {srv.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs text-muted-sage sm:typo-isi sm:mt-3 sm:line-clamp-none">
                  {srv.description}
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-2 pt-2 sm:mt-6 sm:flex-row sm:flex-wrap sm:pt-4">
                <a
                  href={`https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(
                    `Assalamu'alaikum Tim Layanan ${profile.name}, saya membutuhkan informasi terkait ${srv.title}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-forest px-3 py-2 text-center text-xs font-bold text-limestone transition-colors hover:bg-obsidian sm:gap-2 sm:px-5 sm:py-2.5"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>{srv.contactLabel}</span>
                </a>
                {srv.id === "srv-ziswaf" && (
                  <button
                    type="button"
                    onClick={openQris}
                    className="min-h-11 rounded-full border border-forest/25 px-3 py-2 text-xs font-semibold text-forest hover:border-gold-ink sm:px-4 sm:py-2.5"
                  >
                    Bayar via QRIS
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Dual Action Hub */}
        <div className="mt-8 grid gap-8 sm:mt-10 lg:grid-cols-2">
          {/* Peminjaman Aset Masjid */}
          <div className="flex flex-col justify-between rounded-3xl border border-forest/15 bg-paper p-6 sm:p-9">
            <div>
              <h3 className="typo-panel text-forest">
                Peminjaman Aset Masjid
              </h3>
              <p className="mt-1.5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-gold-ink">
                <Package className="h-4 w-4" />
                <span>Fasilitas Sosial Warga</span>
              </p>
              <p className="typo-isi mt-3 text-muted-sage">
                Aset inventaris masjid dapat dipinjam jamaah &amp; warga Royal Campaka untuk
                keperluan pengajian blok, hajatan keluarga, dan kegiatan sosial.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {BORROWABLE_ASSETS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => openActionForm("peminjaman", { assetId: a.id })}
                    className="min-h-11 rounded-full border border-forest/15 bg-limestone px-3.5 py-1.5 text-left text-xs font-medium text-forest transition-colors hover:border-gold-ink hover:bg-sand"
                  >
                    {a.name} • <span className="font-semibold text-gold-ink">{a.availableUnits}</span>
                  </button>
                ))}
              </div>

              <div className="mt-6 grid gap-4 border-t border-forest/10 pt-5 sm:grid-cols-3">
                {BORROWING_STEPS.map((st, idx) => (
                  <motion.div
                    key={st.step}
                    initial={isCalmMode ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={
                      isCalmMode
                        ? { duration: 0 }
                        : {
                            duration: 0.45,
                            delay: idx * 0.07,
                            ease: [0.22, 1, 0.36, 1],
                          }
                    }
                  >
                    <span className="typo-num text-xl font-bold text-gold-ink">
                      {st.step}
                    </span>
                    <p className="mt-1 text-xs font-semibold text-forest">{st.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-sage">
                      {st.detail}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => openActionForm("peminjaman")}
              className="cta-sheen mt-7 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-forest px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-limestone transition-[background-color,transform] duration-200 hover:bg-obsidian active:scale-[0.97]"
            >
              <span>Buka Formulir Peminjaman Aset</span>
              <ArrowUpRight className="h-4 w-4 text-gold-light" />
            </button>
          </div>

          {/* Pendaftaran Kegiatan */}
          <div className="flex flex-col justify-between rounded-3xl border border-forest/15 bg-paper p-6 sm:p-9">
            <div>
              <h3 className="typo-panel text-forest">
                Pendaftaran Kegiatan &amp; Relawan
              </h3>
              <p className="mt-1.5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-gold-ink">
                <ClipboardCheck className="h-4 w-4" />
                <span>Partisipasi Jamaah</span>
              </p>
              <p className="typo-isi mt-3 text-muted-sage">
                Daftarkan putra-putri Anda ke TPA Al Uswah, ikuti kelas upskilling, atau
                bergabung menjadi relawan Rema dan panitia kegiatan masjid.
              </p>

              <div className="mt-6 divide-y divide-forest/10 border-y border-forest/10">
                {REGISTRATION_PROGRAMS.map((prog) => (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() =>
                      openActionForm("pendaftaran", { programId: prog.id })
                    }
                    className="group flex min-h-11 w-full items-center justify-between gap-3 py-4 text-left transition-colors hover:bg-limestone/70"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-forest group-hover:text-emerald-deep">
                        {prog.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-sage">
                        {prog.schedule} • {prog.targetGroup}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-limestone px-3 py-1.5 text-xs font-semibold text-gold-ink ring-1 ring-gold-ink/35">
                      Daftar →
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => openActionForm("pendaftaran")}
              className="cta-sheen mt-7 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-forest bg-gold px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-emerald-deep transition-[background-color,transform] duration-200 hover:bg-gold-light active:scale-[0.97]"
            >
              <span>Buka Formulir Pendaftaran</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Alamat & Peta Lokasi (Flattened layout without nested outer card) */}
        <div className="mt-10 grid items-stretch gap-8 border-t border-forest/15 pt-10 sm:mt-12 sm:pt-12 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <h3 className="typo-panel text-forest">
                {contact.mosqueName}
              </h3>
              <p className="mt-1.5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-gold-ink">
                <MapPin className="h-4 w-4" />
                <span>Alamat &amp; Sekretariat Resmi</span>
              </p>
              <p className="typo-isi mt-3 text-forest">
                {contact.addressLine1}
                <br />
                {contact.addressLine2}
              </p>
              <p className="mt-2 text-xs font-medium text-muted-sage">
                Jam Layanan Sekretariat: {contact.secretariatHours}
              </p>

              <div className="mt-6 space-y-2.5 border-t border-forest/10 pt-5 text-sm">
                <p className="flex items-center gap-2.5 break-words">
                  <Phone className="h-4 w-4 shrink-0 text-gold-ink" />
                  <span>{contact.phoneDisplay} (Telp / WhatsApp)</span>
                </p>
                <p className="flex items-center gap-2.5 break-all">
                  <Mail className="h-4 w-4 shrink-0 text-gold-ink" />
                  <span>{contact.email}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <InstagramIcon className="h-4 w-4 shrink-0 text-gold-ink" />
                  <span>{contact.instagramHandle}</span>
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <a
                href={contact.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-limestone transition-colors hover:bg-obsidian"
              >
                <span>Buka Google Maps</span>
                <ArrowUpRight className="h-4 w-4 text-gold-light" />
              </a>
              <button
                type="button"
                onClick={() => setShowInteractiveMap((prev) => !prev)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/20 bg-limestone px-4 py-2.5 text-xs font-semibold text-forest transition-colors hover:border-gold-ink"
              >
                <span>
                  {showInteractiveMap ? "Tampilkan Peta Sketsa" : "Muat Peta OpenStreetMap"}
                </span>
              </button>
            </div>
          </div>

          <div className="relative z-0 min-h-[300px] overflow-hidden rounded-3xl border border-forest/15 bg-sand lg:col-span-7">
            {showInteractiveMap && !hideIframeBehindOverlay ? (
              <iframe
                title={`Peta Lokasi ${profile.name}`}
                src={contact.mapEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full min-h-[300px] w-full border-0"
              />
            ) : (
              <div className="relative flex h-full min-h-[300px] flex-col justify-between bg-emerald-deep p-6 text-limestone">
                {/* Architectural Vector Map of Campaka, Purwakarta */}
                <svg
                  viewBox="0 0 600 320"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
                >
                  <motion.path
                    d="M0 90 Q 220 75, 600 110"
                    stroke="#C8A253"
                    strokeWidth="2.5"
                    fill="none"
                    initial={isCalmMode ? false : { pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={
                      isCalmMode
                        ? { duration: 0 }
                        : { duration: 0.85, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                  <motion.path
                    d="M110 0 L 185 320"
                    stroke="#E5C77F"
                    strokeWidth="1.5"
                    strokeDasharray="6 6"
                    fill="none"
                    initial={isCalmMode ? false : { pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={
                      isCalmMode
                        ? { duration: 0 }
                        : { duration: 0.75, delay: 0.1, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                  <motion.path
                    d="M360 0 L 320 320"
                    stroke="#C8A253"
                    strokeWidth="2"
                    fill="none"
                    initial={isCalmMode ? false : { pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={
                      isCalmMode
                        ? { duration: 0 }
                        : { duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                  <circle cx="336" cy="155" r="38" stroke="#C8A253" strokeWidth="1" fill="none" />
                  <circle cx="336" cy="155" r="14" fill="#C8A253" fillOpacity="0.25" />
                </svg>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full border border-gold/40 bg-obsidian px-3.5 py-1 text-xs font-semibold text-gold-light">
                    Kec. Campaka • Kab. Purwakarta
                  </span>
                  <span className="tabular-nums-strict font-mono-tech text-xs text-limestone/80">
                    {profile.dmsLabel}
                  </span>
                </div>

                <div className="relative z-10 my-auto flex flex-col items-center py-6 text-center">
                  <motion.div
                    initial={isCalmMode ? false : { opacity: 0, y: -12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.5 }}
                    transition={
                      isCalmMode
                        ? { duration: 0 }
                        : { duration: 0.5, delay: 0.2, ease: [0.22, 1, 0.36, 1] }
                    }
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-gold text-emerald-deep shadow-lg"
                  >
                    <MapPin className="h-6 w-6" />
                  </motion.div>
                  <p className="font-head mt-3 text-2xl font-semibold tracking-[-0.02em] text-limestone">
                    Kawasan Perumahan Royal Campaka
                  </p>
                  <p className="mt-1 text-xs text-limestone/80">
                    {contact.mapLandmarkNote}
                  </p>
                </div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-gold/20 pt-3 text-xs text-limestone/80">
                  <span>Klik “Muat Peta OpenStreetMap” untuk peta jalan interaktif</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 -my-px h-16 w-full bg-gradient-to-b from-limestone to-emerald-deep sm:h-24 lg:h-28"
      />

      {/* Monumental Footer */}
      <footer
        id="main-footer"
        className="relative overflow-hidden bg-emerald-deep pt-16 pb-10 text-limestone"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 border-b border-gold/20 pb-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gold/45 bg-[#FFFDF8] p-1 shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={profile.logoUrl}
                    alt={`Logo ${profile.name}`}
                    width={40}
                    height={40}
                    className="h-full w-full object-contain"
                  />
                </span>
                <div>
                  <p className="font-head text-2xl font-semibold tracking-[-0.02em] text-limestone">
                    {profile.name}
                  </p>
                  <p className="text-xs text-gold-light">{profile.cityLabel} • Jawa Barat</p>
                </div>
              </div>

              <p
                lang="ar"
                dir="rtl"
                className="typo-ar-footer mt-6 text-left text-gold-light"
              >
                <RtlCalligraphyReveal>{MOSQUE_MOTTO.arabic}</RtlCalligraphyReveal>
              </p>
              <p className="font-editorial mt-1 text-lg italic text-limestone/85">
                “{MOSQUE_MOTTO.meaning}”
              </p>
            </div>

            <div className="lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
                Peta 8 Bab Halaman
              </p>
              <div className="mt-4 grid grid-cols-2 gap-1.5 text-xs">
                {CHAPTER_ITEMS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => scrollTo(`#${ch.id}`, { offset: -84 })}
                    className="min-h-11 text-left text-limestone/85 transition-colors hover:text-gold-light"
                  >
                    <span className="typo-num mr-1.5 font-semibold text-gold-light">{ch.num}</span>
                    {ch.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
                Kanal Resmi &amp; Kontak
              </p>
              <div className="mt-4 space-y-1 text-xs">
                <a
                  href={`https://wa.me/${contact.whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-2.5 text-limestone/85 hover:text-gold-light"
                >
                  <Phone className="h-4 w-4 shrink-0 text-gold-light" />
                  <span>WhatsApp: {contact.phoneDisplay}</span>
                </a>
                <a
                  href={`mailto:${contact.email}`}
                  className="flex min-h-11 items-center gap-2.5 break-all text-limestone/85 hover:text-gold-light"
                >
                  <Mail className="h-4 w-4 shrink-0 text-gold-light" />
                  <span>{contact.email}</span>
                </a>
                <a
                  href={contact.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-2.5 text-limestone/85 hover:text-gold-light"
                >
                  <InstagramIcon className="h-4 w-4 shrink-0 text-gold-light" />
                  <span>Instagram: {contact.instagramHandle}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-xs text-limestone/80">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p>
                © 2026 DKM {profile.name} Purwakarta.
              </p>
              <Link
                href="/kebijakan-privasi"
                className="inline-flex min-h-11 items-center font-semibold text-gold-light underline decoration-gold/40 underline-offset-4 hover:text-limestone"
              >
                Kebijakan Privasi
              </Link>
            </div>
            <button
              type="button"
              onClick={() => scrollTo(0)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold/35 px-4 py-2 text-xs font-semibold text-gold-light transition-colors hover:bg-gold hover:text-emerald-deep"
            >
              <span>Kembali ke Atas</span>
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
