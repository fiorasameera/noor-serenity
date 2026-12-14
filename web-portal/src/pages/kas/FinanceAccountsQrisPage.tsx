import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, ImagePlus, Landmark, QrCode, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { ref, update } from "firebase/database";
import { z } from "zod";
import {
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
  UnsavedChangesBar,
} from "../../components/FormControls";
import { ErrorState, LoadingState, StatusBanner } from "../../components/StateViews";
import { usePublicSiteNode } from "../../hooks/usePublicSiteNode";
import { useSyncedFormState } from "../../hooks/useSyncedFormState";
import { UnsavedChangesPrompt } from "../../hooks/useUnsavedChangesGuard";
import { sha256Hex } from "../../lib/crypto";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { compressImageToWebP } from "../../lib/mediaProcessor";
import { deleteFromMosqueStorage, uploadToMosqueStorage } from "../../lib/supabase";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { PublicAccountsAndQris } from "../../types/publicSite";

const accountsSchema = z.object({
  primaryBankName: z.string().trim().min(2, "Nama bank utama wajib diisi.").max(80),
  primaryAccountNumber: z.string().trim().min(4, "Nomor rekening utama wajib diisi.").max(40),
  primaryAccountHolder: z.string().trim().min(2, "Nama pemilik rekening wajib diisi.").max(100),
  primaryPurpose: z.string().trim().min(2, "Peruntukan rekening wajib diisi.").max(140),
  primaryQrisMerchant: z.string().trim().min(2, "Nama merchant QRIS utama wajib diisi.").max(100),
  primaryQrisNmid: z.string().trim().max(40),
  primaryQrisCity: z.string().trim().min(2, "Kota QRIS wajib diisi.").max(60),
  baznasBankName: z.string().trim().min(2, "Nama bank BAZNAS wajib diisi.").max(80),
  baznasAccountNumber: z.string().trim().min(4, "Nomor rekening BAZNAS wajib diisi.").max(40),
  baznasAccountHolder: z.string().trim().min(2, "Nama pemilik rekening BAZNAS wajib diisi.").max(100),
  baznasPurpose: z.string().trim().min(2, "Peruntukan rekening BAZNAS wajib diisi.").max(140),
  baznasQrisMerchant: z.string().trim().min(2, "Nama merchant QRIS BAZNAS wajib diisi.").max(100),
  baznasQrisNmid: z.string().trim().max(40),
  baznasQrisCity: z.string().trim().min(2, "Kota QRIS BAZNAS wajib diisi.").max(60),
  treasurerName: z.string().trim().min(2, "Nama bendahara konfirmasi wajib diisi.").max(100),
  treasurerWhatsapp: z
    .string()
    .trim()
    .regex(/^62[0-9]{8,14}$/, "Nomor WA harus berawalan 62 tanpa spasi/tanda + (contoh: 6281234567890)."),
});

type AccountsFormValues = z.infer<typeof accountsSchema>;

interface StagedQrisImage {
  file: File;
  previewUrl: string;
  hash: string;
}

const DEFAULT_VALUES: AccountsFormValues = {
  primaryBankName: "Bank Syariah Indonesia (BSI)",
  primaryAccountNumber: "7188 2026 01",
  primaryAccountHolder: "DKM Masjid Jami Royal Campaka",
  primaryPurpose: "Infak Operasional, Kotak Amal & Program Dakwah",
  primaryQrisMerchant: "MASJID JAMI ROYAL CAMPAKA",
  primaryQrisNmid: "ID1020268841181",
  primaryQrisCity: "KAB. PURWAKARTA",
  baznasBankName: "Bank Syariah Indonesia (BSI) — UPZ",
  baznasAccountNumber: "7188 2026 99",
  baznasAccountHolder: "UPZ Masjid Jami Royal Campaka",
  baznasPurpose: "Zakat Maal, Zakat Fitrah, Wakaf & Santunan Yatim",
  baznasQrisMerchant: "UPZ BAZNAS ROYAL CAMPAKA",
  baznasQrisNmid: "ID1020268841182",
  baznasQrisCity: "KAB. PURWAKARTA",
  treasurerName: "Bendahara DKM Masjid Jami Royal Campaka",
  treasurerWhatsapp: "6281234567890",
};

function buildAccountsPayload(
  values: AccountsFormValues,
  remoteData: PublicAccountsAndQris | null,
  overrides?: {
    primaryQrisImageUrl?: string;
    primaryQrisStoragePath?: string;
    baznasQrisImageUrl?: string;
    baznasQrisStoragePath?: string;
  },
): PublicAccountsAndQris {
  const nowMs = Date.now();
  const pUrl =
    overrides?.primaryQrisImageUrl !== undefined
      ? overrides.primaryQrisImageUrl
      : remoteData?.primaryQris?.imageUrl;
  const pPath =
    overrides?.primaryQrisStoragePath !== undefined
      ? overrides.primaryQrisStoragePath
      : remoteData?.primaryQris?.imageStoragePath;
  const bUrl =
    overrides?.baznasQrisImageUrl !== undefined
      ? overrides.baznasQrisImageUrl
      : remoteData?.baznasQris?.imageUrl;
  const bPath =
    overrides?.baznasQrisStoragePath !== undefined
      ? overrides.baznasQrisStoragePath
      : remoteData?.baznasQris?.imageStoragePath;

  return {
    primaryBank: {
      id: "bsi-operasional",
      bankName: values.primaryBankName,
      accountNumber: values.primaryAccountNumber,
      accountHolder: values.primaryAccountHolder,
      purpose: values.primaryPurpose,
    },
    primaryQris: {
      merchantName: values.primaryQrisMerchant,
      nmid: values.primaryQrisNmid,
      city: values.primaryQrisCity,
      ...(pUrl ? { imageUrl: pUrl } : {}),
      ...(pPath ? { imageStoragePath: pPath } : {}),
    },
    baznasBank: {
      id: "bsi-ziswaf",
      bankName: values.baznasBankName,
      accountNumber: values.baznasAccountNumber,
      accountHolder: values.baznasAccountHolder,
      purpose: values.baznasPurpose,
    },
    baznasQris: {
      merchantName: values.baznasQrisMerchant,
      nmid: values.baznasQrisNmid,
      city: values.baznasQrisCity,
      ...(bUrl ? { imageUrl: bUrl } : {}),
      ...(bPath ? { imageStoragePath: bPath } : {}),
    },
    treasurerName: values.treasurerName,
    treasurerWhatsapp: values.treasurerWhatsapp,
    updatedAt: nowMs,
  };
}

export function FinanceAccountsQrisPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const { data: remoteData, loading, error, retry } = usePublicSiteNode<PublicAccountsAndQris>(
    activeMosqueId,
    "cmsFinance/accountsAndQris",
  );

  const [primaryStaged, setPrimaryStaged] = useState<StagedQrisImage | null>(null);
  const [baznasStaged, setBaznasStaged] = useState<StagedQrisImage | null>(null);
  const [qrisBusy, setQrisBusy] = useState<"primary" | "baznas" | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AccountsFormValues>({
    resolver: zodResolver(accountsSchema),
  });

  const remoteValues = useMemo<AccountsFormValues | null>(() => {
    if (loading || !mosqueData) return null;
    if (!remoteData) {
      return {
        ...DEFAULT_VALUES,
        treasurerName: mosqueData.config.financeDisplay?.treasurerName || DEFAULT_VALUES.treasurerName,
      };
    }
    return {
      primaryBankName: remoteData.primaryBank?.bankName || DEFAULT_VALUES.primaryBankName,
      primaryAccountNumber: remoteData.primaryBank?.accountNumber || DEFAULT_VALUES.primaryAccountNumber,
      primaryAccountHolder: remoteData.primaryBank?.accountHolder || DEFAULT_VALUES.primaryAccountHolder,
      primaryPurpose: remoteData.primaryBank?.purpose || DEFAULT_VALUES.primaryPurpose,
      primaryQrisMerchant: remoteData.primaryQris?.merchantName || DEFAULT_VALUES.primaryQrisMerchant,
      primaryQrisNmid: remoteData.primaryQris?.nmid ?? DEFAULT_VALUES.primaryQrisNmid,
      primaryQrisCity: remoteData.primaryQris?.city || DEFAULT_VALUES.primaryQrisCity,
      baznasBankName: remoteData.baznasBank?.bankName || DEFAULT_VALUES.baznasBankName,
      baznasAccountNumber: remoteData.baznasBank?.accountNumber || DEFAULT_VALUES.baznasAccountNumber,
      baznasAccountHolder: remoteData.baznasBank?.accountHolder || DEFAULT_VALUES.baznasAccountHolder,
      baznasPurpose: remoteData.baznasBank?.purpose || DEFAULT_VALUES.baznasPurpose,
      baznasQrisMerchant: remoteData.baznasQris?.merchantName || DEFAULT_VALUES.baznasQrisMerchant,
      baznasQrisNmid: remoteData.baznasQris?.nmid ?? DEFAULT_VALUES.baznasQrisNmid,
      baznasQrisCity: remoteData.baznasQris?.city || DEFAULT_VALUES.baznasQrisCity,
      treasurerName: remoteData.treasurerName || DEFAULT_VALUES.treasurerName,
      treasurerWhatsapp: remoteData.treasurerWhatsapp || DEFAULT_VALUES.treasurerWhatsapp,
    };
  }, [loading, mosqueData, remoteData]);

  const snapshotKey = remoteValues ? JSON.stringify(remoteValues) : "";

  const { remoteUpdatedWhileDirty, markSelfSaved, reloadFromRemote } = useSyncedFormState({
    snapshotKey,
    values: remoteValues,
    isDirty,
    reset,
  });

  useEffect(() => {
    return () => {
      if (primaryStaged?.previewUrl) URL.revokeObjectURL(primaryStaged.previewUrl);
      if (baznasStaged?.previewUrl) URL.revokeObjectURL(baznasStaged.previewUrl);
    };
  }, [primaryStaged, baznasStaged]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="form" label="Memuat data rekening dan QRIS masjid..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Rekening & QRIS" description={error} onRetry={retry} />;
  }

  async function onSaveForm(values: AccountsFormValues) {
    if (!activeMosqueId) return;
    try {
      markSelfSaved();
      const payload = buildAccountsPayload(values, remoteData);
      await update(ref(db), {
        [`publicSites/${activeMosqueId}/cmsFinance/accountsAndQris`]: payload,
        [`publicSites/${activeMosqueId}/updatedAt`]: payload.updatedAt,
      });
      showToast.success("Rekening Utama, Rekening BAZNAS, dan info QRIS berhasil disimpan.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan data Rekening & QRIS."));
    }
  }

  async function onPickQrisFile(kind: "primary" | "baznas", e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setQrisBusy(kind);
    try {
      const webpFile = await compressImageToWebP(file, 1024);
      const hash = await sha256Hex(webpFile);
      const previewUrl = URL.createObjectURL(webpFile);
      const setter = kind === "primary" ? setPrimaryStaged : setBaznasStaged;
      setter((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { file: webpFile, previewUrl, hash };
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memproses gambar QRIS."));
    } finally {
      setQrisBusy(null);
    }
  }

  async function onConfirmUploadQris(kind: "primary" | "baznas", currentValues: AccountsFormValues) {
    if (!activeMosqueId) return;
    const staged = kind === "primary" ? primaryStaged : baznasStaged;
    if (!staged) return;

    setQrisBusy(kind);
    const oldPath =
      kind === "primary" ? remoteData?.primaryQris?.imageStoragePath : remoteData?.baznasQris?.imageStoragePath;

    try {
      const uploaded = await uploadToMosqueStorage({
        mosqueId: activeMosqueId,
        sha256: staged.hash,
        file: staged.file,
        ext: "webp",
        mimeType: "image/webp",
        scope: "qris",
      });

      const payload = buildAccountsPayload(
        currentValues,
        remoteData,
        kind === "primary"
          ? { primaryQrisImageUrl: uploaded.publicUrl, primaryQrisStoragePath: uploaded.path }
          : { baznasQrisImageUrl: uploaded.publicUrl, baznasQrisStoragePath: uploaded.path },
      );

      await update(ref(db), {
        [`publicSites/${activeMosqueId}/cmsFinance/accountsAndQris`]: payload,
        [`publicSites/${activeMosqueId}/updatedAt`]: payload.updatedAt,
      });

      if (oldPath && oldPath !== uploaded.path) {
        await deleteFromMosqueStorage(activeMosqueId, oldPath).catch(() => undefined);
      }

      if (kind === "primary") {
        setPrimaryStaged((prev) => {
          if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
          return null;
        });
      } else {
        setBaznasStaged((prev) => {
          if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
          return null;
        });
      }
      showToast.success(`Gambar ${kind === "primary" ? "QRIS Utama" : "QRIS BAZNAS"} berhasil diunggah.`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengunggah gambar QRIS."));
    } finally {
      setQrisBusy(null);
    }
  }

  async function onRemoveQrisImage(kind: "primary" | "baznas", currentValues: AccountsFormValues) {
    if (!activeMosqueId) return;
    const oldPath =
      kind === "primary" ? remoteData?.primaryQris?.imageStoragePath : remoteData?.baznasQris?.imageStoragePath;
    setQrisBusy(kind);
    try {
      const payload = buildAccountsPayload(
        currentValues,
        remoteData,
        kind === "primary"
          ? { primaryQrisImageUrl: "", primaryQrisStoragePath: "" }
          : { baznasQrisImageUrl: "", baznasQrisStoragePath: "" },
      );
      await update(ref(db), {
        [`publicSites/${activeMosqueId}/cmsFinance/accountsAndQris`]: payload,
        [`publicSites/${activeMosqueId}/updatedAt`]: payload.updatedAt,
      });
      if (oldPath) {
        await deleteFromMosqueStorage(activeMosqueId, oldPath).catch(() => undefined);
      }
      showToast.info(`Gambar ${kind === "primary" ? "QRIS Utama" : "QRIS BAZNAS"} dihapus.`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menghapus gambar QRIS."));
    } finally {
      setQrisBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={isDirty} />

      <PageHeader
        title="Rekening & QRIS Masjid"
        subtitle="Kelola Rekening Utama, QRIS Utama, Rekening BAZNAS, serta QRIS BAZNAS yang ditampilkan di halaman donasi Web Publik."
      />

      {!remoteData ? (
        <StatusBanner
          kind="info"
          message="Saat ini menampilkan data contoh awal. Simpan formulir ini setelah mengganti nomor rekening dan mengunggah gambar QRIS resmi masjid."
        />
      ) : null}

      {remoteUpdatedWhileDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline/30 bg-surface-container px-4 py-3 text-sm text-on-surface">
          <span>Data Rekening & QRIS baru saja diperbarui oleh pengurus lain. Muat ulang?</span>
          <Button type="button" onClick={reloadFromRemote}>
            Muat Ulang Data Terbaru
          </Button>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSaveForm)} noValidate className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-2">
          {/* Rekening & QRIS Utama */}
          <SectionCard
            title="Rekening & QRIS Utama (Operasional DKM)"
            description="Digunakan untuk infak operasional masjid, kotak amal digital, dan program dakwah."
            icon={Landmark}
          >
            <FormField id="p-bank" label="Nama Bank Utama" error={errors.primaryBankName?.message}>
              <input id="p-bank" type="text" className={inputClassName} {...register("primaryBankName")} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="p-acc" label="Nomor Rekening Utama" error={errors.primaryAccountNumber?.message}>
                <input
                  id="p-acc"
                  type="text"
                  className={`${inputClassName} font-mono tabular-nums`}
                  {...register("primaryAccountNumber")}
                />
              </FormField>
              <FormField id="p-holder" label="Atas Nama Rekening" error={errors.primaryAccountHolder?.message}>
                <input id="p-holder" type="text" className={inputClassName} {...register("primaryAccountHolder")} />
              </FormField>
            </div>
            <FormField id="p-purpose" label="Peruntukan" error={errors.primaryPurpose?.message}>
              <input id="p-purpose" type="text" className={inputClassName} {...register("primaryPurpose")} />
            </FormField>

            <div className="border-t border-outline/15 pt-4 space-y-4">
              <p className="text-xs font-bold tracking-wider text-primary uppercase">Detail QRIS Utama</p>
              <FormField id="p-qris-m" label="Nama Merchant QRIS Utama" error={errors.primaryQrisMerchant?.message}>
                <input id="p-qris-m" type="text" className={inputClassName} {...register("primaryQrisMerchant")} />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="p-qris-nmid" label="NMID QRIS Utama" error={errors.primaryQrisNmid?.message}>
                  <input
                    id="p-qris-nmid"
                    type="text"
                    className={`${inputClassName} font-mono`}
                    {...register("primaryQrisNmid")}
                  />
                </FormField>
                <FormField id="p-qris-city" label="Kota Merchant" error={errors.primaryQrisCity?.message}>
                  <input id="p-qris-city" type="text" className={inputClassName} {...register("primaryQrisCity")} />
                </FormField>
              </div>

              <div className="rounded-xl border border-outline/25 bg-surface-container/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {primaryStaged?.previewUrl || remoteData?.primaryQris?.imageUrl ? (
                      <img
                        src={primaryStaged?.previewUrl || remoteData?.primaryQris?.imageUrl}
                        alt="Pratinjau QRIS Utama"
                        className="h-20 w-20 rounded-xl border border-outline/25 bg-white object-contain p-1"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-outline/40 bg-surface text-on-surface-variant">
                        <QrCode className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-on-surface">Gambar QRIS Utama</p>
                      <p className="text-on-surface-variant">
                        {primaryStaged
                          ? "Siap diunggah (klik Terapkan Gambar QRIS)."
                          : remoteData?.primaryQris?.imageUrl
                            ? "Gambar QRIS resmi aktif di Web Publik."
                            : "Belum diunggah (masih memakai ilustrasi prototipe)."}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-primary/35 bg-surface px-3.5 text-xs font-bold text-primary hover:bg-secondary-container/40">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>Pilih Gambar QRIS Utama</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={qrisBusy !== null}
                      onChange={(e) => void onPickQrisFile("primary", e)}
                    />
                  </label>
                  {primaryStaged ? (
                    <Button
                      type="button"
                      disabled={qrisBusy !== null}
                      onClick={() => void handleSubmit((vals) => onConfirmUploadQris("primary", vals))()}
                    >
                      {qrisBusy === "primary" ? "Mengunggah..." : "Terapkan Gambar QRIS"}
                    </Button>
                  ) : null}
                  {remoteData?.primaryQris?.imageUrl && !primaryStaged ? (
                    <Button
                      type="button"
                      variant="danger"
                      disabled={qrisBusy !== null}
                      onClick={() => void handleSubmit((vals) => onRemoveQrisImage("primary", vals))()}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>Hapus Gambar</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Rekening & QRIS BAZNAS */}
          <SectionCard
            title="Rekening & QRIS BAZNAS / UPZ"
            description="Digunakan khusus untuk penyaluran Zakat Maal, Zakat Fitrah, Wakaf & Santunan Yatim."
            icon={Building2}
          >
            <FormField id="b-bank" label="Nama Bank BAZNAS / UPZ" error={errors.baznasBankName?.message}>
              <input id="b-bank" type="text" className={inputClassName} {...register("baznasBankName")} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="b-acc" label="Nomor Rekening BAZNAS" error={errors.baznasAccountNumber?.message}>
                <input
                  id="b-acc"
                  type="text"
                  className={`${inputClassName} font-mono tabular-nums`}
                  {...register("baznasAccountNumber")}
                />
              </FormField>
              <FormField id="b-holder" label="Atas Nama Rekening BAZNAS" error={errors.baznasAccountHolder?.message}>
                <input id="b-holder" type="text" className={inputClassName} {...register("baznasAccountHolder")} />
              </FormField>
            </div>
            <FormField id="b-purpose" label="Peruntukan" error={errors.baznasPurpose?.message}>
              <input id="b-purpose" type="text" className={inputClassName} {...register("baznasPurpose")} />
            </FormField>

            <div className="border-t border-outline/15 pt-4 space-y-4">
              <p className="text-xs font-bold tracking-wider text-primary uppercase">Detail QRIS BAZNAS / UPZ</p>
              <FormField id="b-qris-m" label="Nama Merchant QRIS BAZNAS" error={errors.baznasQrisMerchant?.message}>
                <input id="b-qris-m" type="text" className={inputClassName} {...register("baznasQrisMerchant")} />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="b-qris-nmid" label="NMID QRIS BAZNAS" error={errors.baznasQrisNmid?.message}>
                  <input
                    id="b-qris-nmid"
                    type="text"
                    className={`${inputClassName} font-mono`}
                    {...register("baznasQrisNmid")}
                  />
                </FormField>
                <FormField id="b-qris-city" label="Kota Merchant BAZNAS" error={errors.baznasQrisCity?.message}>
                  <input id="b-qris-city" type="text" className={inputClassName} {...register("baznasQrisCity")} />
                </FormField>
              </div>

              <div className="rounded-xl border border-outline/25 bg-surface-container/60 p-4 space-y-3">
                <div className="flex items-center gap-3">
                  {baznasStaged?.previewUrl || remoteData?.baznasQris?.imageUrl ? (
                    <img
                      src={baznasStaged?.previewUrl || remoteData?.baznasQris?.imageUrl}
                      alt="Pratinjau QRIS BAZNAS"
                      className="h-20 w-20 rounded-xl border border-outline/25 bg-white object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-outline/40 bg-surface text-on-surface-variant">
                      <QrCode className="h-8 w-8" aria-hidden="true" />
                    </div>
                  )}
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-on-surface">Gambar QRIS BAZNAS / UPZ</p>
                    <p className="text-on-surface-variant">
                      {baznasStaged
                        ? "Siap diunggah (klik Terapkan Gambar QRIS)."
                        : remoteData?.baznasQris?.imageUrl
                          ? "Gambar QRIS BAZNAS resmi aktif di Web Publik."
                          : "Belum diunggah (masih memakai ilustrasi prototipe)."}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-primary/35 bg-surface px-3.5 text-xs font-bold text-primary hover:bg-secondary-container/40">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>Pilih Gambar QRIS BAZNAS</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={qrisBusy !== null}
                      onChange={(e) => void onPickQrisFile("baznas", e)}
                    />
                  </label>
                  {baznasStaged ? (
                    <Button
                      type="button"
                      disabled={qrisBusy !== null}
                      onClick={() => void handleSubmit((vals) => onConfirmUploadQris("baznas", vals))()}
                    >
                      {qrisBusy === "baznas" ? "Mengunggah..." : "Terapkan Gambar QRIS"}
                    </Button>
                  ) : null}
                  {remoteData?.baznasQris?.imageUrl && !baznasStaged ? (
                    <Button
                      type="button"
                      variant="danger"
                      disabled={qrisBusy !== null}
                      onClick={() => void handleSubmit((vals) => onRemoveQrisImage("baznas", vals))()}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>Hapus Gambar</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        <SectionCard
          title="Kontak Konfirmasi Transfer & Donasi"
          description="Muncul di bawah kartu Rekening & QRIS untuk konfirmasi bukti transfer jamaah via WhatsApp."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="tr-name" label="Nama Bendahara / Konfirmasi" error={errors.treasurerName?.message}>
              <input id="tr-name" type="text" className={inputClassName} {...register("treasurerName")} />
            </FormField>
            <FormField
              id="tr-wa"
              label="Nomor WhatsApp Konfirmasi (Format 628...)"
              hint="Contoh: 6281234567890"
              error={errors.treasurerWhatsapp?.message}
            >
              <input
                id="tr-wa"
                type="text"
                className={`${inputClassName} font-mono tabular-nums`}
                {...register("treasurerWhatsapp")}
              />
            </FormField>
          </div>
          <div className="flex justify-end pt-1">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : "Simpan Rekening & QRIS"}
            </Button>
          </div>
        </SectionCard>

        <UnsavedChangesBar
          dirty={isDirty}
          busy={isSubmitting}
          saveLabel="Simpan Rekening & QRIS"
          onDiscard={() => remoteValues && reset(remoteValues)}
        />
      </form>
    </div>
  );
}
