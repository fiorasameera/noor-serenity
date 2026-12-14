import { zodResolver } from "@hookform/resolvers/zod";
import { Users } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
  UnsavedChangesBar,
} from "../../components/FormControls";
import { LoadingState } from "../../components/StateViews";
import { TvPreviewFrame } from "../../components/TvPreviewFrame";
import { useSyncedFormState } from "../../hooks/useSyncedFormState";
import { UnsavedChangesPrompt } from "../../hooks/useUnsavedChangesGuard";
import { getNearestFridayIso, getWibTodayIso } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { SPRING_SNAPPY } from "../../lib/motionTokens";
import { buildPublicFridayPaths } from "../../lib/publicSiteSync";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";

const fridaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal Jumat wajib diisi."),
  imamKhatib: z.string().trim().max(120),
  muadzin: z.string().trim().max(120),
  theme: z.string().trim().max(160),
  displayRule: z.enum(["EVERYDAY", "THU_FRI"]),
});

type FridayValues = z.infer<typeof fridaySchema>;

function addDaysToIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function FridayOfficersPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FridayValues>({
    resolver: zodResolver(fridaySchema),
  });

  const watchedDate = useWatch({ control, name: "date" });
  const watchedRule = useWatch({ control, name: "displayRule" });
  const watchedImam = useWatch({ control, name: "imamKhatib" });
  const watchedMuadzin = useWatch({ control, name: "muadzin" });

  const todayWibIso = getWibTodayIso();
  const thisFridayIso = getNearestFridayIso();
  const nextFridayIso = addDaysToIso(thisFridayIso, 7);

  const remoteValues = useMemo<FridayValues | null>(() => {
    if (!mosqueData) return null;
    const officers = mosqueData.fridayOfficers;
    return {
      date: officers?.date || thisFridayIso,
      imamKhatib: officers?.imamKhatib ?? "",
      muadzin: officers?.muadzin ?? "",
      theme: officers?.theme ?? "",
      displayRule: officers?.displayRule ?? "EVERYDAY",
    };
  }, [mosqueData, thisFridayIso]);

  const snapshotKey = remoteValues ? JSON.stringify(remoteValues) : "";

  const { remoteUpdatedWhileDirty, markSelfSaved, reloadFromRemote } = useSyncedFormState({
    snapshotKey,
    values: remoteValues,
    isDirty,
    reset,
  });

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="form" label="Memuat jadwal Petugas Sholat Jumat..." />;
  }

  const isDateExpired = Boolean(watchedDate && watchedDate < todayWibIso);
  const isNotFriday = Boolean(
    watchedDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(watchedDate) &&
      new Date(`${watchedDate}T00:00:00+07:00`).getDay() !== 5,
  );
  const formattedFridayDate =
    watchedDate && /^\d{4}-\d{2}-\d{2}$/.test(watchedDate)
      ? new Intl.DateTimeFormat("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Jakarta",
        }).format(new Date(`${watchedDate}T00:00:00+07:00`))
      : "Jumat";

  const dateWarning = isNotFriday
    ? `Tanggal (${formattedFridayDate}) bukan hari Jumat. Pilih Jumat Ini atau Jumat Depan.`
    : isDateExpired
      ? `Tanggal (${formattedFridayDate}) sudah lewat, sehingga slide otomatis disembunyikan di TV.`
      : undefined;

  async function onSubmit(values: FridayValues) {
    if (!activeMosqueId) return;
    try {
      markSelfSaved();
      const fridayPayload = {
        date: values.date,
        imamKhatib: values.imamKhatib,
        muadzin: values.muadzin,
        displayRule: values.displayRule,
        ...(values.theme.trim() ? { theme: values.theme.trim() } : {}),
        ...(mosqueData?.fridayOfficers?.upcoming ? { upcoming: mosqueData.fridayOfficers.upcoming } : {}),
      };
      await commitMosqueUpdate(activeMosqueId, {
        [`mosques/${activeMosqueId}/fridayOfficers`]: fridayPayload,
        ...buildPublicFridayPaths(activeMosqueId, fridayPayload),
      });
      showToast.success("Susunan Petugas Sholat Jumat berhasil disimpan (sinkron TV & Web Publik).");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan Petugas Sholat Jumat."));
    }
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={isDirty} />

      <PageHeader
        title="Petugas Sholat Jumat"
        subtitle="Nama Imam & Khatib serta Muadzin pekan berjalan. Jika dikosongkan atau tanggal telah lewat, slide otomatis dilewati di TV."
      />

      {remoteUpdatedWhileDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline/30 bg-surface-container px-4 py-3 text-sm text-on-surface">
          <span>Data Petugas Jumat baru saja diubah oleh pengurus lain. Muat ulang?</span>
          <Button type="button" onClick={reloadFromRemote}>
            Muat Ulang Data Terbaru
          </Button>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr] xl:items-start">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
          <SectionCard
            title="Susunan & Jadwal Petugas Jumat"
            description="Tentukan tanggal Jumat dan aturan penayangan slide petugas pada hero layar TV."
            icon={Users}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="fri-date"
                label="Tanggal Pelaksanaan Jumat"
                hint={
                  !dateWarning && watchedRule === "THU_FRI"
                    ? "Aturan tayang disetel ke Khusus Hari Kamis & Jumat."
                    : undefined
                }
                error={errors.date?.message ?? (isNotFriday ? dateWarning : undefined)}
              >
                <div className="space-y-2">
                  <LayoutGroup id="friday-quick-toggle">
                    <div className="flex flex-wrap gap-2">
                      {[
                        { iso: thisFridayIso, label: "Jumat Ini" },
                        { iso: nextFridayIso, label: "Jumat Depan" },
                      ].map((opt) => {
                        const active = watchedDate === opt.iso;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setValue("date", opt.iso, { shouldDirty: true, shouldValidate: true })}
                            className={`relative inline-flex min-h-11 items-center rounded-[10px] border px-3.5 text-xs font-bold transition-colors ${
                              active
                                ? "border-primary text-on-primary"
                                : "border-outline/35 bg-surface-container text-on-surface hover:bg-surface-container-high"
                            }`}
                          >
                            {active ? (
                              <motion.span
                                layoutId="friday-quick-pill"
                                transition={SPRING_SNAPPY}
                                aria-hidden="true"
                                className="absolute inset-0 rounded-[9px] bg-primary"
                              />
                            ) : null}
                            <span className="relative z-10">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </LayoutGroup>
                  <input
                    id="fri-date"
                    type="date"
                    aria-invalid={Boolean(errors.date || isNotFriday)}
                    aria-describedby={dateWarning ? "fri-date-inline-note" : undefined}
                    className={`${inputClassName} font-mono tabular-nums`}
                    {...register("date")}
                  />
                  {!isNotFriday && isDateExpired ? (
                    <p id="fri-date-inline-note" className="text-xs font-semibold text-on-surface-variant">
                      {dateWarning}
                    </p>
                  ) : null}
                </div>
              </FormField>

              <FormField id="fri-rule" label="Aturan Penayangan di TV" error={errors.displayRule?.message}>
                <select id="fri-rule" className={inputClassName} {...register("displayRule")}>
                  <option value="EVERYDAY">Tampil Setiap Hari</option>
                  <option value="THU_FRI">Khusus Hari Kamis & Jumat</option>
                </select>
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="fri-imam"
                label="Nama Imam & Khatib"
                hint="Kosongkan apabila tidak ingin menampilkan slide petugas"
                error={errors.imamKhatib?.message}
              >
                <input
                  id="fri-imam"
                  type="text"
                  placeholder="Contoh: Ust. H. Ahmad Fauzi"
                  className={inputClassName}
                  {...register("imamKhatib")}
                />
              </FormField>

              <FormField id="fri-muadzin" label="Nama Muadzin" error={errors.muadzin?.message}>
                <input
                  id="fri-muadzin"
                  type="text"
                  placeholder="Contoh: Sdr. Rizky Pratama"
                  className={inputClassName}
                  {...register("muadzin")}
                />
              </FormField>
            </div>

            <FormField
              id="fri-theme"
              label="Tema Khutbah Jumat (Opsional — Web Publik)"
              hint="Ditampilkan pada jadwal Khutbah Jumat di website publik masjid."
              error={errors.theme?.message}
            >
              <input
                id="fri-theme"
                type="text"
                placeholder="Contoh: Menjaga Amanah Harta dan Keberkahan Rezeki Keluarga"
                className={inputClassName}
                {...register("theme")}
              />
            </FormField>

            <div className="flex justify-end pt-1">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Petugas Jumat"}
              </Button>
            </div>
          </SectionCard>

          <UnsavedChangesBar
            dirty={isDirty}
            busy={isSubmitting}
            saveLabel="Simpan Petugas Jumat"
            onDiscard={() => remoteValues && reset(remoteValues)}
          />
        </form>

        <div className="noor-card p-5 xl:sticky xl:top-6">
          <TvPreviewFrame
            label="Pratinjau Informasi Sholat Jumat di TV (16:9)"
            mosqueName={mosqueData.config.name}
            mosqueAddress={mosqueData.config.address}
            logoUrl={mosqueData.config.logoUrl}
            contentKey={formattedFridayDate}
          >
            <div className="w-full space-y-2 sm:space-y-3">
              <div className="text-center">
                <p className="text-[10px] font-bold tracking-wider text-[#145A41] uppercase">
                  Petugas Sholat Jumat
                </p>
                <p className="text-xs font-bold text-[#11241B] sm:text-sm">{formattedFridayDate}</p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-[#7A7262]/25 bg-[#F3ECDF] px-2 py-1.5 sm:gap-2.5 sm:px-3 sm:py-2">
                  <img
                    src="/icons/icon-imam-jumat-m3.png"
                    alt=""
                    width={40}
                    height={40}
                    aria-hidden="true"
                    className="h-7 w-7 shrink-0 rounded-full object-cover sm:h-9 sm:w-9"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[8.5px] font-bold text-[#145A41] uppercase sm:text-[10px]">
                      Khatib & Imam
                    </p>
                    <p className="truncate text-[10px] font-bold text-[#11241B] sm:text-xs">
                      {watchedImam?.trim() || "Belum ditetapkan"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl border border-[#7A7262]/25 bg-[#F3ECDF] px-2 py-1.5 sm:gap-2.5 sm:px-3 sm:py-2">
                  <img
                    src="/icons/icon-muadzin-jumat-m3.png"
                    alt=""
                    width={40}
                    height={40}
                    aria-hidden="true"
                    className="h-7 w-7 shrink-0 rounded-full object-cover sm:h-9 sm:w-9"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[8.5px] font-bold text-[#145A41] uppercase sm:text-[10px]">
                      Muadzin
                    </p>
                    <p className="truncate text-[10px] font-bold text-[#11241B] sm:text-xs">
                      {watchedMuadzin?.trim() || "Belum ditetapkan"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </TvPreviewFrame>
        </div>
      </div>
    </div>
  );
}
