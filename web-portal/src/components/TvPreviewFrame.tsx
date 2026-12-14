import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { EASE_OUT_EXPO, TRANSITION_INSTANT } from "../lib/motionTokens";

interface TvPreviewSlot {
  key: string;
  label: string;
  time: string;
  active?: boolean;
}

const SAMPLE_SLOTS: TvPreviewSlot[] = [
  { key: "subuh", label: "Subuh", time: "04:02" },
  { key: "terbit", label: "Terbit", time: "05:24" },
  { key: "dhuha", label: "Dhuha", time: "05:48" },
  { key: "zuhur", label: "Zuhur", time: "11:40", active: true },
  { key: "asar", label: "Asar", time: "15:02" },
  { key: "magrib", label: "Magrib", time: "17:52" },
  { key: "isya", label: "Isya", time: "19:06" },
];

const FARDHU_KEYS = new Set(["subuh", "zuhur", "jumat", "asar", "magrib", "isya"]);

/**
 * Simulasi bingkai layar TV 16:9 mengikuti tata letak & palet TV Android (Noor Serenity v3):
 * Header Emerald + Ivory Logo Frame, Split Stage (Clock/Countdown/Waktu Khusus + Hero Polos),
 * 5 Kartu Fardhu di bawah, serta Running Ticker di kaki layar.
 */
export function TvPreviewFrame({
  label = "Pratinjau Layar TV (16:9)",
  mosqueName,
  mosqueAddress,
  logoUrl,
  slots = SAMPLE_SLOTS,
  tickerText,
  tickerNode,
  contentKey,
  children,
}: {
  label?: string;
  mosqueName: string;
  mosqueAddress?: string;
  logoUrl?: string;
  slots?: TvPreviewSlot[];
  tickerText?: string;
  tickerNode?: ReactNode;
  contentKey?: string | number;
  children: ReactNode;
}) {
  const prefersReduced = useReducedMotion();

  const fardhuSlots = slots.filter((s) => FARDHU_KEYS.has(s.key.toLowerCase()));
  const specialSlots = slots.filter((s) => !FARDHU_KEYS.has(s.key.toLowerCase()));
  const visibleFardhu = fardhuSlots.length >= 5 ? fardhuSlots : SAMPLE_SLOTS.filter((s) => FARDHU_KEYS.has(s.key));
  const activeSlot = visibleFardhu.find((s) => s.active) ?? visibleFardhu[1];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-primary/20 bg-secondary-container px-2.5 py-0.5 text-xs font-bold text-on-secondary-container">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
          {label}
        </span>
        <span className="font-mono text-[11px] font-semibold text-on-surface-variant">16:9 Android TV</span>
      </div>

      <div className="flex min-h-[250px] w-full flex-col justify-between gap-1.5 overflow-hidden rounded-2xl border border-[#0B3B2B]/35 bg-[#FAF6EE] p-2 text-[#11241B] shadow-sm sm:aspect-video sm:min-h-0 sm:gap-2 sm:p-2.5">
        {/* TV Header Band (Rounded Deep Emerald + Brass Hairline) */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#D9B45B]/45 bg-[#0B3B2B] px-2.5 py-1.5 text-[#FAF6EE] sm:px-3 sm:py-2">
          <div className="flex min-w-0 items-center gap-2">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt=""
                width={26}
                height={26}
                className="h-6 w-6 shrink-0 rounded-[6px] border border-[#D9B45B]/55 bg-[#FFFDF8] object-contain p-0.5 sm:h-7 sm:w-7"
              />
            ) : (
              <img
                src="/logo-dkm.png"
                alt=""
                width={26}
                height={26}
                className="h-6 w-6 shrink-0 rounded-[6px] border border-[#D9B45B]/55 bg-[#FFFDF8] object-contain p-0.5 sm:h-7 sm:w-7"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold leading-tight text-[#FAF6EE] sm:text-xs">
                {mosqueName}
              </p>
              {mosqueAddress ? (
                <p className="hidden truncate text-[8.5px] text-[#DCE9E1] sm:block">{mosqueAddress}</p>
              ) : null}
            </div>
          </div>
          <div className="shrink-0 text-right leading-tight">
            <p className="hidden font-mono text-[8px] font-bold text-[#D9B45B] sm:block">11 Jumadil Akhir 1448 H</p>
            <p className="text-[8.5px] font-medium text-[#FAF6EE] sm:text-[9px]">Sabtu, 21 Nov 2026</p>
          </div>
        </div>

        {/* Middle Split Stage (Left Clock/Countdown/Special + Right Plain Ivory Hero) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-1.5 sm:grid-cols-[0.31fr_0.69fr] sm:gap-2">
          <div className="hidden flex-col justify-between gap-1.5 sm:flex">
            {/* Mini Clock Card */}
            <div className="flex flex-col items-center justify-center rounded-lg bg-[#0B3B2B] px-2 py-1.5 text-center text-[#FAF6EE]">
              <span className="mb-0.5 h-0.5 w-6 rounded-full bg-[#D9B45B]" aria-hidden="true" />
              <p className="tabular-nums font-mono text-sm font-bold leading-none tracking-tight">
                09:15 <span className="text-[10px] text-[#D9B45B]">50</span>
              </p>
            </div>

            {/* Mini Countdown Card */}
            <div className="flex flex-col items-center justify-center rounded-lg border border-[#7A7262]/20 bg-[#FFFDF8] px-2 py-1 text-center">
              <span className="rounded-[4px] border border-[#145A41]/25 bg-[#E3EFE8] px-1.5 py-0.5 text-[7px] font-bold tracking-wide text-[#145A41] uppercase">
                MENJELANG {activeSlot?.label ?? "ZUHUR"}
              </span>
              <p className="tabular-nums mt-0.5 font-mono text-[11px] font-bold text-[#0B3B2B]">02:24:09</p>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#F3ECDF]">
                <div className="h-full w-3/5 rounded-full bg-[#D9B45B]" />
              </div>
            </div>

            {/* Mini Waktu Khusus Card */}
            <div className="flex-1 rounded-lg border border-[#7A7262]/20 bg-[#FFFDF8] px-2 py-1.5">
              <p className="text-[7px] font-bold tracking-wider text-[#11241B] uppercase">Waktu Khusus</p>
              <div className="mt-1 space-y-0.5">
                {(specialSlots.length > 0
                  ? specialSlots
                  : [
                      { key: "imsak", label: "Imsak", time: "03:52" },
                      { key: "terbit", label: "Terbit", time: "05:20" },
                      { key: "dhuha", label: "Dhuha", time: "05:48" },
                    ]
                )
                  .slice(0, 3)
                  .map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-[4px] bg-[#F3ECDF]/75 px-1.5 py-0.5 text-[8px]"
                    >
                      <span className="truncate font-medium text-[#3B4F43]">{item.label}</span>
                      <span className="tabular-nums font-mono font-bold text-[#11241B]">{item.time}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Right Hero Panel (Plain Ivory) */}
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-lg border border-[#7A7262]/22 bg-[#FFFDF8] px-3 py-2.5 text-[#11241B] sm:px-4 sm:py-3">
            {contentKey !== undefined ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={String(contentKey)}
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                  transition={prefersReduced ? TRANSITION_INSTANT : { duration: 0.18, ease: EASE_OUT_EXPO }}
                  className="flex w-full items-center justify-center"
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            ) : (
              children
            )}
          </div>
        </div>

        {/* Bottom 5-Column Fardhu Prayer Rail */}
        <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
          {visibleFardhu.slice(0, 5).map((slot) => (
            <div
              key={slot.key}
              className={`rounded-lg border px-1 py-1 text-center transition-colors ${
                slot.active
                  ? "border-[#D9B45B] bg-[#0B3B2B] text-[#FAF6EE]"
                  : "border-[#7A7262]/22 bg-[#FFFDF8] text-[#11241B]"
              }`}
            >
              <p
                className={`truncate text-[8px] font-bold uppercase sm:text-[9px] ${
                  slot.active ? "text-[#D9B45B]" : "text-[#3B4F43]"
                }`}
              >
                {slot.label}
              </p>
              <p className="tabular-nums font-mono text-[10px] font-bold leading-tight sm:text-xs">{slot.time}</p>
            </div>
          ))}
        </div>

        {/* Bottom Deep Emerald Ticker Bar */}
        <div className="flex items-center gap-2 rounded-lg bg-[#0B3B2B] px-2.5 py-1 text-[9px] sm:px-3">
          <span className="shrink-0 rounded-[4px] bg-[#D9B45B] px-1.5 py-0.5 text-[8px] font-extrabold text-[#0B3B2B] uppercase">
            INFO MASJID
          </span>
          <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
            {tickerNode ?? (
              <p className="truncate text-[9.5px] font-medium text-[#FAF6EE]">
                {tickerText || "Luruskan dan rapatkan shaf sebelum sholat berjamaah dimulai."}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
