---
version: alpha
name: Noor Serenity
description: Calm, high-contrast Creamy and Hijau design system for Masjid Royal Campaka 10-foot Android TV signage and the mobile-first DKM Web Portal.
colors:
  primary: "#145A41"
  on-primary: "#FAF6EE"
  primary-hover: "#0E4431"
  primary-container: "#0B3B2B"
  on-primary-container: "#FAF6EE"
  secondary: "#12503B"
  on-secondary: "#F3ECDF"
  secondary-container: "#E3EFE8"
  on-secondary-container: "#1A4D38"
  tertiary: "#D9B45B"
  on-tertiary: "#0B3B2B"
  tertiary-container: "#DFC37C"
  on-tertiary-container: "#11241B"
  neutral: "#FAF6EE"
  surface: "#FFFDF8"
  surface-container: "#F3ECDF"
  surface-container-high: "#EFE6D5"
  on-surface: "#11241B"
  on-surface-variant: "#3B4F43"
  outline: "#7A7262"
  error: "#9E2A2B"
  on-error: "#FAF6EE"
  error-container: "#FBEAE8"
  on-error-container: "#7A1C1D"
  night-canvas: "#070A08"
  on-night-canvas: "#F5EDE0"
  night-dim: "#A69F90"
typography:
  tv-countdown:
    fontFamily: JetBrains Mono
    fontSize: 120px
    fontWeight: 700
    lineHeight: 1.0
    letterSpacing: -0.02em
  tv-clock:
    fontFamily: JetBrains Mono
    fontSize: 64px
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.02em
  tv-display:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.01em
  tv-prayer-time:
    fontFamily: JetBrains Mono
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.1
  tv-body:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: 500
    lineHeight: 1.4
  portal-h1:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.02em
  portal-h2:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.01em
  portal-body:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  portal-mono:
    fontFamily: JetBrains Mono
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
  portal-label:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.01em
rounded:
  none: 0px
  sm: 6px
  md: 10px
  lg: 16px
  xl: 24px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  tv-safe-margin: 48px
components:
  tv-header-band:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    typography: "{typography.tv-display}"
    rounded: "{rounded.none}"
    padding: "{spacing.tv-safe-margin}"
  tv-clock-readout:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    typography: "{typography.tv-clock}"
    padding: "{spacing.sm}"
  tv-hero-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.tv-body}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"
  tv-prayer-slot:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.tv-prayer-time}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  tv-prayer-slot-active:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.tv-prayer-time}"
    rounded: "{rounded.xl}"
    padding: "{spacing.md}"
  tv-iqamah-ring:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.tertiary}"
    typography: "{typography.tv-countdown}"
    rounded: "{rounded.full}"
    padding: "{spacing.xl}"
  tv-khusyuk-screen:
    backgroundColor: "{colors.night-canvas}"
    textColor: "{colors.on-night-canvas}"
    typography: "{typography.tv-display}"
    rounded: "{rounded.none}"
    padding: "{spacing.tv-safe-margin}"
  tv-standby-clock:
    backgroundColor: "{colors.night-canvas}"
    textColor: "{colors.night-dim}"
    typography: "{typography.tv-clock}"
    padding: "{spacing.lg}"
  tv-ticker-bar:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    typography: "{typography.tv-body}"
    rounded: "{rounded.none}"
    padding: "{spacing.md}"
  tv-officer-medallion:
    backgroundColor: "{colors.secondary-container}"
    textColor: "{colors.on-secondary-container}"
    typography: "{typography.tv-body}"
    rounded: "{rounded.full}"
    padding: "{spacing.lg}"
  portal-page-shell:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    typography: "{typography.portal-body}"
    padding: "{spacing.md}"
  portal-header-title:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    typography: "{typography.portal-h1}"
    padding: "{spacing.xs}"
  portal-section-title:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.portal-h2}"
    padding: "{spacing.sm}"
  portal-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.portal-body}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  portal-muted-meta:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.portal-label}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
  portal-table-row-hover:
    backgroundColor: "{colors.surface-container-high}"
    textColor: "{colors.on-surface}"
    typography: "{typography.portal-mono}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  portal-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.portal-body}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 48px
  portal-input-border:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.portal-label}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 44px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
    typography: "{typography.portal-label}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary-container}"
    textColor: "{colors.on-secondary-container}"
    typography: "{typography.portal-label}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 44px
  button-danger:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.portal-label}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: 44px
  badge-highlight:
    backgroundColor: "{colors.tertiary-container}"
    textColor: "{colors.on-tertiary-container}"
    typography: "{typography.portal-label}"
    rounded: "{rounded.sm}"
    padding: "{spacing.xs}"
  alert-error-banner:
    backgroundColor: "{colors.error-container}"
    textColor: "{colors.on-error-container}"
    typography: "{typography.portal-body}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
---

# Noor Serenity Design System

- **Android TV Dial:** `ENERGY 1 / RHYTHM 1 / MOTION 1` (calm 10-foot display, < 1 GB RAM)
- **Web Portal Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 2` (choreographed transitions, `layoutId` shared pills, FLIP list reordering, and tabular number springs via `motion/react`, respecting `prefers-reduced-motion: reduce`)

## Overview

Noor Serenity is the visual language for Digital Signage Masjid (Masjid Royal Campaka, Perumnas Royal Campaka Purwakarta) across two connected surfaces: a 10-foot Android TV display mounted inside the prayer hall and a mobile-first PWA Web Portal used by DKM administrators on smartphones and laptops.

The design draws from sun-warmed limestone mosque walls and deep courtyard foliage: soft creamy parchment surfaces paired with grounded forest emerald bands, punctuated by a single warm brass-gold highlight reserved strictly for the next upcoming prayer and active D-Pad focus. Inside the prayer hall, the screen must never glare like a commercial kiosk or distract worshippers during prayer; on a treasurer's phone, forms and Rupiah ledger tables must stay calm, legible in daylight, and effortless to operate with one thumb.

## Colors

The palette uses three core hues (Deep Mosque Emerald, Warm Creamy Parchment, and Forest Charcoal Ink) plus one deliberate accent (Warm Brass Gold) and a dedicated Obsidian Night surface for khusyuk prayer blackout and burn-in protection.

- **Primary Mosque Emerald (`{colors.primary}` #145A41 and `{colors.primary-container}` #0B3B2B):** Deep Hijau frames the structural anchors of the TV display (the top header band, the bottom prayer rail, and the running-text ticker) and drives primary form submissions in the Web Portal. Cream text (`{colors.on-primary-container}` #FAF6EE) over `#0B3B2B` reaches an 11.63:1 WCAG AAA contrast ratio so elders reading from 15 meters away see crisp letterforms without harsh pure-white halation.
- **Creamy Parchment Canvas (`{colors.neutral}` #FAF6EE and `{colors.surface}` #FFFDF8):** Replaces sterile `#FFFFFF` hospital white with warm ivory paper. The TV Hero Panel and Web Portal workspace sit on creamy surfaces (`#FFFDF8` cards over `#FAF6EE` canvas) so financial summaries, hadith quotes, and Friday officer names feel printed and serene rather than clinical.
- **Soft Mint Sage (`{colors.secondary-container}` #E3EFE8):** Derived directly from the emerald circle motif of `Icon/icon-imam-jumat-m3.png` and `Icon/icon-muadzin-jumat-m3.png`, used for secondary portal actions and Friday officer medallions with dark emerald ink (`#1A4D38`, 8.22:1 AAA).
- **Warm Brass Gold Accent (`{colors.tertiary}` #D9B45B):** Used sparingly at the single focal moment of each screen: highlighting the next upcoming prayer slot on the TV rail, drawing the circular Pre-Iqamah countdown arc, and rendering the high-contrast D-Pad focus outline in local TV admin menus (6.35:1 against deep emerald).
- **Deep Forest Ink (`{colors.on-surface}` #11241B and `{colors.on-surface-variant}` #3B4F43):** Warm-tinted dark emerald charcoal replaces neutral grey. Even muted captions (`#3B4F43` on `#FAF6EE`) maintain 8.17:1 WCAG AAA contrast.
- **Obsidian Night (`{colors.night-canvas}` #070A08):** Activated solely during `PRAYER` blackout and `STANDBY` night hours (`22:30` to `03:00` WIB). Dimmed sandstone cream (`#A69F90`, 7.56:1) shifts gently by +-16px to prevent OLED/LED burn-in without illuminating the darkened prayer hall.

## Typography

Two typefaces carry clear, distinct jobs across both 720p/1080p televisions and handheld browsers:

- **Plus Jakarta Sans:** Used for mosque identity headers, Indonesian prayer names, hadith quotes, Friday officer names, and all Web Portal forms and navigation. Its open counters and balanced x-height remain crisp from 3 to 15 meters on TV while reading naturally in Indonesian prose.
- **JetBrains Mono:** Used exclusively for live digital clocks (`04:31:27`), countdown timers, 7-slot prayer schedules, Rupiah ledger columns, SHA-256 verification prefixes, and 6-digit pairing codes. Tabular numerals ensure the seconds tick and financial columns align vertically without horizontal jitter.

Scale rules for 10-foot TV parity (720p and 1080p scale proportionally via `dp` ratios):
- Live master clock (`{typography.tv-clock}`) stays >= 7% of viewport height and renders in an isolated composable so only the clock text recomposes once per second.
- Pre-Iqamah countdown numerals (`{typography.tv-countdown}`) occupy >= 30% of viewport height so worshippers in the back row can read remaining minutes at a glance.
- Web Portal body copy uses 16px (`{typography.portal-body}`) with 1.55 line height to remain comfortable on mobile screens without forced zooming.

## Layout

Two purpose-built layouts share the same color and typographic grammar:

- **10-Foot Android TV (Locked 16:9 Landscape, 5% Safe Area):** A fixed architectural frame fills 100% of the viewport with `{spacing.tv-safe-margin}` (5% overscan inset on every edge):
  1. **Header Bar:** Left-aligned mosque logo, connection indicator dot, mosque name (`Masjid Royal Campaka`), and address; right-aligned Gregorian and Hijri date readout.
  2. **Middle Split Stage (30% Left Rail + 70% Hero Panel):** Left column stacks the isolated digital clock card (`#0B3B2B` with ticking gold seconds), the next-prayer countdown card with progress bar, and the Special Prayer Times card (`Imsak`, `Terbit / Syuruq`, `Dhuha`); right column renders the creamy `#FFFDF8` Hero Panel cycling smoothly through Hadith/Quotes, Weekly Finance Summary & Transactions, Friday Officers, and locally cached Poster/Video media.
  3. **Bottom Fardhu Prayer Rail:** Five equal columns (`Subuh`, `Zuhur/Jumat`, `Asar`, `Magrib`, `Isya`), with the single next upcoming prayer anchored in deep emerald `#0B3B2B` framed by a Warm Brass Gold `#D9B45B` border and label.
  4. **Footer Ticker:** Continuous 60 fps canvas-translated running text bar on `#0B3B2B` (`withFrameNanos` translation, zero per-frame Compose recomposition).
- **Web Portal DKM (Mobile-First Responsive, Light & Dark Modes):** Designed first for a treasurer or dakwah officer holding a phone with one hand, expanding to a persistent left navigation rail at tablet/desktop widths (`>= 1024px`), with full light parchment and dark obsidian theme parity via `[data-theme="dark"]`. All interactive tap targets meet a minimum `44px` height with at least `8px` spacing (`{spacing.sm}`).

## Elevation & Depth

Depth relies on **tonal surface separation** between Deep Mosque Emerald bands and Creamy Parchment layers rather than heavy drop shadows or frosted glass.

- **TV Surface Hierarchy:** The emerald header, rail, and ticker act as the deep architectural frame (`#0B3B2B`), while the central Hero Panel lifts naturally forward as a bright creamy sheet (`#FFFDF8`) bordered by subtle stone hairline contrast rather than heavy shadow blur (preserving low GPU memory on < 1 GB RAM TV boxes).
- **Web Portal Surface Hierarchy:** The page background sits on warm parchment (`#FAF6EE`). Form sections and weekly finance cards sit on clean ivory (`#FFFDF8`) with a `1px` warm stone border (`#7A7262` at 25% for subtle framing, strengthening to full `#145A41` 2px focus ring on active inputs and keyboard navigation). Interactive table headers and summary footnotes use recessed cream (`#F3ECDF` and `#EFE6D5`).

## Shapes

Corners stay restrained and architectural so cards, inputs, and buttons look distinct at a glance:

- **TV Structural Bands (`{rounded.none}` 0px):** Full-bleed header, prayer rail, and ticker span edge-to-edge cleanly inside the TV frame.
- **TV Hero & Portal Cards (`{rounded.lg}` 16px):** Softly rounded corners frame posters, finance tables, and form groups without turning containers into pills.
- **Inputs, Nav Items & Buttons (`{rounded.md}` 10px):** Crisp, tactile controls (`height >= 44px` / `48px` for inputs) clearly distinguishable from `6px` status badges (`{rounded.sm}`).
- **Active Prayer Highlight (`{rounded.xl}` 24px) & Medallions (`{rounded.full}`):** Full circles are reserved strictly for the Pre-Iqamah countdown ring and Friday officer icon medallions.

## Components

- **TV Header & Prayer Rail (`tv-header-band`, `tv-prayer-slot`, `tv-prayer-slot-active`):** Deep emerald containers anchor the clock card, active fardhu slot, and ticker; exactly one active prayer slot highlights the next prayer with Warm Brass Gold `#D9B45B` emphasis while `Imsak`, `Terbit`, and `Dhuha` live in the dedicated left-column Special Prayer Times card.
- **TV Phase Screens (`tv-iqamah-ring`, `tv-khusyuk-screen`, `tv-standby-clock`):** State transitions (`PRE_ADHAN`, `ADHAN`, `PRE_IQAMAH`, `PRAYER`, `STANDBY`) crossfade smoothly over 600ms. During `PRAYER` and `STANDBY`, the screen drops to `#070A08` obsidian black with `#F5EDE0` / `#A69F90` cream ink.
- **Portal Navigation & Forms (`portal-page-shell`, `portal-card`, `portal-input`, `button-primary`):** Navigation separates **Form Signage**, **Kas Keuangan**, and **Pengurus & Perangkat** clearly by DKM role. Primary actions (`Simpan Perubahan`, `Catat Transaksi`, `Ekspor Gambar PNG`) use solid `#145A41` Hijau with `#FAF6EE` Cream text; destructive revocations (`Cabut Perangkat`, `Hapus Transaksi`) use `#9E2A2B` Crimson with explicit confirmation dialogs.
- **WhatsApp Finance Report Card (1080x1350 Canvas Export):** Renders directly on Creamy `#FAF6EE` and Ivory `#FFFDF8` cards with a Deep Emerald `#0B3B2B` mosque letterhead, crisp `JetBrains Mono` Rupiah totals, and signature blocks for Ketua DKM and Bendahara.

## Do's and Don'ts

- **Do** preserve the Creamy (`#FAF6EE` / `#FFFDF8`) and Deep Emerald (`#0B3B2B` / `#145A41`) pairing as the core identity across both TV and Web Portal.
- **Do** keep Warm Brass Gold (`#D9B45B`) strictly as a single deliberate accent (next prayer highlight, Iqamah ring, and D-Pad focus ring) so it never loses focal power.
- **Do** verify every interactive element in the TV Admin and Web Portal has a visible >= 3:1 focus ring for D-Pad and keyboard Tab navigation.
- **Do** enforce explicit Empty, Loading, and Error states on every data view in the Web Portal, while keeping the TV player free of error dialogs when offline.
- **Don't** introduce neon gradients, purple-blue AI defaults, glassmorphic blur stacks, or pulsing glow loops that distract worshippers or hurt low-RAM TV GPU budgets.
- **Don't** place pure `#FFFFFF` harsh white backgrounds across full 16:9 TV screens or use low-contrast light-grey text on cream backgrounds.
- **Don't** make every badge, button, and card pill-shaped; keep `10px` radius on controls and reserve `9999px` circles for the countdown ring and officer medallions.
- **Don't** call `System.currentTimeMillis()` in UI components or render moving ticker text through per-frame Compose state recompositions.

## Glosarium Istilah Portal DKM

Gunakan istilah baku berikut di seluruh menu, judul tab, judul halaman, dan label formulir Web Portal:
- **Siaga Malam** (bukan "Mode Tidur" atau "Standby Malam") untuk jadwal redup layar TV malam hari, dengan label penjadwalan **Bangun Lebih Awal Sebelum Subuh** (bukan "Wake-Early").
- **Sholat** dan **Adzan** (bukan variasi "Salat" atau "Pre-Adhan"); gunakan **Menjelang Adzan** untuk jendela sebelum adzan.
- **Mutiara & Hadits** untuk kutipan hadits dan nasihat di layar utama TV.
- **Teks Berjalan** untuk pengumuman ticker di bagian bawah layar TV.
- **Tampil Kas TV** ditempatkan di bawah kategori **Kas Keuangan**.
