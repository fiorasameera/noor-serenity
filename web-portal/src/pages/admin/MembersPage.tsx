import { get, ref, update } from "firebase/database";
import { CheckSquare, Copy, MailCheck, Share2, Square, Trash2, UserPlus, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, FormField, inputClassName, PageHeader, SectionCard } from "../../components/FormControls";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import { encodeEmailKey, formatWibDateTime } from "../../lib/emailKey";
import { db } from "../../lib/firebase";
import { toFriendlyError } from "../../lib/friendlyError";
import {
  arePermissionsEqual,
  deriveCompatRole,
  EMPTY_PERMISSIONS,
  formatPermissionsSummary,
  FULL_PERMISSIONS,
  hasAnyPermission,
  PERMISSION_OPTIONS,
  resolveMemberPermissions,
} from "../../lib/permissions";
import { useSessionStore } from "../../store/useSessionStore";
import { showToast } from "../../store/useToastStore";
import type { InviteRecord, MemberPermissions, MemberRecord, PermissionKey } from "../../types/mosque";

interface MembersLoadState {
  loadedKey: string;
  members: MemberRecord[];
  invites: InviteRecord[];
  error: string | null;
}

interface PendingPermissionsChange {
  member: MemberRecord;
  nextPermissions: MemberPermissions;
}

function PermissionCheckboxGrid({
  idPrefix,
  value,
  disabledKeys = [],
  onToggle,
}: {
  idPrefix: string;
  value: MemberPermissions;
  disabledKeys?: PermissionKey[];
  onToggle: (key: PermissionKey) => void;
}) {
  const disabledSet = new Set<PermissionKey>(disabledKeys);

  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {PERMISSION_OPTIONS.map((opt) => {
        const checked = Boolean(value[opt.key]);
        const isDisabled = disabledSet.has(opt.key);
        const inputId = `${idPrefix}-${opt.key}`;

        return (
          <label
            key={opt.key}
            htmlFor={inputId}
            className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
              checked
                ? "border-primary/50 bg-secondary-container/55"
                : "border-outline/25 bg-surface hover:border-outline/45"
            } ${isDisabled ? "cursor-not-allowed opacity-70" : ""}`}
          >
            <input
              id={inputId}
              type="checkbox"
              checked={checked}
              disabled={isDisabled}
              onChange={() => onToggle(opt.key)}
              className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-primary"
            />
            <span className="min-w-0 space-y-0.5">
              <span className="block text-sm font-bold text-on-surface">{opt.label}</span>
              <span className="block text-xs leading-snug text-on-surface-variant">
                {opt.description}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

export function MembersPage() {
  const { user, activeMosqueId, mosqueData } = useSessionStore();
  const [reloadTick, setReloadTick] = useState(0);
  const [loadState, setLoadState] = useState<MembersLoadState>({
    loadedKey: "",
    members: [],
    invites: [],
    error: null,
  });

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteEmailError, setInviteEmailError] = useState<string | null>(null);
  const [invitePermissions, setInvitePermissions] = useState<MemberPermissions>({
    ...EMPTY_PERMISSIONS,
    signage: true,
    web_public: true,
    aset: true,
  });
  const [invitePermsError, setInvitePermsError] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [lastCreatedInvite, setLastCreatedInvite] = useState<{
    email: string;
    permissions: MemberPermissions;
  } | null>(null);

  const [draftPermsByUid, setDraftPermsByUid] = useState<Record<string, MemberPermissions>>({});
  const [pendingPermsChange, setPendingPermsChange] = useState<PendingPermissionsChange | null>(null);
  const [pendingToggleActive, setPendingToggleActive] = useState<MemberRecord | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [revokeInvite, setRevokeInvite] = useState<InviteRecord | null>(null);

  const requestKey = `${activeMosqueId ?? ""}:${reloadTick}`;

  useEffect(() => {
    if (!activeMosqueId) return;
    let active = true;

    Promise.all([
      get(ref(db, `members/${activeMosqueId}`)),
      get(ref(db, `invites/${activeMosqueId}`)),
    ])
      .then(([memSnap, invSnap]) => {
        if (!active) return;
        const mList: MemberRecord[] = [];
        if (memSnap.exists()) {
          const raw = memSnap.val() as Record<string, Omit<MemberRecord, "uid">>;
          for (const [uid, m] of Object.entries(raw)) {
            mList.push({ uid, ...m });
          }
        }

        const iList: InviteRecord[] = [];
        if (invSnap.exists()) {
          const rawInv = invSnap.val() as Record<string, Omit<InviteRecord, "emailKey">>;
          for (const [emailKey, inv] of Object.entries(rawInv)) {
            iList.push({ emailKey, ...inv });
          }
        }

        setDraftPermsByUid({});
        setLoadState({
          loadedKey: requestKey,
          members: mList.sort((a, b) => a.email.localeCompare(b.email)),
          invites: iList.sort((a, b) => b.invitedAt - a.invitedAt),
          error: null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadState({
          loadedKey: requestKey,
          members: [],
          invites: [],
          error: toFriendlyError(err, "Gagal memuat daftar pengurus DKM."),
        });
      });

    return () => {
      active = false;
    };
  }, [activeMosqueId, requestKey]);

  const loading = loadState.loadedKey !== requestKey;
  const { members, invites, error: loadError } = loadState;
  const refreshMembers = () => setReloadTick((n) => n + 1);

  if (!mosqueData || !activeMosqueId) {
    return <LoadingState variant="list" label="Memuat manajemen pengurus..." />;
  }

  function buildInviteMessage(email: string, perms: MemberPermissions): string {
    const portalUrl = typeof window !== "undefined" ? window.location.origin : "";
    const accessSummary = formatPermissionsSummary(perms);
    return `Assalamualaikum. Anda telah diundang sebagai pengurus di Portal DKM ${mosqueData?.config.name ?? "Masjid"} dengan hak akses: ${accessSummary}. Silakan buka ${portalUrl} lalu masuk menggunakan alamat email ${email}.`;
  }

  async function onCopyInvite(email: string, perms: MemberPermissions) {
    try {
      await navigator.clipboard.writeText(buildInviteMessage(email, perms));
      showToast.success("Pesan undangan disalin ke papan klip.");
    } catch {
      showToast.error("Browser tidak dapat menyalin otomatis.");
    }
  }

  function toggleInvitePermission(key: PermissionKey) {
    setInvitePermissions((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (hasAnyPermission(next)) setInvitePermsError(null);
      return next;
    });
  }

  async function onSendInvite(e: FormEvent) {
    e.preventDefault();
    if (!activeMosqueId || !user || !mosqueData) return;
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setInviteEmailError("Masukkan alamat email pengurus yang valid.");
      return;
    }
    if (!hasAnyPermission(invitePermissions)) {
      setInvitePermsError("Centang minimal 1 hak akses menu untuk pengurus yang diundang.");
      return;
    }

    setInviteEmailError(null);
    setInvitePermsError(null);
    const emailKey = encodeEmailKey(cleanEmail);
    const nowMs = Date.now();
    const compatRole = deriveCompatRole(invitePermissions);
    setInviteBusy(true);
    try {
      await update(ref(db), {
        [`invites/${activeMosqueId}/${emailKey}`]: {
          email: cleanEmail,
          role: compatRole,
          permissions: invitePermissions,
          mosqueName: mosqueData.config.name,
          invitedBy: user.uid,
          invitedAt: nowMs,
        },
        [`userInvites/${emailKey}/${activeMosqueId}`]: {
          role: compatRole,
          permissions: invitePermissions,
          mosqueName: mosqueData.config.name,
          invitedAt: nowMs,
        },
      });
      setLastCreatedInvite({ email: cleanEmail, permissions: { ...invitePermissions } });
      setInviteEmail("");
      showToast.success(
        `Undangan untuk ${cleanEmail} (${formatPermissionsSummary(invitePermissions)}) berhasil dibuat.`,
      );
      refreshMembers();
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal membuat undangan pengurus."));
    } finally {
      setInviteBusy(false);
    }
  }

  function toggleMemberDraftPermission(member: MemberRecord, key: PermissionKey) {
    const isSelf = member.uid === user?.uid;
    if (isSelf && key === "administrasi") {
      showToast.error("Hak akses Administrasi pada akun Anda sendiri tidak dapat dilepas.");
      return;
    }
    const base = draftPermsByUid[member.uid] ?? resolveMemberPermissions(member);
    setDraftPermsByUid((prev) => ({
      ...prev,
      [member.uid]: {
        ...base,
        [key]: !base[key],
      },
    }));
  }

  function cancelMemberDraft(uid: string) {
    setDraftPermsByUid((prev) => {
      const next = { ...prev };
      delete next[uid];
      return next;
    });
  }

  function requestSaveMemberPermissions(member: MemberRecord) {
    const nextPerms = draftPermsByUid[member.uid] ?? resolveMemberPermissions(member);
    if (!hasAnyPermission(nextPerms)) {
      showToast.error("Centang minimal 1 hak akses, atau gunakan tombol Nonaktifkan jika ingin mencabut seluruh akses.");
      return;
    }
    if (member.uid === user?.uid && !nextPerms.administrasi) {
      showToast.error("Hak akses Administrasi pada akun Anda sendiri wajib tetap aktif.");
      return;
    }
    setPendingPermsChange({ member, nextPermissions: nextPerms });
  }

  async function onConfirmPermissionsChange() {
    if (!activeMosqueId || !pendingPermsChange) return;
    const { member, nextPermissions } = pendingPermsChange;
    const compatRole = deriveCompatRole(nextPermissions);
    setActionBusy(true);
    try {
      await update(ref(db), {
        [`members/${activeMosqueId}/${member.uid}/permissions`]: nextPermissions,
        [`members/${activeMosqueId}/${member.uid}/role`]: compatRole,
      });
      showToast.success(
        `Hak akses ${member.email} diperbarui: ${formatPermissionsSummary(nextPermissions)}.`,
      );
      setPendingPermsChange(null);
      cancelMemberDraft(member.uid);
      refreshMembers();
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal menyimpan perubahan hak akses."));
    } finally {
      setActionBusy(false);
    }
  }

  function requestToggleActive(member: MemberRecord) {
    if (member.uid === user?.uid && member.active) {
      showToast.error("Tidak dapat menonaktifkan akun Superadmin yang sedang Anda gunakan.");
      return;
    }
    setPendingToggleActive(member);
  }

  async function onConfirmToggleActive() {
    if (!activeMosqueId || !pendingToggleActive) return;
    const nextActive = !pendingToggleActive.active;
    setActionBusy(true);
    try {
      await update(ref(db), {
        [`members/${activeMosqueId}/${pendingToggleActive.uid}/active`]: nextActive,
      });
      showToast.success(
        `Akun ${pendingToggleActive.email} kini ${nextActive ? "diaktifkan" : "dinonaktifkan"}.`,
      );
      setPendingToggleActive(null);
      refreshMembers();
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal mengubah status pengurus."));
    } finally {
      setActionBusy(false);
    }
  }

  async function onConfirmRevokeInvite() {
    if (!activeMosqueId || !revokeInvite) return;
    setInviteBusy(true);
    try {
      await update(ref(db), {
        [`invites/${activeMosqueId}/${revokeInvite.emailKey}`]: null,
        [`userInvites/${revokeInvite.emailKey}/${activeMosqueId}`]: null,
      });
      setRevokeInvite(null);
      showToast.success("Undangan dibatalkan.");
      refreshMembers();
    } catch (err) {
      showToast.error(toFriendlyError(err, "Gagal membatalkan undangan."));
    } finally {
      setInviteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengurus DKM & Hak Akses"
        subtitle="Atur otorisasi setiap pengurus cukup dengan mencentang menu portal yang boleh diakses."
        badge={`${members.length} Terdaftar`}
      />

      {/* Invite Form with Granular Checkboxes */}
      <form onSubmit={(e) => void onSendInvite(e)} noValidate>
        <SectionCard
          title="Undang Pengurus Baru"
          description="Masukkan email pengurus dan centang menu portal yang boleh diakses."
          icon={UserPlus}
        >
          <FormField
            id="inv-email"
            label="Alamat Email Pengurus"
            error={inviteEmailError ?? undefined}
          >
            <input
              id="inv-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => {
                setInviteEmail(e.target.value);
                if (inviteEmailError) setInviteEmailError(null);
              }}
              placeholder="pengurus@contoh.com"
              className={inputClassName}
            />
          </FormField>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-on-surface">
                Pilih Hak Akses Menu (Ceklis)
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setInvitePermissions({ ...FULL_PERMISSIONS });
                    setInvitePermsError(null);
                  }}
                  className="min-h-9 px-3 py-1 text-xs"
                >
                  <CheckSquare className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Pilih Semua (Superadmin)</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setInvitePermissions({ ...EMPTY_PERMISSIONS })}
                  className="min-h-9 px-3 py-1 text-xs"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kosongkan</span>
                </Button>
              </div>
            </div>

            <PermissionCheckboxGrid
              idPrefix="inv-perm"
              value={invitePermissions}
              onToggle={toggleInvitePermission}
            />

            {invitePermsError ? (
              <p role="alert" className="text-xs font-semibold text-on-error-container">
                {invitePermsError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline/15 pt-4">
            <p className="text-xs text-on-surface-variant">
              Ringkasan akses:{" "}
              <strong className="text-on-surface">{formatPermissionsSummary(invitePermissions)}</strong>
            </p>
            <Button type="submit" disabled={inviteBusy}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{inviteBusy ? "Menyimpan Undangan..." : "Buat Undangan Pengurus"}</span>
            </Button>
          </div>

          {lastCreatedInvite ? (
            <div className="space-y-3 rounded-xl border border-primary/35 bg-secondary-container p-4 text-on-secondary-container">
              <div className="space-y-1">
                <p className="text-sm font-bold">Undangan siap dikirim ke {lastCreatedInvite.email}</p>
                <p className="text-xs leading-relaxed">
                  Portal tidak mengirim email otomatis. Kirim pesan berikut kepada pengurus yang bersangkutan agar mereka masuk memakai email tersebut.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => void onCopyInvite(lastCreatedInvite.email, lastCreatedInvite.permissions)}
                  className="text-xs"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin Pesan Undangan</span>
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    buildInviteMessage(lastCreatedInvite.email, lastCreatedInvite.permissions),
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-outline/35 bg-surface px-4 text-xs font-bold text-on-surface transition-colors hover:bg-surface-container-high"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kirim via WhatsApp</span>
                </a>
              </div>
            </div>
          ) : null}
        </SectionCard>
      </form>

      {loading ? (
        <LoadingState variant="list" label="Memuat daftar pengurus dan undangan..." />
      ) : loadError ? (
        <ErrorState title="Gagal memuat data pengurus" description={loadError} onRetry={refreshMembers} />
      ) : (
        <div className="space-y-6">
          {/* Active/Inactive Members with Checkbox Authorization */}
          <SectionCard
            title={`Pengurus Terdaftar (${members.length})`}
            description="Centang atau hapus centang hak akses menu per pengurus lalu klik Simpan Hak Akses."
            icon={Users}
          >
            {members.length === 0 ? (
              <EmptyState
                title="Belum ada pengurus terdaftar"
                description="Setelah pengurus masuk menggunakan email yang diundang, akunnya akan muncul di daftar ini."
              />
            ) : (
              <ul className="space-y-4">
                {members.map((m) => {
                  const isSelf = m.uid === user?.uid;
                  const savedPerms = resolveMemberPermissions(m);
                  const draftPerms = draftPermsByUid[m.uid] ?? savedPerms;
                  const hasChanges = !arePermissionsEqual(savedPerms, draftPerms);

                  return (
                    <li
                      key={m.uid}
                      className="space-y-3 rounded-xl border border-outline/20 bg-surface-container/35 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-on-surface">{m.displayName || m.email}</p>
                            {isSelf ? <Badge tone="primary">Akun Anda</Badge> : null}
                            <Badge tone={m.active ? "success" : "danger"}>
                              {m.active ? "Aktif" : "Nonaktif"}
                            </Badge>
                          </div>
                          <p className="truncate text-xs text-on-surface-variant">{m.email}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isSelf || actionBusy}
                            onClick={() => requestToggleActive(m)}
                            className="text-xs"
                          >
                            {m.active ? "Nonaktifkan" : "Aktifkan"}
                          </Button>
                        </div>
                      </div>

                      <PermissionCheckboxGrid
                        idPrefix={`member-${m.uid}`}
                        value={draftPerms}
                        disabledKeys={isSelf ? ["administrasi"] : []}
                        onToggle={(key) => toggleMemberDraftPermission(m, key)}
                      />

                      {hasChanges ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-tertiary/45 bg-primary-container px-3.5 py-2.5 text-xs text-on-primary-container">
                          <span className="font-semibold">
                            Perubahan belum disimpan: {formatPermissionsSummary(draftPerms)}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              disabled={actionBusy}
                              onClick={() => cancelMemberDraft(m.uid)}
                              className="min-h-9 px-3 py-1 text-xs"
                            >
                              Batal
                            </Button>
                            <Button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => requestSaveMemberPermissions(m)}
                              className="min-h-9 bg-tertiary px-3 py-1 text-xs text-on-tertiary hover:brightness-105"
                            >
                              Simpan Hak Akses
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

          {/* Pending Invites */}
          <SectionCard title={`Undangan Menunggu Aktivasi (${invites.length})`} icon={MailCheck}>
            {invites.length === 0 ? (
              <EmptyState
                title="Tidak ada undangan tertunda"
                description="Semua undangan telah diklaim atau belum ada undangan baru yang dibuat."
              />
            ) : (
              <ul className="space-y-2.5">
                {invites.map((inv) => {
                  const invPerms = resolveMemberPermissions(inv);
                  return (
                    <li
                      key={inv.emailKey}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline/20 bg-surface-container/35 p-4"
                    >
                      <div className="space-y-1.5">
                        <p className="font-bold text-on-surface">{inv.email}</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {PERMISSION_OPTIONS.filter((opt) => invPerms[opt.key]).map((opt) => (
                            <Badge key={opt.key} tone="success">
                              {opt.shortLabel}
                            </Badge>
                          ))}
                        </div>
                        <p className="text-xs text-on-surface-variant">
                          Diundang: {formatWibDateTime(inv.invitedAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void onCopyInvite(inv.email, invPerms)}
                          className="text-xs"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salin Pesan</span>
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          aria-label={`Batalkan undangan ${inv.email}`}
                          onClick={() => setRevokeInvite(inv)}
                          className="text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Batalkan</span>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </div>
      )}

      {/* Confirm Permissions Change */}
      <ConfirmDialog
        open={Boolean(pendingPermsChange)}
        title="Simpan Perubahan Hak Akses?"
        description={
          pendingPermsChange
            ? `Hak akses ${pendingPermsChange.member.email} akan diperbarui menjadi: ${formatPermissionsSummary(
                pendingPermsChange.nextPermissions,
              )}.`
            : undefined
        }
        confirmLabel="Ya, Simpan Hak Akses"
        danger={Boolean(pendingPermsChange?.nextPermissions.administrasi)}
        busy={actionBusy}
        onConfirm={() => void onConfirmPermissionsChange()}
        onCancel={() => setPendingPermsChange(null)}
      />

      {/* Confirm Activate/Deactivate */}
      <ConfirmDialog
        open={Boolean(pendingToggleActive)}
        title={pendingToggleActive?.active ? "Nonaktifkan Akun Pengurus?" : "Aktifkan Kembali Akun Pengurus?"}
        description={
          pendingToggleActive?.active
            ? `Akun ${pendingToggleActive.email} tidak akan bisa membuka atau mengubah data masjid di portal.`
            : `Akun ${pendingToggleActive?.email ?? ""} akan mendapatkan akses kembali sesuai hak akses yang dicentang.`
        }
        confirmLabel={pendingToggleActive?.active ? "Ya, Nonaktifkan" : "Ya, Aktifkan"}
        danger={Boolean(pendingToggleActive?.active)}
        busy={actionBusy}
        onConfirm={() => void onConfirmToggleActive()}
        onCancel={() => setPendingToggleActive(null)}
      />

      {/* Confirm Revoke Invite */}
      <ConfirmDialog
        open={Boolean(revokeInvite)}
        title="Batalkan Undangan Pengurus?"
        description={`Undangan untuk ${revokeInvite?.email ?? ""} akan dihapus dan tidak dapat diklaim.`}
        confirmLabel="Ya, Batalkan Undangan"
        danger
        busy={inviteBusy}
        onConfirm={() => void onConfirmRevokeInvite()}
        onCancel={() => setRevokeInvite(null)}
      />
    </div>
  );
}
