import { ArrowLeft, CalendarClock, ChevronRight, Sparkles, WalletCards } from "lucide-react";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link, useSearchParams } from "react-router";
import { PageHeader } from "../components/FormControls";
import { AnimatedNumber } from "../components/motion/AnimatedNumber";
import { BlurFade } from "../components/motion/PageTransition";
import { EmptyState, LoadingState } from "../components/StateViews";
import { formatRupiah, getWibTodayIso } from "../lib/emailKey";
import { getEffectivePermissions } from "../lib/permissions";
import { getVisibleGroupsForPermissions, type CategoryId } from "../lib/portalNavigation";
import { calculatePrayerPreview, getNextPrayerKey, getWibMinutesNow } from "../lib/prayerPreview";
import { useSessionStore } from "../store/useSessionStore";

const CATEGORY_MEDALLIONS: Partial<Record<string, string>> = {
  signage: "/images/icon-cat-signage-m3.webp",
  kas: "/images/icon-cat-finance-m3.webp",
  administrasi: "/images/icon-cat-admin-m3.webp",
};

interface MenuChoiceItem {
  key: string;
  to: string;
  label: string;
  description: string;
  badgeText?: string;
  medallionUrl?: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

function MenuChoiceGrid({
  ariaLabel,
  heading,
  items,
}: {
  ariaLabel: string;
  heading?: string;
  items: MenuChoiceItem[];
}) {
  return (
    <section aria-label={ariaLabel} className="space-y-3">
      {heading ? (
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
          <h2 className="text-xs font-bold tracking-wider text-primary uppercase">{heading}</h2>
        </div>
      ) : null}
      <div
        className={`grid gap-3 sm:gap-4 md:grid-cols-2 ${
          items.length === 3 ? "lg:grid-cols-3" : ""
        }`.trim()}
      >
        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <BlurFade key={item.key} delay={idx * 0.04} className="h-full">
              <Link
                to={item.to}
                className="noor-card group relative grid h-full grid-cols-[auto_1fr_auto] items-center gap-x-3.5 overflow-hidden p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:bg-surface-container/35 hover:shadow-md sm:grid-cols-[1fr_auto] sm:grid-rows-[auto_1fr] sm:items-start sm:gap-y-4 sm:p-5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-primary/45 via-tertiary/65 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                />
                <div className="flex items-center gap-3">
                  {item.medallionUrl ? (
                    <img
                      src={item.medallionUrl}
                      alt=""
                      width={48}
                      height={48}
                      aria-hidden="true"
                      className="h-11 w-11 shrink-0 rounded-full border border-primary/25 object-cover transition-transform duration-200 group-hover:scale-105 sm:h-12 sm:w-12"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-secondary-container text-primary transition-colors group-hover:bg-primary group-hover:text-on-primary">
                      <Icon className="h-5 w-5" aria-hidden={true} />
                    </div>
                  )}
                  {item.badgeText ? (
                    <span className="hidden rounded-[6px] border border-primary/20 bg-secondary-container/75 px-2 py-0.5 text-[11px] font-bold text-on-secondary-container sm:inline-flex">
                      {item.badgeText}
                    </span>
                  ) : null}
                </div>
                <div className="min-w-0 space-y-1 sm:col-span-2 sm:row-start-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-on-surface sm:text-base">{item.label}</h3>
                  </div>
                  <p className="line-clamp-2 text-xs leading-snug text-on-surface-variant sm:line-clamp-none sm:leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-outline/20 bg-surface-container text-primary transition-all duration-200 group-hover:translate-x-0.5 group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary sm:col-start-2 sm:row-start-1"
                >
                  <ChevronRight className="h-4 w-4" />
                </span>
              </Link>
            </BlurFade>
          );
        })}
      </div>
    </section>
  );
}

function formatRemainingLabel(diffMinutes: number): string {
  if (diffMinutes <= 0) return "Sebentar lagi";
  if (diffMinutes < 60) return `±${diffMinutes} mnt lagi`;
  const hrs = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  return mins === 0 ? `±${hrs} jam lagi` : `±${hrs} j ${mins} mnt`;
}

export function HomePage() {
  const { activeMosqueId, activeRole, activePermissions, mosqueData } = useSessionStore();
  const [searchParams] = useSearchParams();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const cfg = mosqueData?.config;
  const prayerSlots = useMemo(() => {
    if (!cfg) return [];
    return calculatePrayerPreview({
      isoDate: getWibTodayIso(nowMs),
      latitude: cfg.latitude,
      longitude: cfg.longitude,
      elevationM: cfg.elevationM,
      offsets: cfg.prayerOffsets,
    }).filter((s) => s.isFardhu);
  }, [cfg, nowMs]);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="home" label="Memuat menu portal masjid..." />;
  }

  const nowWibMin = getWibMinutesNow(nowMs);
  const nextPrayerKey = getNextPrayerKey(prayerSlots, nowWibMin);
  const nextSlot = prayerSlots.find((s) => s.key === nextPrayerKey) ?? prayerSlots[0];
  const rawDiff = nextSlot ? nextSlot.finalMinutes - nowWibMin : 0;
  const minutesUntilNext = rawDiff > 0 ? rawDiff : rawDiff + 1440;

  const effectivePermissions = getEffectivePermissions(activePermissions, activeRole);
  const categoryGroups = getVisibleGroupsForPermissions(effectivePermissions).filter(
    (g) => g.id !== "overview",
  );
  const selectedParam = searchParams.get("kategori") as CategoryId | null;
  const selectedGroup = categoryGroups.find((g) => g.id === selectedParam) ?? null;

  const canSeeSignageSummary = Boolean(effectivePermissions?.signage);
  const canSeeKasSummary = Boolean(effectivePermissions?.kas);

  const activeQuotesCount = Object.values(mosqueData.quotes ?? {}).filter((q) => q.active).length;
  const activeTextsCount = Object.values(mosqueData.runningTexts ?? {}).filter((t) => t.active).length;
  const fridayImam = mosqueData.fridayOfficers?.imamKhatib?.trim() || "Belum ditetapkan";
  const financeSummary = mosqueData.financeSummary;

  if (selectedGroup) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{ label: "Beranda", to: "/" }, { label: selectedGroup.shortTitle }]}
          title={selectedGroup.shortTitle}
          subtitle={selectedGroup.description}
          action={
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-outline/35 bg-surface px-4 text-sm font-bold text-on-surface shadow-2xs transition-colors hover:bg-surface-container"
            >
              <ArrowLeft className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          }
        />

        <MenuChoiceGrid
          ariaLabel={`Pilih Menu ${selectedGroup.shortTitle}`}
          items={selectedGroup.items.map((item) => ({
            key: item.to,
            to: item.to,
            label: item.label,
            description: item.description,
            icon: item.icon,
          }))}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-7">
      <PageHeader
        breadcrumbs={[{ label: "Beranda" }]}
        title="Beranda"
        subtitle={`Pilih menu pengelolaan atau pantau ringkasan hari ini untuk ${mosqueData.config.name}.`}
      />

      {/* Deep Emerald Identity Banner with Ivory-Framed Logo */}
      <BlurFade delay={0.02}>
        <section
          aria-label="Identitas Masjid Aktif"
          className="noor-emerald-banner relative overflow-hidden rounded-2xl px-4 py-4 sm:px-6 sm:py-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-[#D9B45B]/25 via-[#D9B45B] to-[#D9B45B]/25"
          />
          <img
            src="/images/login-courtyard-hero.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071D15]/95 via-[#0B3B2B]/88 to-[#0B3B2B]/70"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {mosqueData.config.logoUrl ? (
                <img
                  src={mosqueData.config.logoUrl}
                  alt=""
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#D9B45B]/55 bg-[#FFFDF8] object-contain p-1 shadow-xs"
                />
              ) : (
                <img
                  src="/logo-dkm.png"
                  alt=""
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#D9B45B]/55 bg-[#FFFDF8] object-contain p-1 shadow-xs"
                />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-wider text-[#F2D27A] uppercase">
                  Portal Pengurus DKM
                </p>
                <p className="truncate font-display text-lg font-bold leading-snug text-[#FAF6EE] sm:text-xl">
                  {mosqueData.config.name}
                </p>
                {mosqueData.config.address ? (
                  <p className="truncate text-xs text-[#DCE9E1] sm:text-sm">{mosqueData.config.address}</p>
                ) : null}
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-[#D9B45B]/45 bg-[#12503B]/90 px-3 py-1 font-mono text-xs font-semibold text-[#F6DF96]">
              Versi Data #{mosqueData.meta.syncVersion}
            </span>
          </div>
        </section>
      </BlurFade>

      {categoryGroups.length === 0 ? (
        <EmptyState
          title="Belum ada menu yang tersedia"
          description="Akun Anda belum memiliki hak akses ke menu pengelolaan portal."
        />
      ) : (
        <MenuChoiceGrid
          ariaLabel="Pilih Kategori Portal"
          heading="Pilih Menu Pengelolaan"
          items={categoryGroups.map((group) => ({
            key: group.id,
            to: `/?kategori=${group.id}`,
            label: group.shortTitle,
            description: group.description,
            badgeText: `${group.items.length} Menu`,
            medallionUrl: CATEGORY_MEDALLIONS[group.id],
            icon: group.icon,
          }))}
        />
      )}

      {categoryGroups.length > 0 ? (
        <section aria-label="Ringkasan Hari Ini" className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 rounded-full bg-tertiary" aria-hidden="true" />
            <h2 className="text-xs font-bold tracking-wider text-primary uppercase">Ringkasan Hari Ini</h2>
          </div>

          <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {/* Jadwal Sholat Card */}
            <BlurFade delay={0} className="noor-card flex flex-col justify-between gap-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                  <p className="text-xs font-bold text-primary uppercase">Jadwal Sholat Hari Ini</p>
                </div>
                {nextSlot ? (
                  <span className="rounded-[6px] border border-[#D9B45B]/45 bg-tertiary/20 px-2 py-0.5 text-[11px] font-bold text-on-surface">
                    Berikutnya: {nextSlot.key === "zuhur" ? "Zuhur" : nextSlot.label} ({formatRemainingLabel(minutesUntilNext)})
                  </span>
                ) : (
                  <span className="rounded-[6px] bg-surface-container px-2 py-0.5 text-xs font-semibold text-on-surface-variant">
                    {mosqueData.config.myquranCityName || "KAB. PURWAKARTA"}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {prayerSlots.map((slot) => {
                  const isNext = slot.key === nextPrayerKey;
                  return (
                    <div
                      key={slot.key}
                      className={`rounded-[10px] border px-1.5 py-2 transition-colors duration-300 ${
                        isNext
                          ? "border-[#D9B45B] bg-[#0B3B2B] text-[#FAF6EE] shadow-xs"
                          : "border-outline/15 bg-surface-container/75 text-on-surface"
                      }`}
                    >
                      <p
                        className={`truncate text-[10px] font-bold uppercase ${
                          isNext ? "text-[#D9B45B]" : "text-on-surface-variant"
                        }`}
                      >
                        {slot.key === "zuhur" ? "Zuhur" : slot.label}
                      </p>
                      <p
                        className={`tabular-nums mt-0.5 font-mono text-xs font-bold ${
                          isNext ? "text-[#FAF6EE]" : "text-on-surface"
                        }`}
                      >
                        {slot.finalTime}
                      </p>
                    </div>
                  );
                })}
              </div>
            </BlurFade>

            {/* Status Konten TV & Jumat Card */}
            {canSeeSignageSummary ? (
              <BlurFade delay={0.05} className="noor-card flex flex-col justify-between gap-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                    <p className="text-xs font-bold text-primary uppercase">Status Konten TV & Jumat</p>
                  </div>
                  <span className="rounded-[6px] border border-primary/20 bg-secondary-container px-2 py-0.5 text-xs font-bold text-on-secondary-container">
                    {activeQuotesCount} Mutiara | {activeTextsCount} Ticker
                  </span>
                </div>
                <div className="rounded-xl border border-outline/15 bg-surface-container/60 px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold text-on-surface-variant">Khatib & Imam Jumat:</p>
                  <p className="mt-0.5 truncate text-sm font-bold text-on-surface">{fridayImam}</p>
                </div>
              </BlurFade>
            ) : null}

            {/* Saldo Kas Card */}
            {canSeeKasSummary ? (
              <BlurFade
                delay={0.1}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#D9B45B]/45 bg-[#0B3B2B] p-4 text-[#FAF6EE] shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <WalletCards className="h-4 w-4 text-[#D9B45B]" aria-hidden="true" />
                    <p className="text-xs font-bold tracking-wider text-[#F2D27A] uppercase">Saldo Kas Saat Ini</p>
                  </div>
                  {financeSummary?.periodLabel ? (
                    <span className="rounded-[6px] bg-[#12503B] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#DCE9E1]">
                      {financeSummary.periodLabel}
                    </span>
                  ) : null}
                </div>
                <p className="tabular-nums font-mono text-2xl font-bold whitespace-nowrap text-[#FAF6EE]">
                  <AnimatedNumber value={financeSummary?.closingBalance ?? 0} format={formatRupiah} />
                </p>
                <p className="text-xs text-[#DCE9E1]">
                  {mosqueData.config.financeDisplay?.showOnTv ?? true
                    ? "Slide laporan kas aktif ditayangkan di TV"
                    : "Slide laporan kas disembunyikan dari TV"}
                </p>
              </BlurFade>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
