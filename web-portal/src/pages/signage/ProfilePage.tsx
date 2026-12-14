import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, ImagePlus, MapPin, Search } from "lucide-react";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  Badge,
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
  UnsavedChangesBar,
} from "../../components/FormControls";
import { AnimatedDisclosure } from "../../components/motion/AnimatedDisclosure";
import { LoadingState, StatusBanner } from "../../components/StateViews";
import { TvPreviewFrame } from "../../components/TvPreviewFrame";
import { useSyncedFormState } from "../../hooks/useSyncedFormState";
import { UnsavedChangesPrompt } from "../../hooks/useUnsavedChangesGuard";
import { sha256Hex } from "../../lib/crypto";
import { toFriendlyError } from "../../lib/friendlyError";
import { compressImageToWebP } from "../../lib/mediaProcessor";
import { buildPublicProfilePaths } from "../../lib/publicSiteSync";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { deleteFromMosqueStorage, uploadToMosqueStorage } from "../../lib/supabase";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";

const profileSchema = z.object({
  name: z.string().trim().min(3, "Nama masjid minimal 3 karakter.").max(80),
  address: z.string().trim().min(5, "Alamat singkat minimal 5 karakter.").max(140),
  latitude: z.number({ error: "Lintang wajib berupa angka." }).min(-90).max(90),
  longitude: z.number({ error: "Bujur wajib berupa angka." }).min(-180).max(180),
  elevationM: z.number({ error: "Ketinggian wajib berupa angka." }).min(-50).max(4000),
  myquranCityId: z.string().trim().min(1, "Kota jadwal sholat wajib dipilih."),
  myquranCityName: z.string().trim().max(100),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface MyQuranCity {
  id: string;
  lokasi: string;
}

interface StagedLogo {
  file: File;
  previewUrl: string;
  hash: string;
}

const DEFAULT_PURWAKARTA_ID = "38af86134b65d0f10fe33d30dd76442e";

export function ProfilePage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const [logoBusy, setLogoBusy] = useState(false);
  const [stagedLogo, setStagedLogo] = useState<StagedLogo | null>(null);
  const [cityQuery, setCityQuery] = useState("");
  const [cityMatches, setCityMatches] = useState<MyQuranCity[]>([]);
  const [citySearching, setCitySearching] = useState(false);
  const [cityError, setCityError] = useState<string | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
  });

  const watchedName = useWatch({ control, name: "name" });
  const watchedAddress = useWatch({ control, name: "address" });
  const watchedCityId = useWatch({ control, name: "myquranCityId" });
  const watchedCityName = useWatch({ control, name: "myquranCityName" });
  const watchedLat = useWatch({ control, name: "latitude" });
  const watchedLng = useWatch({ control, name: "longitude" });

  const remoteValues = useMemo<ProfileFormValues | null>(() => {
    const cfg = mosqueData?.config;
    if (!cfg) return null;
    const fallbackCityName =
      cfg.myquranCityName ||
      (cfg.myquranCityId === DEFAULT_PURWAKARTA_ID ? "KAB. PURWAKARTA" : "Kota Terpilih");
    return {
      name: cfg.name,
      address: cfg.address,
      latitude: cfg.latitude,
      longitude: cfg.longitude,
      elevationM: cfg.elevationM,
      myquranCityId: cfg.myquranCityId,
      myquranCityName: fallbackCityName,
    };
  }, [mosqueData?.config]);

  const snapshotKey = mosqueData?.config
    ? JSON.stringify([
        mosqueData.config.name,
        mosqueData.config.address,
        mosqueData.config.latitude,
        mosqueData.config.longitude,
        mosqueData.config.elevationM,
        mosqueData.config.myquranCityId,
        mosqueData.config.myquranCityName ?? "",
      ])
    : "";

  const { remoteUpdatedWhileDirty, markSelfSaved, reloadFromRemote } = useSyncedFormState({
    snapshotKey,
    values: remoteValues,
    isDirty,
    reset,
  });

  useEffect(() => {
    return () => {
      if (stagedLogo?.previewUrl) {
        URL.revokeObjectURL(stagedLogo.previewUrl);
      }
    };
  }, [stagedLogo]);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="form" label="Memuat profil masjid..." />;
  }

  async function onSaveProfile(values: ProfileFormValues) {
    if (!activeMosqueId || !mosqueData) return;
    try {
      markSelfSaved();
      const nextCityName = values.myquranCityName || "Kota Terpilih";
      const nextConfig = {
        ...mosqueData.config,
        name: values.name,
        address: values.address,
        latitude: values.latitude,
        longitude: values.longitude,
        elevationM: values.elevationM,
        myquranCityId: values.myquranCityId,
        myquranCityName: nextCityName,
      };
      await commitMosqueUpdate(
        activeMosqueId,
        {
          [`mosques/${activeMosqueId}/config/name`]: values.name,
          [`mosques/${activeMosqueId}/config/address`]: values.address,
          [`mosques/${activeMosqueId}/config/latitude`]: values.latitude,
          [`mosques/${activeMosqueId}/config/longitude`]: values.longitude,
          [`mosques/${activeMosqueId}/config/elevationM`]: values.elevationM,
          [`mosques/${activeMosqueId}/config/myquranCityId`]: values.myquranCityId,
          [`mosques/${activeMosqueId}/config/myquranCityName`]: nextCityName,
          ...buildPublicProfilePaths(activeMosqueId, nextConfig),
        },
        "identity",
      );
      showToast.success("Profil dan lokasi jadwal masjid berhasil disimpan (sinkron TV & Web Publik).");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan profil masjid."));
    }
  }

  async function onPickLogoFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLogoBusy(true);
    try {
      const webpFile = await compressImageToWebP(file, 512);
      const hash = await sha256Hex(webpFile);
      const previewUrl = URL.createObjectURL(webpFile);
      setStagedLogo((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { file: webpFile, previewUrl, hash };
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memproses gambar logo masjid."));
    } finally {
      setLogoBusy(false);
    }
  }

  function discardStagedLogo() {
    setStagedLogo((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }

  async function onConfirmLogoUpload() {
    if (!stagedLogo || !activeMosqueId || !mosqueData) return;
    setLogoBusy(true);
    const previousStoragePath = mosqueData.config.logoStoragePath;

    try {
      const uploaded = await uploadToMosqueStorage({
        mosqueId: activeMosqueId,
        sha256: stagedLogo.hash,
        file: stagedLogo.file,
        ext: "webp",
        mimeType: "image/webp",
        isLogo: true,
      });

      const nextConfig = {
        ...mosqueData.config,
        logoUrl: uploaded.publicUrl,
        logoStoragePath: uploaded.path,
        logoSha256: stagedLogo.hash,
      };
      await commitMosqueUpdate(
        activeMosqueId,
        {
          [`mosques/${activeMosqueId}/config/logoUrl`]: uploaded.publicUrl,
          [`mosques/${activeMosqueId}/config/logoStoragePath`]: uploaded.path,
          [`mosques/${activeMosqueId}/config/logoSha256`]: stagedLogo.hash,
          ...buildPublicProfilePaths(activeMosqueId, nextConfig),
        },
        "identity",
      );

      if (previousStoragePath && previousStoragePath !== uploaded.path) {
        await deleteFromMosqueStorage(activeMosqueId, previousStoragePath).catch(() => undefined);
      }

      discardStagedLogo();
      showToast.success("Logo resmi masjid berhasil diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui logo masjid."));
    } finally {
      setLogoBusy(false);
    }
  }

  async function onSearchCity() {
    const keyword = cityQuery.trim();
    if (keyword.length < 3) {
      setCityError("Ketik minimal 3 huruf nama kabupaten atau kota.");
      return;
    }
    setCitySearching(true);
    setCityError(null);
    try {
      const res = await fetch(`https://api.myquran.com/v3/sholat/kabkota/find/${encodeURIComponent(keyword)}`);
      const json = (await res.json()) as { status?: boolean; data?: MyQuranCity[] };
      const list = Array.isArray(json.data) ? json.data : [];
      setCityMatches(list);
      if (list.length === 0) {
        setCityError(`Kabupaten/kota "${keyword}" tidak ditemukan.`);
      }
    } catch {
      setCityError("Gagal mencari daftar kota. Periksa koneksi internet Anda.");
    } finally {
      setCitySearching(false);
    }
  }

  function onUseBrowserGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast.error("Peramban ini tidak mendukung deteksi lokasi GPS.");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue("latitude", Number(pos.coords.latitude.toFixed(5)), { shouldDirty: true, shouldValidate: true });
        setValue("longitude", Number(pos.coords.longitude.toFixed(5)), { shouldDirty: true, shouldValidate: true });
        if (pos.coords.altitude !== null && Number.isFinite(pos.coords.altitude)) {
          setValue("elevationM", Math.round(pos.coords.altitude), { shouldDirty: true, shouldValidate: true });
        }
        setGpsBusy(false);
        showToast.info("Koordinat lokasi saat ini diisikan. Tekan Simpan Profil Masjid untuk menerapkan.");
      },
      () => {
        setGpsBusy(false);
        showToast.error("Gagal mengambil lokasi GPS. Pastikan izin lokasi pada peramban diaktifkan.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const activePreviewLogo = stagedLogo?.previewUrl || mosqueData.config.logoUrl;

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={isDirty || Boolean(stagedLogo)} />

      <PageHeader
        title="Profil & Logo Masjid"
        subtitle="Atur nama masjid, alamat singkat, logo resmi yang tampil di pojok kiri atas TV, dan lokasi jadwal sholat."
      />

      {remoteUpdatedWhileDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline/30 bg-surface-container px-4 py-3 text-sm text-on-surface">
          <span>Data profil masjid baru saja diperbarui oleh pengurus lain. Muat ulang agar selaras?</span>
          <Button type="button" onClick={reloadFromRemote}>
            Muat Ulang Data Terbaru
          </Button>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr] xl:items-start">
        {/* Left Column: Forms */}
        <div className="space-y-6">
          {/* Logo Upload Card */}
          <SectionCard
            title="Logo Resmi Masjid"
            description="Logo tampil di bingkai ivory pada header TV Android & navigasi portal."
            icon={ImagePlus}
            badge={stagedLogo ? <Badge tone="success">Pratinjau logo baru belum disimpan</Badge> : null}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D9B45B]/50 bg-[#FFFDF8] p-1.5 shadow-xs">
                {activePreviewLogo ? (
                  <img
                    src={activePreviewLogo}
                    alt={`Logo ${mosqueData.config.name}`}
                    width={96}
                    height={96}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="px-2 text-center text-xs font-semibold text-[#3B4F43]">
                    Belum ada logo
                  </span>
                )}
              </div>
              <div className="relative space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="logo-upload-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={logoBusy}
                    onChange={(e) => void onPickLogoFile(e)}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor="logo-upload-input"
                    className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface-container px-4 py-2 text-sm font-bold text-on-surface transition-colors hover:bg-surface-container-high peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
                  >
                    {logoBusy ? "Memproses gambar..." : "Pilih Gambar Logo"}
                  </label>

                  {stagedLogo ? (
                    <>
                      <Button
                        type="button"
                        disabled={logoBusy}
                        onClick={() => void onConfirmLogoUpload()}
                      >
                        {logoBusy ? "Mengunggah..." : "Pakai Logo Ini"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={logoBusy}
                        onClick={discardStagedLogo}
                      >
                        Batal
                      </Button>
                    </>
                  ) : null}
                </div>
                <p className="text-xs text-on-surface-variant">
                  Format JPG atau PNG. Ukuran gambar otomatis diperkecil agar cepat dimuat di layar TV.
                </p>
              </div>
            </div>
          </SectionCard>

          {/* Identity & Coordinates Form */}
          <form onSubmit={handleSubmit(onSaveProfile)} noValidate className="space-y-6">
            <SectionCard
              title="Identitas & Lokasi Jadwal Sholat"
              description="Data ini disinkronkan ke layar Android TV dan kepala surat laporan kas."
              icon={Building2}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <FormField id="cfg-name" label="Nama Resmi Masjid" error={errors.name?.message}>
                  <input id="cfg-name" type="text" className={inputClassName} {...register("name")} />
                </FormField>

                <FormField id="cfg-address" label="Alamat Singkat" error={errors.address?.message}>
                  <input id="cfg-address" type="text" className={inputClassName} {...register("address")} />
                </FormField>
              </div>

              {/* City Selection */}
              <div className="noor-card-muted space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface">Kabupaten / Kota Jadwal Sholat</h3>
                    <p className="text-xs text-on-surface-variant">
                      Kota aktif saat ini:{" "}
                      <strong className="text-primary">{watchedCityName || "KAB. PURWAKARTA"}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-1">
                    <label htmlFor="city-search-input" className="block text-xs font-semibold text-on-surface-variant">
                      Ganti Kabupaten / Kota
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                        aria-hidden="true"
                      />
                      <input
                        id="city-search-input"
                        type="text"
                        value={cityQuery}
                        onChange={(e) => setCityQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void onSearchCity();
                          }
                        }}
                        placeholder="Ketik nama kota, mis. purwakarta atau bandung"
                        className={`${inputClassName} pl-9`}
                      />
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={citySearching}
                    onClick={() => void onSearchCity()}
                    className="min-h-12 shrink-0"
                  >
                    {citySearching ? "Mencari..." : "Cari Kota"}
                  </Button>
                </div>

                {cityError ? <StatusBanner kind="error" message={cityError} /> : null}

                {cityMatches.length > 0 ? (
                  <ul className="space-y-1.5 pt-1">
                    {cityMatches.map((city) => (
                      <li key={city.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setValue("myquranCityId", city.id, { shouldDirty: true, shouldValidate: true });
                            setValue("myquranCityName", city.lokasi, { shouldDirty: true });
                            setCityMatches([]);
                            setCityQuery("");
                            setCityError(null);
                          }}
                          className="flex min-h-11 w-full items-center justify-between rounded-[10px] border border-primary/25 bg-surface px-3.5 py-2 text-left text-sm transition-colors hover:bg-secondary-container"
                        >
                          <span className="font-semibold text-on-surface">{city.lokasi}</span>
                          <span className="text-xs font-bold text-primary">Pilih</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <AnimatedDisclosure summary="Detail teknis kode kota jadwal" className="pt-1 text-xs text-on-surface-variant">
                  <div className="space-y-2 rounded-[10px] border border-outline/20 bg-surface p-3">
                    <FormField
                      id="cfg-city-id"
                      label="Kode Kota Jadwal Sholat"
                      hint="Terisi otomatis saat memilih kota di atas."
                      error={errors.myquranCityId?.message}
                    >
                      <input
                        id="cfg-city-id"
                        type="text"
                        className={`${inputClassName} font-mono text-sm`}
                        {...register("myquranCityId")}
                      />
                    </FormField>
                    <p className="font-mono text-xs text-on-surface-variant">ID aktif: {watchedCityId}</p>
                  </div>
                </AnimatedDisclosure>
              </div>

              {/* Astronomical Coordinates */}
              <div className="noor-card-muted space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface">Titik Lokasi Masjid (Cadangan Offline)</h3>
                    <p className="text-xs text-on-surface-variant">
                      Dipakai TV untuk menghitung jadwal sholat secara mandiri saat internet terputus.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {Number.isFinite(watchedLat) && Number.isFinite(watchedLng) ? (
                      <a
                        href={`https://www.google.com/maps?q=${watchedLat},${watchedLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-outline/35 bg-surface px-3.5 text-xs font-bold text-primary transition-colors hover:bg-surface-container"
                      >
                        <span>Cek di Peta</span>
                      </a>
                    ) : null}
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={gpsBusy}
                      onClick={onUseBrowserGps}
                      className="text-xs"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{gpsBusy ? "Mendeteksi GPS..." : "Gunakan Lokasi Saat Ini"}</span>
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField id="cfg-lat" label="Lintang (Latitude)" error={errors.latitude?.message}>
                    <input
                      id="cfg-lat"
                      type="number"
                      step="0.0001"
                      className={`${inputClassName} font-mono tabular-nums`}
                      {...register("latitude", { valueAsNumber: true })}
                    />
                  </FormField>

                  <FormField id="cfg-lng" label="Bujur (Longitude)" error={errors.longitude?.message}>
                    <input
                      id="cfg-lng"
                      type="number"
                      step="0.0001"
                      className={`${inputClassName} font-mono tabular-nums`}
                      {...register("longitude", { valueAsNumber: true })}
                    />
                  </FormField>

                  <FormField id="cfg-elev" label="Ketinggian Tanah (mdpl)" error={errors.elevationM?.message}>
                    <input
                      id="cfg-elev"
                      type="number"
                      className={`${inputClassName} font-mono tabular-nums`}
                      {...register("elevationM", { valueAsNumber: true })}
                    />
                  </FormField>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Menyimpan..." : "Simpan Profil Masjid"}
                </Button>
              </div>
            </SectionCard>

            <UnsavedChangesBar
              dirty={isDirty}
              busy={isSubmitting}
              saveLabel="Simpan Profil Masjid"
              onDiscard={() => remoteValues && reset(remoteValues)}
            />
          </form>
        </div>

        {/* Right Column: Sticky Live 16:9 TV Header Preview */}
        <div className="noor-card p-5 xl:sticky xl:top-6">
          <TvPreviewFrame
            label="Pratinjau Langsung Header Layar TV"
            mosqueName={watchedName?.trim() || mosqueData.config.name}
            mosqueAddress={watchedAddress?.trim() || mosqueData.config.address}
            logoUrl={activePreviewLogo}
          >
            <div className="space-y-1 text-center">
              <p className="text-[10px] font-bold tracking-wider text-[#145A41] uppercase sm:text-xs">
                Identitas Masjid di Layar TV
              </p>
              <p className="text-xs font-bold text-[#11241B] sm:text-sm">
                {watchedName?.trim() || mosqueData.config.name}
              </p>
              <p className="text-[11px] text-[#3B4F43] sm:text-xs">
                {watchedAddress?.trim() || mosqueData.config.address}
              </p>
            </div>
          </TvPreviewFrame>
        </div>
      </div>
    </div>
  );
}
