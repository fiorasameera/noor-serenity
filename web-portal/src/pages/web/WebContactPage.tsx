import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, PhoneCall } from "lucide-react";
import { useMemo } from "react";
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
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { PublicContactInfo } from "../../types/publicSite";

const contactSchema = z.object({
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^62[0-9]{8,14}$/, "Nomor WhatsApp harus berawalan 62 tanpa spasi/tanda + (mis. 6281234567890)."),
  phoneDisplay: z.string().trim().min(6, "Format tampilan nomor telepon wajib diisi.").max(30),
  email: z.string().trim().email("Masukkan alamat email yang valid.").max(120),
  instagramHandle: z.string().trim().min(2, "Handle Instagram wajib diisi.").max(60),
  instagramUrl: z.string().trim().url("URL Instagram harus diawali https://").max(200),
  addressLine1: z.string().trim().min(4, "Alamat baris 1 wajib diisi.").max(140),
  addressLine2: z.string().trim().min(4, "Alamat baris 2 wajib diisi.").max(140),
  secretariatHours: z.string().trim().min(4, "Jam layanan sekretariat wajib diisi.").max(100),
  mapLandmarkNote: z.string().trim().max(160),
  googleMapsUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "URL Google Maps harus diawali https://"),
});

type ContactFormValues = z.infer<typeof contactSchema>;

const DEFAULT_CONTACT: ContactFormValues = {
  whatsappNumber: "6281234567890",
  phoneDisplay: "+62 812-3456-7890",
  email: "dkm@masjidroyalcampaka.or.id",
  instagramHandle: "@masjidroyalcampaka",
  instagramUrl: "https://instagram.com/masjidroyalcampaka",
  addressLine1: "Kawasan Perumahan Royal Campaka Blok Utama",
  addressLine2: "Kec. Campaka, Kab. Purwakarta, Jawa Barat 41181",
  secretariatHours: "Senin – Ahad • 08:00 – 17:00 WIB",
  mapLandmarkNote: "±5 menit dari Gerbang Tol Sadang • Akses Jl. Raya Campaka",
  googleMapsUrl: "https://maps.google.com/?q=-6.5112686,107.4869666",
};

async function saveContactToRtdb(mosqueId: string, values: ContactFormValues): Promise<void> {
  const nowMs = Date.now();
  const payload: PublicContactInfo = {
    whatsappNumber: values.whatsappNumber,
    phoneDisplay: values.phoneDisplay,
    email: values.email,
    instagramHandle: values.instagramHandle,
    instagramUrl: values.instagramUrl,
    addressLine1: values.addressLine1,
    addressLine2: values.addressLine2,
    secretariatHours: values.secretariatHours,
    ...(values.mapLandmarkNote.trim() ? { mapLandmarkNote: values.mapLandmarkNote.trim() } : {}),
    ...(values.googleMapsUrl.trim() ? { googleMapsUrl: values.googleMapsUrl.trim() } : {}),
    updatedAt: nowMs,
  };
  await update(ref(db), {
    [`publicSites/${mosqueId}/cms/contact`]: payload,
    [`publicSites/${mosqueId}/updatedAt`]: nowMs,
  });
}

export function WebContactPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const { data: remoteData, loading, error, retry } = usePublicSiteNode<PublicContactInfo>(
    activeMosqueId,
    "cms/contact",
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const remoteValues = useMemo<ContactFormValues | null>(() => {
    if (loading || !mosqueData) return null;
    if (!remoteData) return DEFAULT_CONTACT;
    return {
      whatsappNumber: remoteData.whatsappNumber || DEFAULT_CONTACT.whatsappNumber,
      phoneDisplay: remoteData.phoneDisplay || DEFAULT_CONTACT.phoneDisplay,
      email: remoteData.email || DEFAULT_CONTACT.email,
      instagramHandle: remoteData.instagramHandle || DEFAULT_CONTACT.instagramHandle,
      instagramUrl: remoteData.instagramUrl || DEFAULT_CONTACT.instagramUrl,
      addressLine1: remoteData.addressLine1 || DEFAULT_CONTACT.addressLine1,
      addressLine2: remoteData.addressLine2 || DEFAULT_CONTACT.addressLine2,
      secretariatHours: remoteData.secretariatHours || DEFAULT_CONTACT.secretariatHours,
      mapLandmarkNote: remoteData.mapLandmarkNote ?? DEFAULT_CONTACT.mapLandmarkNote,
      googleMapsUrl: remoteData.googleMapsUrl ?? DEFAULT_CONTACT.googleMapsUrl,
    };
  }, [loading, mosqueData, remoteData]);

  const snapshotKey = remoteValues ? JSON.stringify(remoteValues) : "";
  const { remoteUpdatedWhileDirty, markSelfSaved, reloadFromRemote } = useSyncedFormState({
    snapshotKey,
    values: remoteValues,
    isDirty,
    reset,
  });

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="form" label="Memuat informasi & kontak Web Publik..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Informasi & Kontak" description={error} onRetry={retry} />;
  }

  async function onSubmit(values: ContactFormValues) {
    if (!activeMosqueId) return;
    try {
      markSelfSaved();
      await saveContactToRtdb(activeMosqueId, values);
      showToast.success("Informasi WhatsApp, Email, Instagram & Alamat Web Publik berhasil disimpan.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan informasi kontak."));
    }
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={isDirty} />

      <PageHeader
        title="Informasi & Kontak Masjid"
        subtitle="Atur nomor WhatsApp Sekretariat, Email resmi, Instagram, jam layanan, dan alamat lengkap yang tampil di Web Publik."
      />

      {!remoteData ? (
        <StatusBanner
          kind="info"
          message="Saat ini menampilkan kontak contoh. Nomor WhatsApp di bawah juga menjadi tujuan pesan otomatis ketika jamaah mengisi form Pendaftaran Kegiatan dan Peminjaman Aset di Web Publik."
        />
      ) : null}

      {remoteUpdatedWhileDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline/30 bg-surface-container px-4 py-3 text-sm text-on-surface">
          <span>Data Informasi & Kontak baru saja diubah oleh pengurus lain. Muat ulang?</span>
          <Button type="button" onClick={reloadFromRemote}>
            Muat Ulang Data Terbaru
          </Button>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        <SectionCard
          title="Kanal Komunikasi Resmi"
          description="Dipakai pada Footer, tombol Layanan ZISWAF, dan tujuan WhatsApp form Pendaftaran & Peminjaman Aset."
          icon={PhoneCall}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="c-wa"
              label="Nomor WhatsApp Sekretariat (Format 628...)"
              hint="Tanpa spasi atau tanda +. Contoh: 6281234567890"
              error={errors.whatsappNumber?.message}
            >
              <input
                id="c-wa"
                type="text"
                className={`${inputClassName} font-mono tabular-nums`}
                {...register("whatsappNumber")}
              />
            </FormField>
            <FormField
              id="c-phone"
              label="Format Tampilan Telepon / WA"
              hint="Teks yang ditampilkan di website (mis. +62 812-3456-7890)"
              error={errors.phoneDisplay?.message}
            >
              <input id="c-phone" type="text" className={inputClassName} {...register("phoneDisplay")} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="c-email" label="Email Resmi DKM" error={errors.email?.message}>
              <input id="c-email" type="email" className={inputClassName} {...register("email")} />
            </FormField>
            <FormField id="c-ig-handle" label="Username Instagram" error={errors.instagramHandle?.message}>
              <input id="c-ig-handle" type="text" className={inputClassName} {...register("instagramHandle")} />
            </FormField>
            <FormField id="c-ig-url" label="URL Profil Instagram" error={errors.instagramUrl?.message}>
              <input id="c-ig-url" type="url" className={inputClassName} {...register("instagramUrl")} />
            </FormField>
          </div>
        </SectionCard>

        <SectionCard
          title="Alamat Lengkap & Jam Sekretariat"
          description="Titik koordinat peta otomatis mengikuti data Lintang & Bujur di menu Signage TV → Profil & Logo."
          icon={MapPin}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="c-addr1" label="Alamat Baris 1" error={errors.addressLine1?.message}>
              <input id="c-addr1" type="text" className={inputClassName} {...register("addressLine1")} />
            </FormField>
            <FormField id="c-addr2" label="Alamat Baris 2 (Kecamatan, Kota, Kode Pos)" error={errors.addressLine2?.message}>
              <input id="c-addr2" type="text" className={inputClassName} {...register("addressLine2")} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="c-hours" label="Jam Layanan Sekretariat" error={errors.secretariatHours?.message}>
              <input id="c-hours" type="text" className={inputClassName} {...register("secretariatHours")} />
            </FormField>
            <FormField id="c-landmark" label="Catatan Akses / Patokan Lokasi" error={errors.mapLandmarkNote?.message}>
              <input id="c-landmark" type="text" className={inputClassName} {...register("mapLandmarkNote")} />
            </FormField>
          </div>

          <FormField
            id="c-gmaps"
            label="Tautan Google Maps (Opsional)"
            hint="Jika dikosongkan, tombol Buka di Google Maps otomatis memakai koordinat dari Profil Masjid."
            error={errors.googleMapsUrl?.message}
          >
            <input id="c-gmaps" type="url" className={inputClassName} {...register("googleMapsUrl")} />
          </FormField>

          <div className="flex justify-end pt-1">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : "Simpan Informasi & Kontak"}
            </Button>
          </div>
        </SectionCard>

        <UnsavedChangesBar
          dirty={isDirty}
          busy={isSubmitting}
          saveLabel="Simpan Informasi & Kontak"
          onDiscard={() => remoteValues && reset(remoteValues)}
        />
      </form>
    </div>
  );
}
