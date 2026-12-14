import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2, UsersRound, X } from "lucide-react";
import { useEffect, useState, type ChangeEvent } from "react";
import { ref, update } from "firebase/database";
import {
  Badge,
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
} from "../../components/FormControls";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, StatusBanner } from "../../components/StateViews";
import { usePublicSiteNode } from "../../hooks/usePublicSiteNode";
import { sha256Hex } from "../../lib/crypto";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { compressImageToWebP } from "../../lib/mediaProcessor";
import { deleteFromMosqueStorage, uploadToMosqueStorage } from "../../lib/supabase";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { DkmMemberCategory, PublicDkmMemberItem, PublicDkmOrg } from "../../types/publicSite";

const CATEGORY_LABELS: Record<DkmMemberCategory, string> = {
  inti: "Pengurus Inti",
  seksi: "Seksi & Bidang",
  pendukung: "Pelindung & Penasehat",
};

const SEED_DKM_ORG: PublicDkmOrg = {
  period: "Masa Khidmat 2025 – 2028",
  updatedAt: 0,
  members: [
    {
      id: "dkm-inti-1",
      category: "inti",
      role: "Ketua DKM",
      name: "H. Muhammad Irfan Hakim, S.T.",
      focus: "Koordinasi Umum & Visi Strategis",
      order: 1,
    },
    {
      id: "dkm-inti-2",
      category: "inti",
      role: "Wakil Ketua",
      name: "Ust. Rahmat Hidayatulloh, M.Pd.I.",
      focus: "Operasional Program & Lembaga",
      order: 2,
    },
    {
      id: "dkm-inti-3",
      category: "inti",
      role: "Sekretaris",
      name: "Fajar Ramadhan Putra, S.Kom.",
      focus: "Administrasi, Peminjaman Aset & Media",
      order: 3,
    },
    {
      id: "dkm-inti-4",
      category: "inti",
      role: "Bendahara",
      name: "H. Hendra Wijaya Kusuma, S.E.",
      focus: "Transparansi Kas, QRIS & Audit Aset",
      order: 4,
    },
    {
      id: "dkm-seksi-1",
      category: "seksi",
      role: "Seksi / Bidang Ibadah & Dakwah",
      name: "Ust. Abdurrahman Shaleh, Lc.",
      focus: "Mengatur jadwal imam rawatib, khatib Jumat, kajian rutin, muadzin, serta ketertiban ibadah harian.",
      members: ["Ust. Bilal Al-Faruq", "H. Agus Salim", "Sdr. Luthfi Hakim"],
      order: 5,
    },
    {
      id: "dkm-pendukung-1",
      category: "pendukung",
      role: "Pelindung",
      name: "Ketua RW 08 Perumahan Royal Campaka",
      focus: "Dukungan Lingkungan & Ketertiban",
      order: 6,
    },
  ],
};

interface MemberDraft {
  id: string;
  category: DkmMemberCategory;
  role: string;
  name: string;
  focus: string;
  membersText: string;
  imageUrl: string;
  imageStoragePath: string;
}

function emptyDraft(): MemberDraft {
  return {
    id: `dkm-${Date.now()}`,
    category: "inti",
    role: "",
    name: "",
    focus: "",
    membersText: "",
    imageUrl: "",
    imageStoragePath: "",
  };
}

async function saveDkmOrgToRtdb(
  mosqueId: string,
  nextPeriod: string,
  nextMembers: PublicDkmMemberItem[],
): Promise<void> {
  const nowMs = Date.now();
  const normalized = nextMembers.map((m, idx) => ({
    id: m.id,
    category: m.category,
    role: m.role,
    name: m.name,
    focus: m.focus,
    ...(m.imageUrl ? { imageUrl: m.imageUrl } : {}),
    ...(m.imageStoragePath ? { imageStoragePath: m.imageStoragePath } : {}),
    ...(m.members && m.members.length > 0 ? { members: m.members } : {}),
    order: idx + 1,
  }));

  const payload: PublicDkmOrg = {
    period: nextPeriod.trim() || "Masa Khidmat 2025 – 2028",
    members: normalized,
    updatedAt: nowMs,
  };

  await update(ref(db), {
    [`publicSites/${mosqueId}/cms/dkmOrg`]: payload,
    [`publicSites/${mosqueId}/updatedAt`]: nowMs,
  });
}

export function WebDkmOrgPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const { data: remoteData, loading, error, retry } = usePublicSiteNode<PublicDkmOrg>(
    activeMosqueId,
    "cms/dkmOrg",
  );

  const [filterCat, setFilterCat] = useState<"all" | DkmMemberCategory>("all");
  const [periodInput, setPeriodInput] = useState<string | null>(null);
  const [editing, setEditing] = useState<MemberDraft | null>(null);
  const [isNewItem, setIsNewItem] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [stagedPhoto, setStagedPhoto] = useState<{ file: File; previewUrl: string; hash: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PublicDkmMemberItem | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (stagedPhoto?.previewUrl) URL.revokeObjectURL(stagedPhoto.previewUrl);
    };
  }, [stagedPhoto]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="list" label="Memuat struktur Pengurus di Balik Masjid..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Pengurus Masjid" description={error} onRetry={retry} />;
  }

  const isUsingSeed = !remoteData;
  const activeOrg: PublicDkmOrg = remoteData ?? SEED_DKM_ORG;
  const currentPeriod = periodInput ?? activeOrg.period;
  const members = [...(activeOrg.members ?? [])].sort((a, b) => a.order - b.order);
  const visibleMembers = filterCat === "all" ? members : members.filter((m) => m.category === filterCat);

  async function persistOrg(nextPeriod: string, nextMembers: PublicDkmMemberItem[]) {
    if (!activeMosqueId) return;
    await saveDkmOrgToRtdb(activeMosqueId, nextPeriod, nextMembers);
  }

  function openCreate() {
    if (stagedPhoto?.previewUrl) URL.revokeObjectURL(stagedPhoto.previewUrl);
    setStagedPhoto(null);
    setIsNewItem(true);
    setEditing(emptyDraft());
  }

  function openEdit(item: PublicDkmMemberItem) {
    if (stagedPhoto?.previewUrl) URL.revokeObjectURL(stagedPhoto.previewUrl);
    setStagedPhoto(null);
    setIsNewItem(false);
    setEditing({
      id: item.id,
      category: item.category,
      role: item.role,
      name: item.name,
      focus: item.focus ?? "",
      membersText: (item.members ?? []).join(", "),
      imageUrl: item.imageUrl ?? "",
      imageStoragePath: item.imageStoragePath ?? "",
    });
  }

  function closeEditor() {
    if (stagedPhoto?.previewUrl) URL.revokeObjectURL(stagedPhoto.previewUrl);
    setStagedPhoto(null);
    setEditing(null);
  }

  async function onPickPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    try {
      const webpFile = await compressImageToWebP(file, 768);
      const hash = await sha256Hex(webpFile);
      const previewUrl = URL.createObjectURL(webpFile);
      setStagedPhoto((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { file: webpFile, previewUrl, hash };
      });
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memproses foto pengurus."));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function onSaveMember() {
    if (!editing || !activeMosqueId) return;
    const cleanName = editing.name.trim();
    const cleanRole = editing.role.trim();
    if (cleanName.length < 2 || cleanRole.length < 2) {
      showToast.error("Nama pengurus dan jabatan/role wajib diisi minimal 2 karakter.");
      return;
    }

    setSaving(true);
    try {
      let finalUrl = editing.imageUrl;
      let finalPath = editing.imageStoragePath;
      const previousPath = editing.imageStoragePath;

      if (stagedPhoto) {
        const uploaded = await uploadToMosqueStorage({
          mosqueId: activeMosqueId,
          sha256: stagedPhoto.hash,
          file: stagedPhoto.file,
          ext: "webp",
          mimeType: "image/webp",
          scope: "web",
        });
        finalUrl = uploaded.publicUrl;
        finalPath = uploaded.path;
      }

      const parsedMembers =
        editing.category === "seksi"
          ? editing.membersText
              .split(/[,\n]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;

      const updatedItem: PublicDkmMemberItem = {
        id: editing.id,
        category: editing.category,
        role: cleanRole,
        name: cleanName,
        focus: editing.focus.trim(),
        ...(finalUrl ? { imageUrl: finalUrl } : {}),
        ...(finalPath ? { imageStoragePath: finalPath } : {}),
        ...(parsedMembers && parsedMembers.length > 0 ? { members: parsedMembers } : {}),
        order: isNewItem ? members.length + 1 : members.find((m) => m.id === editing.id)?.order ?? members.length + 1,
      };

      const nextList = isNewItem
        ? [...members, updatedItem]
        : members.map((m) => (m.id === editing.id ? updatedItem : m));

      await persistOrg(currentPeriod, nextList);

      if (stagedPhoto && previousPath && previousPath !== finalPath) {
        await deleteFromMosqueStorage(activeMosqueId, previousPath).catch(() => undefined);
      }
      if (!finalPath && previousPath) {
        await deleteFromMosqueStorage(activeMosqueId, previousPath).catch(() => undefined);
      }

      closeEditor();
      showToast.success(`Data pengurus "${cleanName}" berhasil disimpan.`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan data pengurus."));
    } finally {
      setSaving(false);
    }
  }

  async function onConfirmDelete() {
    if (!deleteTarget || !activeMosqueId) return;
    setSaving(true);
    try {
      const nextList = members.filter((m) => m.id !== deleteTarget.id);
      await persistOrg(currentPeriod, nextList);
      if (deleteTarget.imageStoragePath) {
        await deleteFromMosqueStorage(activeMosqueId, deleteTarget.imageStoragePath).catch(() => undefined);
      }
      setDeleteTarget(null);
      showToast.info(`Pengurus "${deleteTarget.name}" dihapus dari daftar.`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menghapus pengurus."));
    } finally {
      setSaving(false);
    }
  }

  async function onMove(id: string, dir: -1 | 1) {
    const idx = members.findIndex((m) => m.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= members.length) return;
    const reordered = [...members];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    setSaving(true);
    try {
      await persistOrg(currentPeriod, reordered);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengubah urutan pengurus."));
    } finally {
      setSaving(false);
    }
  }

  async function onSavePeriod() {
    setSaving(true);
    try {
      await persistOrg(currentPeriod, members);
      setPeriodInput(null);
      showToast.success("Masa khidmat DKM berhasil diperbarui.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan masa khidmat."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengurus di Balik Masjid"
        subtitle="Tambah, ubah, atur urutan, unggah foto profil, atau kurangi susunan Pengurus DKM yang tampil di Web Publik."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Pengurus</span>
          </Button>
        }
      />

      {isUsingSeed ? (
        <StatusBanner
          kind="info"
          message="Saat ini menampilkan daftar contoh sementara. Tambah, edit, atau simpan masa khidmat untuk mulai menyimpan susunan pengurus resmi ke cloud."
        />
      ) : null}

      <SectionCard
        title="Periode Kepengurusan & Filter Kategori"
        description="Pengurus dikelompokkan menjadi Pengurus Inti, Seksi & Bidang, serta Pelindung & Penasehat."
        icon={UsersRound}
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <FormField id="dkm-period" label="Masa Khidmat Kepengurusan">
              <input
                id="dkm-period"
                type="text"
                value={currentPeriod}
                onChange={(e) => setPeriodInput(e.target.value)}
                className={inputClassName}
              />
            </FormField>
          </div>
          <Button type="button" variant="secondary" disabled={saving} onClick={() => void onSavePeriod()}>
            Simpan Masa Khidmat
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-outline/15 pt-4">
          {(["all", "inti", "seksi", "pendukung"] as const).map((cat) => {
            const active = filterCat === cat;
            const label = cat === "all" ? `Semua (${members.length})` : `${CATEGORY_LABELS[cat]} (${members.filter((m) => m.category === cat).length})`;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`min-h-11 rounded-[10px] border px-3.5 text-xs font-bold transition-colors ${
                  active
                    ? "border-primary bg-primary text-on-primary"
                    : "border-outline/30 bg-surface-container text-on-surface hover:bg-surface-container-high"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </SectionCard>

      {editing ? (
        <SectionCard
          title={isNewItem ? "Tambah Pengurus Baru" : `Edit Pengurus: ${editing.name}`}
          description="Foto otomatis dikompresi ke format WebP ringan. Jika foto dikosongkan, website menampilkan inisial nama."
          action={
            <Button type="button" variant="ghost" size="icon" aria-label="Tutup form editor" onClick={closeEditor}>
              <X className="h-4 w-4" />
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="ed-cat" label="Kategori Jajaran">
              <select
                id="ed-cat"
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value as DkmMemberCategory })}
                className={inputClassName}
              >
                <option value="inti">Pengurus Inti</option>
                <option value="seksi">Seksi & Bidang</option>
                <option value="pendukung">Pelindung & Penasehat</option>
              </select>
            </FormField>

            <FormField id="ed-role" label="Jabatan / Role">
              <input
                id="ed-role"
                type="text"
                placeholder="Mis. Ketua DKM / Bidang Dakwah"
                value={editing.role}
                onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                className={inputClassName}
              />
            </FormField>

            <FormField id="ed-name" label="Nama Lengkap / Koordinator">
              <input
                id="ed-name"
                type="text"
                placeholder="Mis. H. Ahmad Fauzi"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className={inputClassName}
              />
            </FormField>
          </div>

          <FormField id="ed-focus" label="Fokus Tugas / Mandat Singkat">
            <input
              id="ed-focus"
              type="text"
              placeholder="Mis. Koordinasi Umum & Visi Strategis"
              value={editing.focus}
              onChange={(e) => setEditing({ ...editing, focus: e.target.value })}
              className={inputClassName}
            />
          </FormField>

          {editing.category === "seksi" ? (
            <FormField
              id="ed-members"
              label="Daftar Anggota Seksi (Opsional, pisahkan dengan koma)"
              hint="Contoh: Ust. Bilal Al-Faruq, H. Agus Salim, Sdr. Luthfi Hakim"
            >
              <input
                id="ed-members"
                type="text"
                value={editing.membersText}
                onChange={(e) => setEditing({ ...editing, membersText: e.target.value })}
                className={inputClassName}
              />
            </FormField>
          ) : null}

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-outline/25 bg-surface-container/60 p-4">
            {stagedPhoto?.previewUrl || editing.imageUrl ? (
              <img
                src={stagedPhoto?.previewUrl || editing.imageUrl}
                alt={editing.name || "Pratinjau foto"}
                className="h-20 w-20 rounded-xl border border-outline/25 object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-outline/40 bg-surface text-xs font-bold text-on-surface-variant">
                Inisial
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-primary/35 bg-surface px-3.5 text-xs font-bold text-primary hover:bg-secondary-container/40">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span>{photoBusy ? "Memproses..." : "Pilih Foto Pengurus"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={photoBusy || saving}
                  onChange={(e) => void onPickPhoto(e)}
                />
              </label>

              {(stagedPhoto || editing.imageUrl) ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => {
                    if (stagedPhoto?.previewUrl) URL.revokeObjectURL(stagedPhoto.previewUrl);
                    setStagedPhoto(null);
                    setEditing({ ...editing, imageUrl: "", imageStoragePath: "" });
                  }}
                >
                  Hapus Foto
                </Button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={saving} onClick={closeEditor}>
              Batal
            </Button>
            <Button type="button" disabled={saving || photoBusy} onClick={() => void onSaveMember()}>
              {saving ? "Menyimpan..." : "Simpan Data Pengurus"}
            </Button>
          </div>
        </SectionCard>
      ) : null}

      {visibleMembers.length === 0 ? (
        <EmptyState
          title="Belum ada pengurus di kategori ini"
          description="Tambahkan pengurus baru menggunakan tombol Tambah Pengurus di kanan atas."
          actionLabel="Tambah Pengurus"
          onAction={openCreate}
        />
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {visibleMembers.map((item) => {
            const globalIdx = members.findIndex((m) => m.id === item.id);
            return (
              <div
                key={item.id}
                className="noor-card flex items-start justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-14 w-14 shrink-0 rounded-xl border border-outline/25 object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-secondary-container text-sm font-bold text-primary">
                      {item.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="primary">{CATEGORY_LABELS[item.category]}</Badge>
                      <span className="text-xs font-bold text-on-surface-variant">{item.role}</span>
                    </div>
                    <p className="truncate text-base font-bold text-on-surface">{item.name}</p>
                    {item.focus ? (
                      <p className="line-clamp-2 text-xs text-on-surface-variant">{item.focus}</p>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Naikkan ${item.name}`}
                    disabled={saving || globalIdx <= 0}
                    onClick={() => void onMove(item.id, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Turunkan ${item.name}`}
                    disabled={saving || globalIdx >= members.length - 1}
                    onClick={() => void onMove(item.id, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Edit ${item.name}`}
                    disabled={saving}
                    onClick={() => openEdit(item)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="icon"
                    aria-label={`Hapus ${item.name}`}
                    disabled={saving}
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus Pengurus DKM?"
        description={
          deleteTarget
            ? `Pengurus "${deleteTarget.name}" (${deleteTarget.role}) akan dihapus dari daftar struktur di Web Publik.`
            : undefined
        }
        confirmLabel="Ya, Hapus"
        danger
        busy={saving}
        onConfirm={() => void onConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
