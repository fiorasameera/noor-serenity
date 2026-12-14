import { onAuthStateChanged, sendEmailVerification, signOut, type User } from "firebase/auth";
import { get, onValue, ref, serverTimestamp, update, type Unsubscribe } from "firebase/database";
import { create } from "zustand";
import { encodeEmailKey } from "../lib/emailKey";
import { auth, db, DEFAULT_MOSQUE_ID } from "../lib/firebase";
import { toFriendlyError } from "../lib/friendlyError";
import { resolveMemberPermissions } from "../lib/permissions";
import type { MemberPermissions, MemberRole, MosqueData } from "../types/mosque";

export interface MosqueMembershipSummary {
  mosqueId: string;
  mosqueName: string;
  role: MemberRole;
  permissions: MemberPermissions;
  active: boolean;
}

interface SessionState {
  authReady: boolean;
  user: User | null;
  memberships: MosqueMembershipSummary[];
  activeMosqueId: string | null;
  activeRole: MemberRole | null;
  activePermissions: MemberPermissions | null;
  activeMemberFlag: boolean;
  mosqueData: MosqueData | null;
  mosqueLoading: boolean;
  sessionError: string | null;
  pendingInviteNotice: string | null;
  initAuthListener: () => () => void;
  selectMosque: (mosqueId: string) => void;
  refreshMemberships: () => Promise<void>;
  sendVerificationEmail: () => Promise<string>;
  logout: () => Promise<void>;
}

let activeMosqueUnsub: Unsubscribe | null = null;

function clearMosqueListener() {
  if (activeMosqueUnsub) {
    activeMosqueUnsub();
    activeMosqueUnsub = null;
  }
}

async function claimVerifiedInvites(user: User): Promise<number> {
  if (!user.email || !user.emailVerified) return 0;
  const emailKey = encodeEmailKey(user.email);
  const invitesSnap = await get(ref(db, `userInvites/${emailKey}`));
  if (!invitesSnap.exists()) return 0;

  const inviteMap = invitesSnap.val() as Record<
    string,
    { role: MemberRole; permissions?: Partial<MemberPermissions>; mosqueName?: string }
  >;
  const nowMs = Date.now();
  let claimedCount = 0;

  for (const [mosqueId, invite] of Object.entries(inviteMap)) {
    const memberSnap = await get(ref(db, `members/${mosqueId}/${user.uid}`));
    if (memberSnap.exists()) {
      await update(ref(db), {
        [`invites/${mosqueId}/${emailKey}`]: null,
        [`userInvites/${emailKey}/${mosqueId}`]: null,
      });
      continue;
    }

    const memberPayload: Record<string, unknown> = {
      role: invite.role,
      email: user.email.toLowerCase(),
      displayName: user.displayName || user.email.split("@")[0],
      active: true,
      addedBy: "invite",
      addedAt: nowMs,
    };
    if (invite.permissions && typeof invite.permissions === "object") {
      memberPayload.permissions = resolveMemberPermissions({
        role: invite.role,
        permissions: invite.permissions,
      });
    }

    await update(ref(db), {
      [`members/${mosqueId}/${user.uid}`]: memberPayload,
      [`userMemberships/${user.uid}/${mosqueId}`]: {
        joinedAt: serverTimestamp(),
      },
      [`invites/${mosqueId}/${emailKey}`]: null,
      [`userInvites/${emailKey}/${mosqueId}`]: null,
    });
    claimedCount += 1;
  }

  return claimedCount;
}

async function loadUserMemberships(user: User): Promise<{
  memberships: MosqueMembershipSummary[];
  unverifiedInviteCount: number;
}> {
  let claimed = 0;
  let unverifiedInviteCount = 0;

  if (user.email && !user.emailVerified) {
    try {
      await user.reload();
      if (auth.currentUser?.emailVerified) {
        await auth.currentUser.getIdToken(true);
      }
    } catch {
      // Keep cached user state when offline
    }
  }

  const currentUser = auth.currentUser ?? user;

  if (currentUser.email && !currentUser.emailVerified) {
    unverifiedInviteCount = 1;
  } else {
    claimed = await claimVerifiedInvites(currentUser);
  }

  const membershipsSnap = await get(ref(db, `userMemberships/${currentUser.uid}`));
  if (!membershipsSnap.exists()) {
    return { memberships: [], unverifiedInviteCount: claimed > 0 ? 0 : unverifiedInviteCount };
  }

  const membershipIds = Object.keys(membershipsSnap.val() as Record<string, unknown>);
  const results: MosqueMembershipSummary[] = [];

  for (const mosqueId of membershipIds) {
    const memberSnap = await get(ref(db, `members/${mosqueId}/${currentUser.uid}`));
    if (!memberSnap.exists()) continue;
    const member = memberSnap.val() as {
      role: MemberRole;
      permissions?: Partial<MemberPermissions>;
      active: boolean;
    };
    let mosqueName = mosqueId;
    if (member.active) {
      const nameSnap = await get(ref(db, `mosques/${mosqueId}/config/name`));
      if (nameSnap.exists()) {
        mosqueName = String(nameSnap.val());
      }
    }
    results.push({
      mosqueId,
      mosqueName,
      role: member.role,
      permissions: resolveMemberPermissions(member),
      active: member.active,
    });
  }

  return { memberships: results, unverifiedInviteCount: 0 };
}

export const useSessionStore = create<SessionState>((set, getState) => ({
  authReady: false,
  user: null,
  memberships: [],
  activeMosqueId: null,
  activeRole: null,
  activePermissions: null,
  activeMemberFlag: false,
  mosqueData: null,
  mosqueLoading: false,
  sessionError: null,
  pendingInviteNotice: null,

  initAuthListener: () => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      clearMosqueListener();
      if (!user) {
        set({
          authReady: true,
          user: null,
          memberships: [],
          activeMosqueId: null,
          activeRole: null,
          activePermissions: null,
          activeMemberFlag: false,
          mosqueData: null,
          mosqueLoading: false,
          sessionError: null,
          pendingInviteNotice: null,
        });
        return;
      }

      set({ user, mosqueLoading: true, sessionError: null });

      try {
        const { memberships, unverifiedInviteCount } = await loadUserMemberships(user);
        const activeList = memberships.filter((m) => m.active);
        const preferredId =
          activeList.find((m) => m.mosqueId === DEFAULT_MOSQUE_ID)?.mosqueId ??
          activeList[0]?.mosqueId ??
          memberships[0]?.mosqueId ??
          null;

        const chosen = memberships.find((m) => m.mosqueId === preferredId) ?? null;

        set({
          authReady: true,
          memberships,
          activeMosqueId: chosen?.mosqueId ?? null,
          activeRole: chosen?.role ?? null,
          activePermissions: chosen?.permissions ?? null,
          activeMemberFlag: chosen?.active ?? false,
          pendingInviteNotice:
            unverifiedInviteCount > 0 && memberships.length === 0
              ? "Email Anda belum terverifikasi. Verifikasi email terlebih dahulu untuk mengklaim undangan DKM."
              : null,
        });

        if (chosen && chosen.active) {
          getState().selectMosque(chosen.mosqueId);
        } else {
          set({ mosqueLoading: false });
        }
      } catch (err) {
        set({
          authReady: true,
          mosqueLoading: false,
          sessionError: toFriendlyError(err, "Gagal memuat keanggotaan pengurus DKM."),
        });
      }
    });

    return () => {
      unsubscribeAuth();
      clearMosqueListener();
    };
  },

  selectMosque: (mosqueId: string) => {
    clearMosqueListener();
    const chosen = getState().memberships.find((m) => m.mosqueId === mosqueId);
    set({
      activeMosqueId: mosqueId,
      activeRole: chosen?.role ?? null,
      activePermissions: chosen?.permissions ?? null,
      activeMemberFlag: chosen?.active ?? false,
      mosqueLoading: true,
      sessionError: null,
    });

    if (!chosen?.active) {
      set({ mosqueData: null, mosqueLoading: false });
      return;
    }

    const mosqueRef = ref(db, `mosques/${mosqueId}`);
    activeMosqueUnsub = onValue(
      mosqueRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          set({
            mosqueData: null,
            mosqueLoading: false,
            sessionError: `Data masjid "${mosqueId}" tidak ditemukan di database.`,
          });
          return;
        }
        set({
          mosqueData: snapshot.val() as MosqueData,
          mosqueLoading: false,
          sessionError: null,
        });
      },
      (error) => {
        set({
          mosqueLoading: false,
          sessionError: toFriendlyError(error, "Gagal membaca data masjid dari server."),
        });
      },
    );
  },

  refreshMemberships: async () => {
    const user = getState().user;
    if (!user) return;
    set({ mosqueLoading: true, sessionError: null });
    try {
      await user.reload();
      if (auth.currentUser) {
        await auth.currentUser.getIdToken(true);
      }
      const currentUser = auth.currentUser ?? user;
      const { memberships, unverifiedInviteCount } = await loadUserMemberships(currentUser);
      const activeList = memberships.filter((m) => m.active);
      const active =
        activeList.find((m) => m.mosqueId === getState().activeMosqueId) ??
        activeList.find((m) => m.mosqueId === DEFAULT_MOSQUE_ID) ??
        activeList[0] ??
        memberships[0] ??
        null;

      set({
        user: currentUser,
        memberships,
        activeMosqueId: active?.mosqueId ?? null,
        activeRole: active?.role ?? null,
        activePermissions: active?.permissions ?? null,
        activeMemberFlag: active?.active ?? false,
        pendingInviteNotice:
          unverifiedInviteCount > 0 && memberships.length === 0
            ? "Email Anda belum terverifikasi. Verifikasi email terlebih dahulu untuk mengklaim undangan DKM."
            : null,
      });
      if (active?.active) {
        getState().selectMosque(active.mosqueId);
      } else {
        set({ mosqueLoading: false });
      }
    } catch (err) {
      set({
        mosqueLoading: false,
        sessionError: toFriendlyError(err, "Gagal memeriksa ulang undangan DKM."),
      });
    }
  },

  sendVerificationEmail: async () => {
    const currentUser = auth.currentUser ?? getState().user;
    if (!currentUser || !currentUser.email) {
      throw new Error("Akun email tidak ditemukan.");
    }
    await sendEmailVerification(currentUser);
    return `Tautan verifikasi telah dikirim ke ${currentUser.email}. Periksa kotak masuk atau folder spam, klik tautannya, lalu tekan Periksa Undangan Ulang.`;
  },

  logout: async () => {
    clearMosqueListener();
    await signOut(auth);
  },
}));
