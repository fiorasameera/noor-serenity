import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarClock, Clock4, Compass, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  Button,
  FormField,
  inputClassName,
  NumberStepper,
  PageHeader,
  SectionCard,
  UnsavedChangesBar,
} from "../../components/FormControls";
import { LoadingState } from "../../components/StateViews";
import { useSyncedFormState } from "../../hooks/useSyncedFormState";
import { UnsavedChangesPrompt } from "../../hooks/useUnsavedChangesGuard";
import { getWibTodayIso } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { EASE_OUT_EXPO, TRANSITION_INSTANT } from "../../lib/motionTokens";
import { calculatePrayerPreview } from "../../lib/prayerPreview";
import { buildPublicProfilePaths } from "../../lib/publicSiteSync";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";

const offsetField = z
  .number({ error: "Wajib diisi angka bulat." })
  .int()
  .min(-30, "Minimal -30 menit")
  .max(30, "Maksimal +30 menit");

const intRange = (min: number, max: number) =>
  z.number({ error: "Wajib diisi angka bulat." }).int().min(min).max(max);

const scheduleSchema = z.object({
  hijriOffsetDays: intRange(-2, 2),
  prayerSource: z.enum(["AUTO", "INTERNAL", "API"]),
  slideIntervalSec: intRange(10, 60),
  subuh: offsetField,
  terbit: offsetField,
  dhuha: offsetField,
  zuhur: offsetField,
  asar: offsetField,
  magrib: offsetField,
  isya: offsetField,
  preAdhanSubuhMin: intRange(1, 30),
  preAdhanDefaultMin: intRange(1, 20),
  adhanSec: intRange(30, 600),
  iqamahSubuhMin: intRange(1, 30),
  iqamahZuhurMin: intRange(1, 30),
  iqamahAsarMin: intRange(1, 30),
  iqamahMagribMin: intRange(1, 30),
  iqamahIsyaMin: intRange(1, 30),
  prayerMin: intRange(2, 30),
  khutbahQuietMin: intRange(10, 90),
});

type ScheduleValues = z.infer<typeof scheduleSchema>;

function formatSecReadable(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return "";
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs} detik`;
  if (secs === 0) return `${mins} menit`;
  return `${mins} menit ${secs} detik`;
}

export function PrayerSchedulePage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const prefersReduced = useReducedMotion();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ScheduleValues>({
    resolver: zodResolver(scheduleSchema),
  });

  const watchedOffsets = useWatch({
    control,
    name: ["subuh", "terbit", "dhuha", "zuhur", "asar", "magrib", "isya"],
  });
  const watchedHijri = useWatch({ control, name: "hijriOffsetDays" });
  const watchedSlideInterval = useWatch({ control, name: "slideIntervalSec" });
  const watchedDurations = useWatch({
    control,
    name: [
      "preAdhanSubuhMin",
      "preAdhanDefaultMin",
      "iqamahSubuhMin",
      "iqamahZuhurMin",
      "iqamahAsarMin",
      "iqamahMagribMin",
      "iqamahIsyaMin",
      "prayerMin",
      "khutbahQuietMin",
    ],
  });
  const watchedAdhanSec = useWatch({ control, name: "adhanSec" });

  const remoteValues = useMemo<ScheduleValues | null>(() => {
    const cfg = mosqueData?.config;
    if (!cfg) return null;
    const rawSource = cfg.prayerSource as string | undefined;
    const normalizedSource: "AUTO" | "INTERNAL" | "API" =
      rawSource === "INTERNAL_MEEUS" || rawSource === "INTERNAL"
        ? "INTERNAL"
        : rawSource === "MYQURAN" || rawSource === "API"
          ? "API"
          : "AUTO";
    return {
      hijriOffsetDays: cfg.hijriOffsetDays,
      prayerSource: normalizedSource,
      slideIntervalSec: cfg.slideIntervalSec ?? 18,
      subuh: cfg.prayerOffsets.subuh,
      terbit: cfg.prayerOffsets.terbit,
      dhuha: cfg.prayerOffsets.dhuha,
      zuhur: cfg.prayerOffsets.zuhur,
      asar: cfg.prayerOffsets.asar,
      magrib: cfg.prayerOffsets.magrib,
      isya: cfg.prayerOffsets.isya,
      preAdhanSubuhMin: Math.round(cfg.phaseDurationsSec.preAdhanSubuh / 60),
      preAdhanDefaultMin: Math.round(cfg.phaseDurationsSec.preAdhanDefault / 60),
      adhanSec: cfg.phaseDurationsSec.adhan,
      iqamahSubuhMin: Math.round(cfg.phaseDurationsSec.iqamah.subuh / 60),
      iqamahZuhurMin: Math.round(cfg.phaseDurationsSec.iqamah.zuhur / 60),
      iqamahAsarMin: Math.round(cfg.phaseDurationsSec.iqamah.asar / 60),
      iqamahMagribMin: Math.round(cfg.phaseDurationsSec.iqamah.magrib / 60),
      iqamahIsyaMin: Math.round(cfg.phaseDurationsSec.iqamah.isya / 60),
      prayerMin: Math.round(cfg.phaseDurationsSec.prayer / 60),
      khutbahQuietMin: Math.round((cfg.phaseDurationsSec.khutbahQuiet ?? 2700) / 60),
    };
  }, [mosqueData?.config]);

  const snapshotKey = remoteValues ? JSON.stringify(remoteValues) : "";

  const { remoteUpdatedWhileDirty, markSelfSaved, reloadFromRemote } = useSyncedFormState({
    snapshotKey,
    values: remoteValues,
    isDirty,
    reset,
  });

  const liveOffsets = useMemo(
    () => ({
      subuh: Number.isFinite(watchedOffsets?.[0]) ? watchedOffsets[0] : (remoteValues?.subuh ?? 0),
      terbit: Number.isFinite(watchedOffsets?.[1]) ? watchedOffsets[1] : (remoteValues?.terbit ?? 0),
      dhuha: Number.isFinite(watchedOffsets?.[2]) ? watchedOffsets[2] : (remoteValues?.dhuha ?? 0),
      zuhur: Number.isFinite(watchedOffsets?.[3]) ? watchedOffsets[3] : (remoteValues?.zuhur ?? 0),
      asar: Number.isFinite(watchedOffsets?.[4]) ? watchedOffsets[4] : (remoteValues?.asar ?? 0),
      magrib: Number.isFinite(watchedOffsets?.[5]) ? watchedOffsets[5] : (remoteValues?.magrib ?? 0),
      isya: Number.isFinite(watchedOffsets?.[6]) ? watchedOffsets[6] : (remoteValues?.isya ?? 0),
    }),
    [watchedOffsets, remoteValues],
  );

  const cfg = mosqueData?.config;
  const previewSlots = useMemo(() => {
    if (!cfg) return [];
    return calculatePrayerPreview({
      isoDate: getWibTodayIso(),
      latitude: cfg.latitude,
      longitude: cfg.longitude,
      elevationM: cfg.elevationM,
      offsets: liveOffsets,
    });
  }, [cfg, liveOffsets]);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="form" label="Memuat pengaturan jadwal sholat..." />;
  }

  async function onSubmit(values: ScheduleValues) {
    if (!activeMosqueId || !mosqueData) return;
    try {
      markSelfSaved();
      const nextOffsets = {
        subuh: values.subuh,
        terbit: values.terbit,
        dhuha: values.dhuha,
        zuhur: values.zuhur,
        asar: values.asar,
        magrib: values.magrib,
        isya: values.isya,
      };
      const nextPhaseDurations = {
        preAdhanSubuh: values.preAdhanSubuhMin * 60,
        preAdhanDefault: values.preAdhanDefaultMin * 60,
        adhan: values.adhanSec,
        iqamah: {
          subuh: values.iqamahSubuhMin * 60,
          zuhur: values.iqamahZuhurMin * 60,
          asar: values.iqamahAsarMin * 60,
          magrib: values.iqamahMagribMin * 60,
          isya: values.iqamahIsyaMin * 60,
        },
        prayer: values.prayerMin * 60,
        khutbahQuiet: values.khutbahQuietMin * 60,
      };
      const nextConfig = {
        ...mosqueData.config,
        hijriOffsetDays: values.hijriOffsetDays,
        prayerSource: values.prayerSource,
        slideIntervalSec: values.slideIntervalSec,
        prayerOffsets: nextOffsets,
        phaseDurationsSec: nextPhaseDurations,
      };
      await commitMosqueUpdate(
        activeMosqueId,
        {
          [`mosques/${activeMosqueId}/config/hijriOffsetDays`]: values.hijriOffsetDays,
          [`mosques/${activeMosqueId}/config/prayerSource`]: values.prayerSource,
          [`mosques/${activeMosqueId}/config/slideIntervalSec`]: values.slideIntervalSec,
          [`mosques/${activeMosqueId}/config/prayerOffsets`]: nextOffsets,
          [`mosques/${activeMosqueId}/config/phaseDurationsSec`]: nextPhaseDurations,
          ...buildPublicProfilePaths(activeMosqueId, nextConfig),
        },
        "prayer",
      );
      showToast.success("Koreksi jadwal sholat, Hijriyah, dan durasi fase berhasil disimpan (sinkron TV & Web Publik).");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan pengaturan jadwal sholat."));
    }
  }

  function resetOffsetsToZero() {
    (["subuh", "terbit", "dhuha", "zuhur", "asar", "magrib", "isya"] as const).forEach((key) => {
      setValue(key, 0, { shouldDirty: true, shouldValidate: true });
    });
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={isDirty} />

      <PageHeader
        title="Jadwal Sholat & Durasi Fase"
        subtitle="Atur koreksi menit tiap waktu sholat (±30 menit), penyesuaian tanggal Hijriyah (±2 hari), dan durasi hitung mundur ibadah."
      />

      {remoteUpdatedWhileDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline/30 bg-surface-container px-4 py-3 text-sm text-on-surface">
          <span>Pengaturan jadwal sholat baru saja diubah oleh pengurus lain. Muat ulang?</span>
          <Button type="button" onClick={reloadFromRemote}>
            Muat Ulang Data Terbaru
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-6">
        {/* Live Schedule Strip (Bottom on mobile, Top on desktop) */}
        <section className="noor-emerald-banner order-2 rounded-2xl p-4 sm:p-5 lg:order-1">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#F2D27A] uppercase">
              Pratinjau Jadwal Tayang Hari Ini
            </p>
            <p className="text-xs text-[#DCE9E1]">
              Jam berikut menyesuaikan secara langsung ketika Anda mengubah koreksi menit di bawah.
            </p>
          </div>
          <span className="rounded-[6px] bg-[#12503B] px-2.5 py-0.5 font-mono text-xs font-bold text-[#FAF6EE]">
            {cfg?.myquranCityName || "KAB. PURWAKARTA"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {previewSlots.map((slot) => (
            <div
              key={slot.key}
              className={`rounded-xl border px-3 py-2.5 text-center ${
                slot.isFardhu
                  ? "border-[#D9B45B]/35 bg-[#12503B]/90 text-[#FAF6EE]"
                  : "border-[#FAF6EE]/15 bg-[#07291D]/75 text-[#DCE9E1]"
              }`}
            >
              <p className="text-[11px] font-bold tracking-wide text-[#F2D27A] uppercase">{slot.label}</p>
              <motion.p
                key={slot.finalTime}
                initial={prefersReduced ? false : { opacity: 0.4, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={prefersReduced ? TRANSITION_INSTANT : { duration: 0.18, ease: EASE_OUT_EXPO }}
                className="tabular-nums mt-0.5 font-mono text-lg font-bold text-[#FAF6EE]"
              >
                {slot.finalTime}
              </motion.p>
              <p className="tabular-nums mt-0.5 font-mono text-[10px] text-[#DCE9E1]/85">
                {slot.offsetMinutes === 0
                  ? `Dasar ${slot.baseTime}`
                  : `${slot.baseTime} (${slot.offsetMinutes > 0 ? `+${slot.offsetMinutes}` : slot.offsetMinutes} m)`}
              </p>
            </div>
          ))}
        </div>
      </section>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="order-1 space-y-6 lg:order-2">
        {/* Source, Hijri & Slideshow */}
        <SectionCard
          title="Sumber Jadwal, Hijriyah & Rotasi Slide"
          description="Pilih sumber perhitungan jadwal sholat utama serta kecepatan rotasi hero panel TV."
          icon={Compass}
        >
          <div className="grid items-start gap-4 md:grid-cols-[1.25fr_1fr_1fr]">
            <FormField
              id="sch-source"
              label="Sumber Jadwal Sholat"
              hint="Cadangan hisab offline otomatis aktif bila internet putus"
              error={errors.prayerSource?.message}
            >
              <select id="sch-source" className={inputClassName} {...register("prayerSource")}>
                <option value="AUTO">Otomatis (Online & Offline)</option>
                <option value="INTERNAL">Hisab Offline Saja</option>
                <option value="API">Jadwal Kemenag (Online)</option>
              </select>
            </FormField>

            <FormField
              id="sch-hijri"
              label="Koreksi Tanggal Hijriyah"
              hint="Rentang -2 s.d. +2 hari sesuai hasil isbat"
              error={errors.hijriOffsetDays?.message}
            >
              <NumberStepper
                id="sch-hijri"
                value={watchedHijri}
                min={-2}
                max={2}
                unit="hari"
                ariaLabelTarget="koreksi tanggal Hijriyah"
                onStep={(next) => setValue("hijriOffsetDays", next, { shouldDirty: true, shouldValidate: true })}
                inputProps={{
                  "aria-invalid": Boolean(errors.hijriOffsetDays),
                  "aria-describedby": errors.hijriOffsetDays ? "sch-hijri-hint sch-hijri-error" : "sch-hijri-hint",
                  ...register("hijriOffsetDays", { valueAsNumber: true }),
                }}
              />
            </FormField>

            <FormField
              id="sch-slide"
              label="Interval Pergantian Slide TV"
              hint="Antara 10 s.d. 60 detik"
              error={errors.slideIntervalSec?.message}
            >
              <NumberStepper
                id="sch-slide"
                value={watchedSlideInterval}
                min={10}
                max={60}
                unit="dtk"
                ariaLabelTarget="interval pergantian slide TV"
                onStep={(next) => setValue("slideIntervalSec", next, { shouldDirty: true, shouldValidate: true })}
                inputProps={{
                  "aria-invalid": Boolean(errors.slideIntervalSec),
                  "aria-describedby": errors.slideIntervalSec ? "sch-slide-hint sch-slide-error" : "sch-slide-hint",
                  ...register("slideIntervalSec", { valueAsNumber: true }),
                }}
              />
            </FormField>
          </div>
        </SectionCard>

        {/* Prayer Minute Offsets */}
        <SectionCard
          title="Koreksi Menit per Waktu Sholat (±30 menit)"
          description="Isi 0 jika mengikuti jadwal standar tanpa penambahan atau pengurangan menit."
          icon={Clock4}
          action={
            <Button type="button" variant="outline" onClick={resetOffsetsToZero} className="text-xs">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Koreksi ke 0 Menit</span>
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {(
              [
                ["subuh", "Subuh", 0],
                ["terbit", "Terbit", 1],
                ["dhuha", "Dhuha", 2],
                ["zuhur", "Zuhur / Jumat", 3],
                ["asar", "Asar", 4],
                ["magrib", "Magrib", 5],
                ["isya", "Isya", 6],
              ] as const
            ).map(([key, label, idx]) => (
              <div key={key} className="noor-card-muted p-3.5">
                <FormField id={`off-${key}`} label={label} error={errors[key]?.message}>
                  <NumberStepper
                    id={`off-${key}`}
                    value={watchedOffsets?.[idx]}
                    min={-30}
                    max={30}
                    unit="mnt"
                    ariaLabelTarget={`koreksi menit ${label}`}
                    onStep={(next) => setValue(key, next, { shouldDirty: true, shouldValidate: true })}
                    inputProps={{
                      "aria-invalid": Boolean(errors[key]),
                      "aria-describedby": errors[key] ? `off-${key}-error` : undefined,
                      ...register(key, { valueAsNumber: true }),
                    }}
                  />
                </FormField>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Phase Durations */}
        <SectionCard
          title="Durasi Fase Ibadah"
          description='Satuan "mnt" berarti menit. Khusus untuk Durasi Adzan memakai satuan "dtk" (detik).'
          icon={CalendarClock}
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(
              [
                ["preAdhanSubuhMin", "Menjelang Adzan Subuh", 1, 30, 0],
                ["preAdhanDefaultMin", "Menjelang Adzan (Zuhur-Isya)", 1, 20, 1],
                ["iqamahSubuhMin", "Hitung Mundur Iqamah Subuh", 1, 30, 2],
                ["iqamahZuhurMin", "Hitung Mundur Iqamah Zuhur", 1, 30, 3],
                ["iqamahAsarMin", "Hitung Mundur Iqamah Asar", 1, 30, 4],
                ["iqamahMagribMin", "Hitung Mundur Iqamah Magrib", 1, 30, 5],
                ["iqamahIsyaMin", "Hitung Mundur Iqamah Isya", 1, 30, 6],
                ["prayerMin", "Layar Gelap Saat Sholat", 2, 30, 7],
                ["khutbahQuietMin", "Layar Hening Khutbah Jumat", 10, 90, 8],
              ] as const
            ).map(([fieldKey, label, minVal, maxVal, idx]) => (
              <FormField
                key={fieldKey}
                id={`dur-${fieldKey}`}
                label={label}
                error={errors[fieldKey]?.message}
              >
                <NumberStepper
                  id={`dur-${fieldKey}`}
                  value={watchedDurations?.[idx]}
                  min={minVal}
                  max={maxVal}
                  unit="mnt"
                  ariaLabelTarget={label}
                  onStep={(next) => setValue(fieldKey, next, { shouldDirty: true, shouldValidate: true })}
                  inputProps={{
                    "aria-invalid": Boolean(errors[fieldKey]),
                    "aria-describedby": errors[fieldKey] ? `dur-${fieldKey}-error` : undefined,
                    ...register(fieldKey, { valueAsNumber: true }),
                  }}
                />
              </FormField>
            ))}

            <FormField
              id="dur-adhanSec"
              label="Durasi Adzan (Detik)"
              hint={
                Number.isFinite(watchedAdhanSec)
                  ? `Setara ${formatSecReadable(watchedAdhanSec)} (rentang 30 s.d. 600 detik)`
                  : "Rentang 30 s.d. 600 detik"
              }
              error={errors.adhanSec?.message}
            >
              <NumberStepper
                id="dur-adhanSec"
                value={watchedAdhanSec}
                min={30}
                max={600}
                step={10}
                unit="dtk"
                ariaLabelTarget="durasi adzan dalam detik"
                onStep={(next) => setValue("adhanSec", next, { shouldDirty: true, shouldValidate: true })}
                inputProps={{
                  "aria-invalid": Boolean(errors.adhanSec),
                  "aria-describedby": errors.adhanSec ? "dur-adhanSec-hint dur-adhanSec-error" : "dur-adhanSec-hint",
                  ...register("adhanSec", { valueAsNumber: true }),
                }}
              />
            </FormField>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : "Simpan Jadwal & Durasi"}
            </Button>
          </div>
        </SectionCard>

        <UnsavedChangesBar
          dirty={isDirty}
          busy={isSubmitting}
          saveLabel="Simpan Jadwal & Durasi"
          onDiscard={() => remoteValues && reset(remoteValues)}
        />
      </form>
      </div>
    </div>
  );
}
