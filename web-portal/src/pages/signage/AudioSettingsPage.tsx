import { BellRing, Music2, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, PageHeader, SectionCard, UnsavedChangesBar } from "../../components/FormControls";
import { LoadingState } from "../../components/StateViews";
import { UnsavedChangesPrompt } from "../../hooks/useUnsavedChangesGuard";
import { toFriendlyError } from "../../lib/friendlyError";
import { commitMosqueUpdate } from "../../lib/rtdbAtomic";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { AudioSettings, FardhuPrayerKey } from "../../types/mosque";

const PRAYERS: { key: FardhuPrayerKey; label: string }[] = [
  { key: "subuh", label: "Subuh" },
  { key: "zuhur", label: "Zuhur / Jumat" },
  { key: "asar", label: "Asar" },
  { key: "magrib", label: "Magrib" },
  { key: "isya", label: "Isya" },
];

export function AudioSettingsPage() {
  const { activeMosqueId, mosqueData } = useSessionStore();
  const [draft, setDraft] = useState<AudioSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [playingSample, setPlayingSample] = useState<"tarhim" | "beep" | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
    };
  }, []);

  const audio = draft ?? mosqueData?.config?.audioSettings ?? null;

  if (!mosqueData || !activeMosqueId || !audio) {
    return <LoadingState variant="table" label="Memuat pengaturan suara dan tarhim..." />;
  }

  const currentAudio = audio;

  async function onSave() {
    if (!activeMosqueId) return;
    setSaving(true);
    try {
      await commitMosqueUpdate(
        activeMosqueId,
        {
          [`mosques/${activeMosqueId}/config/audioSettings`]: currentAudio,
        },
        "audio",
      );
      setDraft(null);
      showToast.success("Pengaturan suara Tarhim dan nada beep berhasil disimpan.");
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan pengaturan suara."));
    } finally {
      setSaving(false);
    }
  }

  function toggleCell(group: "tarhim" | "beep", key: FardhuPrayerKey) {
    setDraft({
      ...currentAudio,
      [group]: {
        ...currentAudio[group],
        [key]: !currentAudio[group][key],
      },
    });
  }

  function setAllGroup(group: "tarhim" | "beep", enabled: boolean) {
    setDraft({
      ...currentAudio,
      [group]: {
        subuh: enabled,
        zuhur: enabled,
        asar: enabled,
        magrib: enabled,
        isya: enabled,
      },
    });
  }

  function stopAudioSample() {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    setPlayingSample(null);
  }

  function playBeepFallback() {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
      window.setTimeout(() => {
        setPlayingSample(null);
        void ctx.close();
      }, 500);
    } catch {
      setPlayingSample(null);
      showToast.error("Browser tidak dapat memutar contoh nada beep.");
    }
  }

  function onToggleSample(kind: "tarhim" | "beep") {
    if (playingSample === kind) {
      stopAudioSample();
      return;
    }
    stopAudioSample();
    setPlayingSample(kind);
    const el = new Audio(kind === "tarhim" ? "/audio/tarhim.mp3" : "/audio/beep.mp3");
    audioElRef.current = el;
    el.onended = () => setPlayingSample(null);
    el.onerror = () => {
      if (kind === "beep") {
        playBeepFallback();
      } else {
        setPlayingSample(null);
        showToast.error("Gagal memutar contoh audio Tarhim.");
      }
    };
    void el.play().catch(() => {
      if (kind === "beep") {
        playBeepFallback();
      } else {
        setPlayingSample(null);
        showToast.error("Peramban memblokir pemutaran audio otomatis.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesPrompt when={draft !== null} />

      <PageHeader
        title="Suara & Tarhim"
        subtitle="Atur pemutaran otomatis lantunan Tarhim menjelang adzan serta nada beep penanda masuk adzan dan akhir iqamah."
      />

      {/* Audio Preview Controls */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="noor-card flex items-center justify-between gap-4 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-secondary-container text-primary">
              <Music2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-on-surface">Lantunan Tarhim Menjelang Adzan</h2>
              <p className="text-xs leading-relaxed text-on-surface-variant">
                Diputar otomatis sebelum waktu masuk sholat berjamaah.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant={playingSample === "tarhim" ? "danger" : "outline"}
            onClick={() => onToggleSample("tarhim")}
            className="shrink-0 text-xs"
          >
            {playingSample === "tarhim" ? (
              <>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hentikan Tarhim</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Putar Contoh Tarhim</span>
              </>
            )}
          </Button>
        </div>

        <div className="noor-card flex items-center justify-between gap-4 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-secondary-container text-primary">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-on-surface">Nada Beep Penanda Waktu</h2>
              <p className="text-xs leading-relaxed text-on-surface-variant">
                Menandai pergantian fase Adzan dan akhir hitung mundur Iqamah.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant={playingSample === "beep" ? "danger" : "outline"}
            onClick={() => onToggleSample("beep")}
            className="shrink-0 text-xs"
          >
            {playingSample === "beep" ? (
              <>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hentikan Beep</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Putar Contoh Beep</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 5x2 Matrix */}
      <SectionCard
        title="Jadwal Audio per Waktu Sholat"
        description="Ketuk tombol status untuk mengaktifkan atau mematikan suara pada tiap waktu sholat."
        icon={Volume2}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="noor-card-muted inline-flex flex-wrap items-center gap-1 p-1">
              <span className="px-2 text-xs font-bold text-on-surface-variant">Tarhim:</span>
              <button
                type="button"
                onClick={() => setAllGroup("tarhim", true)}
                className="inline-flex min-h-11 items-center rounded-[8px] border border-outline/25 bg-surface px-2.5 text-xs font-bold text-on-surface hover:bg-surface-container-high"
              >
                Semua Tarhim Aktif
              </button>
              <button
                type="button"
                onClick={() => setAllGroup("tarhim", false)}
                className="inline-flex min-h-11 items-center rounded-[8px] border border-outline/25 bg-surface px-2.5 text-xs font-bold text-on-surface hover:bg-surface-container-high"
              >
                Matikan Tarhim
              </button>
            </div>
            <div className="noor-card-muted inline-flex flex-wrap items-center gap-1 p-1">
              <span className="px-2 text-xs font-bold text-on-surface-variant">Beep:</span>
              <button
                type="button"
                onClick={() => setAllGroup("beep", true)}
                className="inline-flex min-h-11 items-center rounded-[8px] border border-outline/25 bg-surface px-2.5 text-xs font-bold text-on-surface hover:bg-surface-container-high"
              >
                Semua Beep Aktif
              </button>
              <button
                type="button"
                onClick={() => setAllGroup("beep", false)}
                className="inline-flex min-h-11 items-center rounded-[8px] border border-outline/25 bg-surface px-2.5 text-xs font-bold text-on-surface hover:bg-surface-container-high"
              >
                Matikan Beep
              </button>
            </div>
          </div>
        }
      >
        <div className="overflow-hidden rounded-xl border border-outline/20">
          <div className="hidden grid-cols-[1fr_10rem_10rem] items-center gap-3 border-b border-outline/20 bg-surface-container px-4 py-3 text-xs font-bold text-on-surface-variant uppercase sm:grid">
            <span>Waktu Sholat</span>
            <span className="text-center">Tarhim (Menjelang Adzan)</span>
            <span className="text-center">Nada Beep Penanda</span>
          </div>

          <div className="divide-y divide-outline/15 bg-surface">
            {PRAYERS.map((p) => {
              const tarhimOn = Boolean(currentAudio.tarhim[p.key]);
              const beepOn = Boolean(currentAudio.beep[p.key]);
              return (
                <div
                  key={p.key}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-container/35 sm:grid sm:grid-cols-[1fr_10rem_10rem] sm:items-center"
                >
                  <span className="text-sm font-bold text-on-surface">{p.label}</span>
                  <div className="flex items-center justify-between gap-2 sm:justify-center">
                    <span className="text-xs font-semibold text-on-surface-variant sm:hidden">
                      Tarhim
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={tarhimOn}
                      aria-label={`Tarhim ${p.label}`}
                      onClick={() => toggleCell("tarhim", p.key)}
                      className={`inline-flex min-h-11 min-w-28 items-center justify-center rounded-[10px] border px-3 text-xs font-bold transition-colors ${
                        tarhimOn
                          ? "border-primary bg-primary text-on-primary shadow-2xs"
                          : "border-outline/30 bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                      }`}
                    >
                      {tarhimOn ? "Aktif" : "Nonaktif"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-center">
                    <span className="text-xs font-semibold text-on-surface-variant sm:hidden">
                      Nada Beep
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={beepOn}
                      aria-label={`Beep ${p.label}`}
                      onClick={() => toggleCell("beep", p.key)}
                      className={`inline-flex min-h-11 min-w-28 items-center justify-center rounded-[10px] border px-3 text-xs font-bold transition-colors ${
                        beepOn
                          ? "border-primary/40 bg-secondary-container text-on-secondary-container"
                          : "border-outline/30 bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                      }`}
                    >
                      {beepOn ? "Aktif" : "Nonaktif"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="button" disabled={saving} onClick={() => void onSave()}>
            {saving ? "Menyimpan..." : "Simpan Pengaturan Suara"}
          </Button>
        </div>
      </SectionCard>

      <UnsavedChangesBar
        dirty={draft !== null}
        busy={saving}
        saveLabel="Simpan Pengaturan Suara"
        onDiscard={() => setDraft(null)}
        onSave={() => void onSave()}
      />
    </div>
  );
}
