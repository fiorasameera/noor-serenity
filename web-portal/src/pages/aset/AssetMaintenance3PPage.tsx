import {
  AlertTriangle,
  ArchiveRestore,
  CheckCircle2,
  ClipboardList,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  Badge,
  Button,
  FormField,
  inputClassName,
  PageHeader,
  SectionCard,
} from "../../components/FormControls";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import {
  ASSET_CONDITIONS,
  getAssetGroupByCode,
  getConditionMeta,
  resolveConditionFromPercent,
} from "../../features/assets/assetCatalog";
import {
  recordAction3PAtomic,
  restoreDisposedAssetAtomic,
} from "../../features/assets/assetRepository";
import { computeAssetDashboardSummary } from "../../features/assets/assetSummary";
import { useAssetsInventory } from "../../hooks/useAssetsInventory";
import { formatRupiah, formatWibDateTime, getWibTodayIso } from "../../lib/emailKey";
import { toFriendlyError } from "../../lib/friendlyError";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { Action3PType, AssetConditionCode, AssetRecord } from "../../types/assets";

const ACTION_3P_LABELS: Record<Action3PType, string> = {
  PERAWATAN: "Perawatan (Maintenance)",
  PERBAIKAN: "Perbaikan (Servis)",
  PENGHAPUSAN: "Penghapusan Aset",
};

export function AssetMaintenance3PPage() {
  const navigate = useNavigate();
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const { items, actions3p, loading, error, retry } = useAssetsInventory(activeMosqueId);

  const [tab, setTab] = useState<"prioritas" | "riwayat" | "arsip">("prioritas");
  const [historyFilter, setHistoryFilter] = useState<"ALL" | Action3PType>("ALL");
  const [historyQuery, setHistoryQuery] = useState("");

  // Form catat 3P
  const [actionOpen, setActionOpen] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [actionType, setActionType] = useState<Action3PType>("PERAWATAN");
  const [actionDate, setActionDate] = useState(() => getWibTodayIso());
  const [actionDesc, setActionDesc] = useState("");
  const [actionCost, setActionCost] = useState("");
  const [condAfter, setCondAfter] = useState<AssetConditionCode>("BAIK");
  const [condPctAfter, setCondPctAfter] = useState("90");

  const [confirmDisposalOpen, setConfirmDisposalOpen] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<AssetRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const activeItems = useMemo(() => items.filter((i) => !i.disposedAt), [items]);
  const disposedItems = useMemo(() => items.filter((i) => Boolean(i.disposedAt)), [items]);
  const summary = useMemo(() => computeAssetDashboardSummary(items), [items]);

  const filteredActions = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return actions3p.filter((act) => {
      if (historyFilter !== "ALL" && act.actionType !== historyFilter) return false;
      if (!q) return true;
      return (
        act.assetName.toLowerCase().includes(q) ||
        act.assetNumber.toLowerCase().includes(q) ||
        act.description.toLowerCase().includes(q)
      );
    });
  }, [actions3p, historyFilter, historyQuery]);

  if (!mosqueData || !activeMosqueId || loading) {
    return <LoadingState variant="cards" label="Memuat modul tindakan 3P SIMANSET+..." />;
  }

  if (error) {
    return <ErrorState title="Gagal memuat Modul 3P" description={error} onRetry={retry} />;
  }

  const userEmail = user?.email ?? "pengurus@masjid.or.id";
  const selectedAsset = activeItems.find((i) => i.id === selectedAssetId) ?? activeItems[0] ?? null;

  function openActionForm(presetAsset?: AssetRecord, presetType?: Action3PType) {
    const target = presetAsset ?? activeItems[0];
    if (!target) {
      showToast.info("Belum ada aset aktif yang dapat dicatat tindakannya.");
      return;
    }
    const type = presetType ?? getConditionMeta(target.condition).recommended3P;
    setSelectedAssetId(target.id);
    setActionType(type);
    setActionDate(getWibTodayIso());
    setActionDesc("");
    setActionCost("");
    if (type === "PENGHAPUSAN") {
      setCondAfter("MUSNAH_HILANG");
      setCondPctAfter("0");
    } else {
      setCondAfter("BAIK");
      setCondPctAfter("90");
    }
    setActionOpen(true);
  }

  async function executeSaveAction3P() {
    if (!activeMosqueId || !selectedAsset) return;
    const cleanDesc = actionDesc.trim();
    if (cleanDesc.length < 4) {
      showToast.error("Uraian tindakan atau berita acara minimal 4 karakter.");
      return;
    }
    const costNum = actionCost.trim() ? Number.parseInt(actionCost.replace(/\D/g, ""), 10) : 0;
    const pctNum = Number.parseInt(condPctAfter, 10);

    setSaving(true);
    try {
      await recordAction3PAtomic(
        activeMosqueId,
        userEmail,
        selectedAsset,
        {
          actionType,
          date: actionDate,
          description: cleanDesc,
          cost: Number.isFinite(costNum) && costNum > 0 ? costNum : undefined,
          conditionAfter: condAfter,
          conditionPercentAfter: Number.isFinite(pctNum) ? pctNum : 90,
        },
        items,
      );
      setActionOpen(false);
      setConfirmDisposalOpen(false);
      showToast.success(
        `${ACTION_3P_LABELS[actionType]} untuk aset ${selectedAsset.assetNumber} berhasil dicatat.`,
      );
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan tindakan 3P."));
    } finally {
      setSaving(false);
    }
  }

  function handleSubmitForm() {
    if (actionDesc.trim().length < 4) {
      showToast.error("Uraian tindakan atau berita acara minimal 4 karakter.");
      return;
    }
    if (actionType === "PENGHAPUSAN") {
      setConfirmDisposalOpen(true);
      return;
    }
    void executeSaveAction3P();
  }

  async function handleConfirmRestore() {
    if (!activeMosqueId || !restoreTarget) return;
    setSaving(true);
    try {
      await restoreDisposedAssetAtomic(
        activeMosqueId,
        userEmail,
        restoreTarget,
        1,
        "PERLU_PERAWATAN",
        70,
        items,
      );
      showToast.success(`Aset ${restoreTarget.assetNumber} dipulihkan ke inventaris aktif.`);
      setRestoreTarget(null);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memulihkan aset."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengelolaan Kondisi 3P"
        subtitle="Tindak lanjut kondisi fisik aset melalui 3P: Perawatan (Maintenance), Perbaikan (Servis), dan Penghapusan (Berita Acara)."
        action={
          <Button type="button" disabled={activeItems.length === 0} onClick={() => openActionForm()}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Catat Tindakan 3P</span>
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "prioritas", label: `Prioritas Tindakan (${summary.priorityActionItems.length})` },
            { id: "riwayat", label: `Riwayat 3P (${actions3p.length})` },
            { id: "arsip", label: `Arsip Penghapusan (${disposedItems.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-11 rounded-[10px] border px-4 text-xs font-bold transition-colors ${
              tab === t.id
                ? "border-primary bg-primary text-on-primary"
                : "border-outline/30 bg-surface-container text-on-surface hover:bg-surface-container-high"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Form Catat Tindakan 3P */}
      {actionOpen && selectedAsset ? (
        <SectionCard
          title="Catat Tindakan 3P Aset"
          description="Catat perawatan berkala, perbaikan kerusakan, atau penghapusan aset yang sudah musnah/hilang."
          icon={Wrench}
          action={
            <Button type="button" variant="ghost" size="icon" aria-label="Tutup form 3P" onClick={() => setActionOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="3p-asset" label="Pilih Aset *">
              <select
                id="3p-asset"
                value={selectedAsset.id}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className={inputClassName}
              >
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.assetNumber} — {item.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="3p-type" label="Jenis Tindakan 3P *">
              <select
                id="3p-type"
                value={actionType}
                onChange={(e) => {
                  const next = e.target.value as Action3PType;
                  setActionType(next);
                  if (next === "PENGHAPUSAN") {
                    setCondAfter("MUSNAH_HILANG");
                    setCondPctAfter("0");
                  } else if (condAfter === "MUSNAH_HILANG") {
                    setCondAfter("BAIK");
                    setCondPctAfter("90");
                  }
                }}
                className={inputClassName}
              >
                <option value="PERAWATAN">1. Perawatan (Maintenance)</option>
                <option value="PERBAIKAN">2. Perbaikan (Servis)</option>
                <option value="PENGHAPUSAN">3. Penghapusan Aset</option>
              </select>
            </FormField>

            <FormField id="3p-date" label="Tanggal Pelaksanaan *">
              <input
                id="3p-date"
                type="date"
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>
          </div>

          <FormField
            id="3p-desc"
            label={
              actionType === "PENGHAPUSAN"
                ? "Berita Acara / Alasan Penghapusan *"
                : "Uraian Pekerjaan Perawatan / Perbaikan *"
            }
          >
            <textarea
              id="3p-desc"
              rows={2}
              placeholder={
                actionType === "PENGHAPUSAN"
                  ? "Mis. Unit rusak berat tidak ekonomis diperbaiki / hilang saat pemindahan"
                  : "Mis. Cuci AC & isi freon oleh teknisi"
              }
              value={actionDesc}
              onChange={(e) => setActionDesc(e.target.value)}
              className={inputClassName}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="3p-cost" label="Biaya (Opsional, Rp)">
              <input
                id="3p-cost"
                type="number"
                min={0}
                placeholder="0"
                value={actionCost}
                onChange={(e) => setActionCost(e.target.value)}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>

            <FormField id="3p-cond-after" label="Kondisi Setelah Tindakan">
              <select
                id="3p-cond-after"
                disabled={actionType === "PENGHAPUSAN"}
                value={condAfter}
                onChange={(e) => {
                  const c = e.target.value as AssetConditionCode;
                  setCondAfter(c);
                  setCondPctAfter(String(getConditionMeta(c).defaultPct));
                }}
                className={inputClassName}
              >
                {ASSET_CONDITIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.shortLabel} ({c.rangeLabel})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="3p-pct-after" label="Persentase Kondisi Baru (%)">
              <input
                id="3p-pct-after"
                type="number"
                min={0}
                max={100}
                disabled={actionType === "PENGHAPUSAN"}
                value={condPctAfter}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(100, Number.parseInt(e.target.value || "0", 10) || 0));
                  setCondPctAfter(String(v));
                  setCondAfter(resolveConditionFromPercent(v));
                }}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={() => setActionOpen(false)}>
              Batal
            </Button>
            <Button
              type="button"
              variant={actionType === "PENGHAPUSAN" ? "danger" : "primary"}
              disabled={saving}
              onClick={handleSubmitForm}
            >
              {saving
                ? "Menyimpan..."
                : actionType === "PENGHAPUSAN"
                  ? "Ajukan Penghapusan Aset"
                  : "Simpan Catatan 3P"}
            </Button>
          </div>
        </SectionCard>
      ) : null}

      {/* Tab 1: Prioritas 3P */}
      {tab === "prioritas" ? (
        activeItems.length === 0 ? (
          <EmptyState
            title="Belum ada aset aktif tercatat"
            description="Tambahkan aset terlebih dahulu di Daftar & Input Aset."
            actionLabel="Input Aset Baru"
            onAction={() => navigate("/aset/inventaris?tambah=1")}
          />
        ) : summary.priorityActionItems.length === 0 ? (
          <div className="noor-card flex flex-col items-center gap-3 p-8 text-center">
            <CheckCircle2 className="h-10 w-10 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-on-surface">Semua Aset dalam Kondisi Baik</h2>
            <p className="max-w-md text-sm text-on-surface-variant">
              Tidak ada aset yang berstatus Perlu Perawatan, Perlu Perbaikan, Rusak, atau Musnah/Hilang. Anda tetap bisa mencatat perawatan rutin melalui tombol Catat Tindakan 3P di atas.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {summary.priorityActionItems.map((item) => {
              const condMeta = getConditionMeta(item.condition);
              const grp = getAssetGroupByCode(item.groupCode);
              return (
                <div
                  key={item.id}
                  className="noor-card flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">{item.assetNumber}</span>
                      <Badge tone="neutral">{grp.code} · {grp.shortName}</Badge>
                      <Badge tone={condMeta.badgeTone}>
                        {condMeta.label} ({item.conditionPercent}%)
                      </Badge>
                    </div>
                    <p className="text-base font-bold text-on-surface">{item.name}</p>
                    <p className="text-xs text-on-surface-variant">
                      Lokasi: {item.location} · Rekomendasi:{" "}
                      <strong className="text-on-surface">{condMeta.actionHint}</strong>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={condMeta.recommended3P === "PENGHAPUSAN" ? "danger" : "secondary"}
                      onClick={() => openActionForm(item, condMeta.recommended3P)}
                    >
                      {condMeta.recommended3P === "PENGHAPUSAN" ? (
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Wrench className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>Catat {condMeta.recommended3P}</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {/* Tab 2: Riwayat 3P */}
      {tab === "riwayat" ? (
        <SectionCard
          title="Riwayat Tindakan 3P"
          description="Log seluruh kegiatan perawatan, perbaikan, dan penghapusan aset masjid."
          icon={ClipboardList}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari riwayat tindakan 3P"
                placeholder="Cari nomor aset, nama aset, atau uraian..."
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                className={`${inputClassName} pl-10`}
              />
            </div>

            <select
              aria-label="Filter jenis tindakan 3P"
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value as "ALL" | Action3PType)}
              className={inputClassName}
            >
              <option value="ALL">Semua Jenis 3P</option>
              <option value="PERAWATAN">Perawatan</option>
              <option value="PERBAIKAN">Perbaikan</option>
              <option value="PENGHAPUSAN">Penghapusan</option>
            </select>
          </div>

          {filteredActions.length === 0 ? (
            <EmptyState
              title="Belum ada catatan riwayat 3P"
              description="Catat perawatan, perbaikan, atau penghapusan aset untuk membentuk rekam jejak pemeliharaan."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredActions.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-outline/18 bg-surface-container/45 p-3.5 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={act.actionType === "PENGHAPUSAN" ? "danger" : "primary"}>
                        {act.actionType}
                      </Badge>
                      <span className="font-mono font-bold text-primary">{act.assetNumber}</span>
                      <span className="font-mono text-on-surface-variant">{act.date}</span>
                    </div>
                    <p className="text-sm font-bold text-on-surface">{act.assetName}</p>
                    <p className="text-on-surface-variant">{act.description}</p>
                    <p className="text-[11px] text-on-surface-variant">
                      Kondisi: {getConditionMeta(act.conditionBefore).shortLabel} →{" "}
                      <strong>{getConditionMeta(act.conditionAfter).shortLabel}</strong> · Dicatat oleh{" "}
                      {act.recordedBy}
                    </p>
                  </div>
                  {typeof act.cost === "number" && act.cost > 0 ? (
                    <span className="tabular-nums font-mono text-sm font-bold text-on-surface">
                      {formatRupiah(act.cost)}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      ) : null}

      {/* Tab 3: Arsip Penghapusan */}
      {tab === "arsip" ? (
        disposedItems.length === 0 ? (
          <EmptyState
            title="Arsip penghapusan kosong"
            description="Belum ada aset yang dihapusbukukan."
          />
        ) : (
          <div className="space-y-3">
            {disposedItems.map((item) => (
              <div
                key={item.id}
                className="noor-card flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">{item.assetNumber}</span>
                    <Badge tone="danger">Dihapusbukukan</Badge>
                  </div>
                  <p className="text-base font-bold text-on-surface">{item.name}</p>
                  <p className="text-xs text-on-surface-variant">
                    Alasan: {item.disposalReason ?? "-"} · Dihapus {formatWibDateTime(item.disposedAt)} oleh{" "}
                    {item.disposedBy}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => setRestoreTarget(item)}
                >
                  <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                  <span>Pulihkan Aset</span>
                </Button>
              </div>
            ))}
          </div>
        )
      ) : null}

      <ConfirmDialog
        open={confirmDisposalOpen}
        title="Hapusbukukan Aset dari Inventaris Aktif?"
        description={
          selectedAsset
            ? `Aset "${selectedAsset.name}" (${selectedAsset.assetNumber}) akan dipindahkan ke Arsip Penghapusan, jumlah direset ke 0, nilai buku menjadi Rp 0, dan tidak lagi tampil di Web Publik.`
            : undefined
        }
        confirmLabel="Ya, Hapusbukukan"
        danger
        busy={saving}
        onConfirm={() => void executeSaveAction3P()}
        onCancel={() => setConfirmDisposalOpen(false)}
      />

      <ConfirmDialog
        open={restoreTarget !== null}
        title="Pulihkan Aset dari Arsip?"
        description={
          restoreTarget
            ? `Aset "${restoreTarget.name}" (${restoreTarget.assetNumber}) akan diaktifkan kembali (1 unit, status Perlu Perawatan). Anda dapat menyesuaikan jumlah dan kondisi sesudahnya.`
            : undefined
        }
        confirmLabel="Ya, Pulihkan"
        busy={saving}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setRestoreTarget(null)}
      />

      {summary.disposedPositions > 0 && tab === "prioritas" ? (
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <AlertTriangle className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Terdapat {summary.disposedPositions} pos aset di tab Arsip Penghapusan.</span>
        </div>
      ) : null}
    </div>
  );
}
