import { get, onValue, ref, update } from "firebase/database";
import { Check, Eye, EyeOff, KeyRound, MonitorCheck, MonitorSmartphone, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, FormField, inputClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { AnimatedDisclosure } from "../../components/motion/AnimatedDisclosure";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import { hashPinWebCrypto } from "../../lib/crypto";
import { formatWibDateTime } from "../../lib/emailKey";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { DeviceHealth, MosqueDevice } from "../../types/mosque";

interface DevicesLoadState {
  loadedKey: string;
  devices: MosqueDevice[];
  healthMap: Record<string, DeviceHealth>;
  error: string | null;
}

function formatRelativeAgo(ts: number | undefined, nowMs: number): string {
  if (!ts) return "Belum ada laporan";
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return formatWibDateTime(ts);
}

export function DevicesPage() {
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const [reloadTick, setReloadTick] = useState(0);
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());
  const [loadState, setLoadState] = useState<DevicesLoadState>({
    loadedKey: "",
    devices: [],
    healthMap: {},
    error: null,
  });

  const [pairCode, setPairCode] = useState("");
  const [deviceLabel, setDeviceLabel] = useState("");
  const [pairBusy, setPairBusy] = useState(false);

  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [labelDraft, setLabelDraft] = useState("");
  const [renameBusy, setRenameBusy] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<MosqueDevice | null>(null);
  const [revokeBusy, setRevokeBusy] = useState(false);

  const requestKey = `${activeMosqueId ?? ""}:${reloadTick}`;

  useEffect(() => {
    const timer = window.setInterval(() => setNowTickMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!activeMosqueId) return;

    let latestDevices: MosqueDevice[] = [];
    let latestHealth: Record<string, DeviceHealth> = {};
    let devLoaded = false;
    let healthLoaded = false;

    const commitIfReady = () => {
      if (!devLoaded || !healthLoaded) return;
      setLoadState({
        loadedKey: requestKey,
        devices: [...latestDevices].sort((a, b) => b.pairedAt - a.pairedAt),
        healthMap: latestHealth,
        error: null,
      });
    };

    const unsubDevices = onValue(
      ref(db, `mosqueDevices/${activeMosqueId}`),
      (devSnap) => {
        const dList: MosqueDevice[] = [];
        if (devSnap.exists()) {
          const raw = devSnap.val() as Record<string, Omit<MosqueDevice, "uid">>;
          for (const [uid, info] of Object.entries(raw)) {
            dList.push({ uid, ...info });
          }
        }
        latestDevices = dList;
        devLoaded = true;
        commitIfReady();
      },
      (err) => {
        setLoadState({
          loadedKey: requestKey,
          devices: [],
          healthMap: {},
          error: toFriendlyError(err, "Gagal memuat perangkat TV."),
        });
      },
    );

    const unsubHealth = onValue(
      ref(db, `deviceHealth/${activeMosqueId}`),
      (healthSnap) => {
        const hMap: Record<string, DeviceHealth> = {};
        if (healthSnap.exists()) {
          const rawHealth = healthSnap.val() as Record<string, Omit<DeviceHealth, "uid">>;
          for (const [uid, info] of Object.entries(rawHealth)) {
            hMap[uid] = { uid, ...info };
          }
        }
        latestHealth = hMap;
        healthLoaded = true;
        commitIfReady();
      },
      (err) => {
        setLoadState({
          loadedKey: requestKey,
          devices: [],
          healthMap: {},
          error: toFriendlyError(err, "Gagal memuat status aktivitas perangkat TV."),
        });
      },
    );

    return () => {
      unsubDevices();
      unsubHealth();
    };
  }, [activeMosqueId, requestKey]);

  const loading = loadState.loadedKey !== requestKey;
  const { devices, healthMap, error: loadError } = loadState;
  const refreshDevices = () => setReloadTick((n) => n + 1);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="cards" label="Memuat manajemen perangkat TV..." />;
  }

  async function onPairDevice(e: FormEvent) {
    e.preventDefault();
    if (!activeMosqueId || !user) return;
    const cleanCode = pairCode.trim();
    const cleanLabel = deviceLabel.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      showToast.error("Kode pemasangan harus tepat 6 digit angka.");
      return;
    }
    if (cleanLabel.length < 2) {
      showToast.error("Isi nama lokasi TV (mis. TV Ruang Sholat Utama).");
      return;
    }

    setPairBusy(true);
    try {
      const codeSnap = await get(ref(db, `pairingCodes/${cleanCode}`));
      if (!codeSnap.exists()) {
        throw new Error(`Kode ${cleanCode} tidak ditemukan atau sudah kedaluwarsa.`);
      }
      const { uid: tvUid, createdAt } = codeSnap.val() as { uid: string; createdAt: number };
      if (!tvUid || (createdAt && Date.now() - createdAt > 10 * 60 * 1000)) {
        throw new Error("Kode pemasangan sudah melewati batas 10 menit. Buat ulang kode di layar TV.");
      }

      await update(ref(db), {
        [`deviceBindings/${tvUid}`]: activeMosqueId,
        [`mosqueDevices/${activeMosqueId}/${tvUid}`]: {
          label: cleanLabel,
          pairedAt: Date.now(),
          pairedBy: user.uid,
        },
        [`pairingCodes/${cleanCode}`]: null,
      });

      setPairCode("");
      setDeviceLabel("");
      showToast.success(`Perangkat TV "${cleanLabel}" berhasil ditautkan ke ${mosqueData?.config.name}.`);
      refreshDevices();
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menautkan perangkat TV."));
    } finally {
      setPairBusy(false);
    }
  }

  async function onSaveRenameDevice(dev: MosqueDevice) {
    if (!activeMosqueId) return;
    const clean = labelDraft.trim();
    if (clean.length < 2) {
      showToast.error("Nama lokasi TV minimal 2 karakter.");
      return;
    }
    setRenameBusy(true);
    try {
      await update(ref(db), {
        [`mosqueDevices/${activeMosqueId}/${dev.uid}/label`]: clean,
      });
      setEditingUid(null);
      showToast.success(`Nama lokasi TV diperbarui menjadi "${clean}".`);
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengubah nama lokasi TV."));
    } finally {
      setRenameBusy(false);
    }
  }

  async function onUpdateTvPin(e: FormEvent) {
    e.preventDefault();
    if (!activeMosqueId) return;
    if (!/^\d{6}$/.test(newPin)) {
      showToast.error("PIN admin TV wajib tepat 6 digit angka.");
      return;
    }
    if (newPin !== confirmPin) {
      showToast.error("Konfirmasi PIN baru tidak sama.");
      return;
    }

    setPinBusy(true);
    try {
      const hash = await hashPinWebCrypto(newPin);
      await commitMosqueUpdate(activeMosqueId, {
        [`deviceSecrets/${activeMosqueId}/tvPin`]: hash,
      });
      setNewPin("");
      setConfirmPin("");
      showToast.success("PIN admin TV berhasil diperbarui dan akan segera dikirim ke TV.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal memperbarui PIN TV."));
    } finally {
      setPinBusy(false);
    }
  }

  async function onConfirmRevoke() {
    if (!activeMosqueId || !revokeTarget) return;
    setRevokeBusy(true);
    try {
      await update(ref(db), {
        [`deviceBindings/${revokeTarget.uid}`]: null,
        [`mosqueDevices/${activeMosqueId}/${revokeTarget.uid}`]: null,
        [`deviceHealth/${activeMosqueId}/${revokeTarget.uid}`]: null,
      });
      showToast.success(`Akses perangkat "${revokeTarget.label}" berhasil dicabut.`);
      setRevokeTarget(null);
      refreshDevices();
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mencabut akses perangkat TV."));
    } finally {
      setRevokeBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perangkat TV & PIN Admin"
        subtitle="Tautkan Android TV baru dengan kode 6 digit, pantau kondisi perangkat TV, dan ubah PIN admin lokal TV."
        badge={`${devices.length} Terpasang`}
      />

      {/* Step-by-step Pairing Guide */}
      <section aria-labelledby="pairing-guide-heading" className="noor-card-muted p-4 sm:p-5">
        <h2 id="pairing-guide-heading" className="text-sm font-bold text-on-surface">
          Langkah Menautkan Android TV Baru
        </h2>
        <ol className="mt-2.5 grid gap-3 text-xs leading-relaxed text-on-surface-variant sm:grid-cols-3">
          <li className="rounded-xl border border-outline/20 bg-surface p-3.5">
            <span className="font-bold text-primary">1. Nyalakan TV</span>
            <p className="mt-0.5">Buka aplikasi Digital Signage Masjid di Android TV dan pastikan TV tersambung internet.</p>
          </li>
          <li className="rounded-xl border border-outline/20 bg-surface p-3.5">
            <span className="font-bold text-primary">2. Lihat kode 6 digit</span>
            <p className="mt-0.5">Catat kode 6 digit yang muncul di layar awal pemasangan atau menu admin TV.</p>
          </li>
          <li className="rounded-xl border border-outline/20 bg-surface p-3.5">
            <span className="font-bold text-primary">3. Masukkan kode di bawah</span>
            <p className="mt-0.5">Isi kode dan nama lokasi TV dalam batas waktu 10 menit.</p>
          </li>
        </ol>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pair TV Form */}
        <form onSubmit={(e) => void onPairDevice(e)} noValidate>
          <SectionCard
            title="Tautkan Perangkat TV Baru"
            description="Masukkan kode 6 digit dari layar TV dan tentukan nama ruangannya."
            icon={MonitorCheck}
          >
            <FormField
              id="pair-code"
              label="Kode 6 Digit dari Layar TV"
              hint="Kode berlaku 10 menit sejak tampil di layar TV"
            >
              <input
                id="pair-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pairCode}
                onChange={(e) => setPairCode(e.target.value.replace(/\D/g, ""))}
                placeholder="Contoh: 482910"
                className={`${inputClassName} font-mono text-lg tracking-widest tabular-nums`}
              />
            </FormField>
            <FormField id="pair-label" label="Nama Lokasi TV">
              <input
                id="pair-label"
                type="text"
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                placeholder="Contoh: TV Ruang Sholat Utama"
                className={inputClassName}
              />
            </FormField>
            <div className="flex justify-end pt-1">
              <Button type="submit" disabled={pairBusy}>
                <MonitorCheck className="h-4 w-4" aria-hidden="true" />
                <span>{pairBusy ? "Menautkan..." : "Hubungkan Perangkat TV"}</span>
              </Button>
            </div>
          </SectionCard>
        </form>

        {/* Change TV Admin PIN Form */}
        <form onSubmit={(e) => void onUpdateTvPin(e)} noValidate>
          <SectionCard
            title="Ubah PIN Admin TV (6 Digit)"
            description="PIN dipakai untuk membuka menu admin lokal di layar TV melalui remote."
            icon={KeyRound}
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPin((p) => !p)}
                className="text-xs"
              >
                {showPin ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{showPin ? "Sembunyikan" : "Lihat PIN"}</span>
              </Button>
            }
          >
            <FormField
              id="pin-new"
              label="PIN Baru (6 Digit Angka)"
              hint="PIN diamankan di peramban sebelum dikirim ke TV"
            >
              <input
                id="pin-new"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                placeholder="6 digit angka"
                className={`${inputClassName} font-mono tracking-widest`}
              />
            </FormField>
            <FormField id="pin-confirm" label="Konfirmasi PIN Baru">
              <input
                id="pin-confirm"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))}
                placeholder="Ulangi 6 digit angka"
                className={`${inputClassName} font-mono tracking-widest`}
              />
            </FormField>
            <div className="flex justify-end pt-1">
              <Button type="submit" variant="secondary" disabled={pinBusy}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>{pinBusy ? "Menyimpan PIN..." : "Simpan PIN TV Baru"}</span>
              </Button>
            </div>
          </SectionCard>
        </form>
      </div>

      {/* Connected Devices List */}
      <SectionCard title={`Daftar TV Terpasang (${devices.length})`} icon={MonitorSmartphone}>
        {loading ? (
          <LoadingState variant="list" label="Memuat daftar perangkat TV..." />
        ) : loadError ? (
          <ErrorState title="Gagal memuat daftar perangkat" description={loadError} onRetry={refreshDevices} />
        ) : devices.length === 0 ? (
          <EmptyState
            title="Belum ada TV terpasang"
            description="Nyalakan Android TV masjid lalu masukkan kode 6 digit pada formulir Tautkan Perangkat TV Baru di halaman ini."
          />
        ) : (
          <ul className="space-y-3">
            {devices.map((dev) => {
              const health = healthMap[dev.uid];
              const isRecent = health?.ts ? nowTickMs - health.ts < 30 * 60 * 1000 : false;
              const isEditing = editingUid === dev.uid;

              return (
                <li
                  key={dev.uid}
                  className="space-y-3 rounded-xl border border-outline/20 bg-surface-container/35 p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2.5">
                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Ubah nama lokasi ${dev.label}`}
                            value={labelDraft}
                            onChange={(e) => setLabelDraft(e.target.value)}
                            className="min-h-11 flex-1 rounded-[10px] border border-primary bg-surface px-3 text-sm font-bold text-on-surface"
                          />
                          <button
                            type="button"
                            disabled={renameBusy}
                            aria-label="Simpan nama TV"
                            onClick={() => void onSaveRenameDevice(dev)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] bg-primary text-on-primary"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Batal ubah nama TV"
                            onClick={() => setEditingUid(null)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/35 bg-surface text-on-surface"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-on-surface">{dev.label}</h3>
                          <Badge tone={isRecent ? "success" : "neutral"}>
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 rounded-full ${isRecent ? "bg-primary" : "bg-outline"}`}
                            />
                            {isRecent ? "Aktif" : "Belum melapor"}
                          </Badge>
                          <button
                            type="button"
                            aria-label={`Ubah nama ${dev.label}`}
                            onClick={() => {
                              setEditingUid(dev.uid);
                              setLabelDraft(dev.label);
                            }}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/30 bg-surface text-on-surface hover:bg-surface-container-high"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      <div className="grid gap-2 sm:grid-cols-3">
                        <div className="rounded-xl border border-outline/20 bg-surface px-3 py-2">
                          <p className="text-xs font-medium text-on-surface-variant">Terakhir aktif</p>
                          <p className="mt-0.5 text-xs font-bold text-on-surface">
                            {formatRelativeAgo(health?.ts, nowTickMs)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-outline/20 bg-surface px-3 py-2">
                          <p className="text-xs font-medium text-on-surface-variant">Memori terpakai</p>
                          <p className="tabular-nums mt-0.5 font-mono text-xs font-bold text-on-surface">
                            {health?.pssMb !== undefined ? `${health.pssMb} MB` : "Belum ada data"}
                          </p>
                        </div>
                        <div className="rounded-xl border border-outline/20 bg-surface px-3 py-2">
                          <p className="text-xs font-medium text-on-surface-variant">Sisa penyimpanan</p>
                          <p className="tabular-nums mt-0.5 font-mono text-xs font-bold text-on-surface">
                            {health?.freeStorageMb !== undefined ? `${health.freeStorageMb} MB` : "Belum ada data"}
                          </p>
                        </div>
                      </div>

                      <AnimatedDisclosure
                        summary="Detail teknis perangkat"
                        className="text-xs text-on-surface-variant"
                        summaryClassName="text-on-surface-variant"
                      >
                        <p className="font-mono text-xs">
                          ID Perangkat: {dev.uid} | Dipasang: {formatWibDateTime(dev.pairedAt)}
                          {health?.appVersion ? ` | Versi aplikasi: ${health.appVersion}` : ""}
                        </p>
                      </AnimatedDisclosure>
                    </div>

                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => setRevokeTarget(dev)}
                      className="shrink-0 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cabut Akses TV</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Cabut Akses Perangkat TV?"
        description={`Perangkat "${revokeTarget?.label ?? ""}" akan langsung kehilangan akses baca ke server sampai ditautkan ulang.`}
        confirmLabel="Ya, Cabut Perangkat"
        danger
        busy={revokeBusy}
        onConfirm={() => void onConfirmRevoke()}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
