import { zodResolver } from "@hookform/resolvers/zod";
import { MoonStar } from "lucide-react";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  Button,
  FormField,
  inputClassName,
  NumberStepper,
  PageHeader,
  SectionCard,
  SwitchControl,
  UnsavedChangesBar,
} from "../../components/FormControls";
import { LoadingState, StatusBanner } from "../../components/StateViews";
import { useSyncedFormState } from "../../hooks/useSyncedFormState";
import { UnsavedChangesPrompt } from "../../hooks/useUnsavedChangesGuard";
import { getWibTodayIso } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { calculatePrayerPreview, parseHhMmToMinutes } from "../../lib/prayerPreview";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";

const standbySchema = z.object({
  enabled: z.boolean(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam harus HH:MM (mis. 22:30)."),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam harus HH:MM (mis. 03:00)."),
  wakeEarlyMinutes: z.number({ error: "Wajib diisi angka." }).int().min(5).max(60),
});

type StandbyValues = z.infer<typeof standbySchema>;

export function StandbyPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<StandbyValues>({
    resolver: zodResolver(standbySchema),
  });

  const watchedEnabled = useWatch({ control, name: "enabled" });
  const watchedStart = useWatch({ control, name: "startTime" });
  const watchedEnd = useWatch({ control, name: "endTime" });
  const watchedWakeEarly = useWatch({ control, name: "wakeEarlyMinutes" });

  const remoteValues = useMemo<StandbyValues | null>(() => {
    const standby = mosqueData?.config?.standby;
    if (!standby) return null;
    return {
      enabled: standby.enabled,
      startTime: standby.startTime,
      endTime: standby.endTime,
      wakeEarlyMinutes: standby.wakeEarlyMinutes,
    };
  }, [mosqueData?.config?.standby]);

  const snapshotKey = remoteValues ? JSON.stringify(remoteValues) : "";

  const { remoteUpdatedWhileDirty, markSelfSaved, reloadFromRemote } = useSyncedFormState({
    snapshotKey,
    values: remoteValues,
    isDirty,
    reset,
  });

  const cfg = mosqueData?.config;
  const subuhToday = useMemo(() => {
    if (!cfg) return null;
    const slots = calculatePrayerPreview({
      isoDate: getWibTodayIso(),
      latitude: cfg.latitude,
      longitude: cfg.longitude,
      elevationM: cfg.elevationM,
      offsets: cfg.prayerOffsets,
    });
    return slots[0] ?? null;
  }, [cfg]);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="form" label="Memuat pengaturan Siaga Malam..." />;
  }

  const endMinutes = watchedEnd ? parseHhMmToMinutes(watchedEnd) : null;
  const endAfterSubuh =
    Boolean(watchedEnabled) &&
    subuhToday !== null &&
    endMinutes !== null &&
    endMinutes < 12 * 60 &&
    endMinutes >= subuhToday.finalMinutes;

  async function onSubmit(values: StandbyValues) {
    if (!activeMosqueId) return;
    try {
      markSelfSaved();
      await commitMosqueUpdate(
        activeMosqueId,
        {
          [`mosques/${activeMosqueId}/config/standby`]: values,
        },
        "standby",
      );
      showToast.success("Pengaturan Siaga Malam berhasil disimpan.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan pengaturan Siaga Malam."));
    }
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={isDirty} />

      <PageHeader
        title="Siaga Malam Layar TV"
        subtitle="Meredupkan layar TV di larut malam dengan pergeseran piksel otomatis agar panel TV lebih awet."
      />

      {remoteUpdatedWhileDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline/30 bg-surface-container px-4 py-3 text-sm text-on-surface">
          <span>Pengaturan Siaga Malam baru saja diperbarui oleh pengurus lain. Muat ulang?</span>
          <Button type="button" onClick={reloadFromRemote}>
            Muat Ulang Data Terbaru
          </Button>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
          <SectionCard
            title="Jadwal & Pengaturan Siaga Malam"
            description="Mengatur rentang jam malam ketika TV masuk ke mode jam redup hemat daya."
            icon={MoonStar}
          >
            <Controller
              control={control}
              name="enabled"
              render={({ field }) => (
                <SwitchControl
                  id="standby-enabled"
                  label="Aktifkan Siaga Malam Otomatis"
                  description="Saat aktif, pemutaran media dihentikan dan layar menampilkan jam redup."
                  checked={Boolean(field.value)}
                  onChange={field.onChange}
                />
              )}
            />

            {watchedEnabled ? (
              <div className="rounded-xl border border-primary/30 bg-secondary-container/70 px-4 py-3 text-xs font-medium text-on-secondary-container">
                Jadwal aktif: Layar TV meredup mulai pukul{" "}
                <span className="font-mono font-bold">{watchedStart || "22:30"} WIB</span> hingga{" "}
                <span className="font-mono font-bold">{watchedEnd || "03:00"} WIB</span>, atau menyala otomatis{" "}
                <span className="font-mono font-bold">{watchedWakeEarly ?? 30} menit</span> sebelum masuk waktu Subuh.
              </div>
            ) : (
              <div className="rounded-xl border border-outline/25 bg-surface-container px-4 py-3 text-xs font-medium text-on-surface-variant">
                Siaga Malam sedang dinonaktifkan. Layar TV akan tetap menampilkan jadwal sholat sepanjang malam.
              </div>
            )}

            <div className={`grid items-start gap-4 sm:grid-cols-3 transition-opacity ${watchedEnabled ? "" : "opacity-55"}`}>
              <FormField
                id="standby-start"
                label="Jam Mulai Siaga (WIB)"
                labelRight={
                  <span className="rounded-[6px] bg-secondary-container px-2 py-0.5 font-mono text-xs font-bold text-on-secondary-container">
                    {watchedStart || "22:30"} WIB
                  </span>
                }
                hint="Format 24 jam (malam hari)"
                error={errors.startTime?.message}
              >
                <input
                  id="standby-start"
                  type="time"
                  disabled={!watchedEnabled}
                  className={`${inputClassName} font-mono tabular-nums`}
                  {...register("startTime")}
                />
              </FormField>

              <FormField
                id="standby-end"
                label="Jam Selesai Siaga (WIB)"
                labelRight={
                  <span className="rounded-[6px] bg-secondary-container px-2 py-0.5 font-mono text-xs font-bold text-on-secondary-container">
                    {watchedEnd || "03:00"} WIB
                  </span>
                }
                hint="Format 24 jam (dini hari)"
                error={errors.endTime?.message}
              >
                <input
                  id="standby-end"
                  type="time"
                  disabled={!watchedEnabled}
                  className={`${inputClassName} font-mono tabular-nums`}
                  {...register("endTime")}
                />
              </FormField>

              <FormField
                id="standby-wake"
                label="Bangun Lebih Awal Sebelum Subuh"
                hint="TV wajib menyala minimal N menit sebelum Subuh"
                error={errors.wakeEarlyMinutes?.message}
              >
                <NumberStepper
                  id="standby-wake"
                  value={watchedWakeEarly}
                  min={5}
                  max={60}
                  step={5}
                  unit="mnt"
                  disabled={!watchedEnabled}
                  ariaLabelTarget="menit bangun lebih awal sebelum Subuh"
                  onStep={(next) => setValue("wakeEarlyMinutes", next, { shouldDirty: true, shouldValidate: true })}
                  inputProps={{
                    "aria-invalid": Boolean(errors.wakeEarlyMinutes),
                    "aria-describedby": errors.wakeEarlyMinutes
                      ? "standby-wake-hint standby-wake-error"
                      : "standby-wake-hint",
                    ...register("wakeEarlyMinutes", { valueAsNumber: true }),
                  }}
                />
              </FormField>
            </div>

            {endAfterSubuh && subuhToday ? (
              <StatusBanner
                kind="info"
                message={`Jam selesai siaga (${watchedEnd} WIB) melewati waktu Subuh hari ini (${subuhToday.finalTime} WIB). TV akan tetap menyala otomatis ${watchedWakeEarly ?? 15} menit sebelum Subuh.`}
              />
            ) : null}

            <div className="flex justify-end pt-1">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Siaga Malam"}
              </Button>
            </div>
          </SectionCard>

          <UnsavedChangesBar
            dirty={isDirty}
            busy={isSubmitting}
            saveLabel="Simpan Siaga Malam"
            onDiscard={() => remoteValues && reset(remoteValues)}
          />
        </form>

        {/* Obsidian Night Visual Preview Card */}
        <aside className="noor-card space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-[6px] border border-primary/20 bg-secondary-container px-2.5 py-0.5 text-xs font-bold text-on-secondary-container">
              Pratinjau Layar Siaga Malam
            </span>
            <span className="font-mono text-[11px] font-semibold text-on-surface-variant">#070A08 Obsidian</span>
          </div>

          <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-outline/25 bg-[#070A08] p-6 text-center shadow-inner">
            <span className="mb-2 h-1.5 w-1.5 rounded-full bg-[#D9B45B]/55" aria-hidden="true" />
            <p className="tabular-nums font-mono text-4xl font-bold tracking-tight text-[#A69F90] sm:text-5xl">
              23:45
            </p>
            <p className="mt-2 text-xs font-medium text-[#A69F90]/80">
              {watchedEnabled
                ? `Mode Siaga (${watchedStart || "22:30"} – ${watchedEnd || "03:00"} WIB)`
                : "Mode Siaga Nonaktif"}
            </p>
            <p className="mt-1 text-[10px] text-[#A69F90]/55">
              Pergeseran piksel otomatis menjaga keawetan layar
            </p>
          </div>

          <p className="text-xs leading-relaxed text-on-surface-variant">
            Saat memasuki waktu Bangun Lebih Awal Sebelum Subuh ({watchedWakeEarly ?? 15} menit sebelum Subuh), TV kembali ke dashboard utama dengan kecerahan normal.
          </p>
        </aside>
      </div>
    </div>
  );
}
