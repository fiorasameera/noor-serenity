import {
  CalendarClock,
  Home,
  LogOut,
  Menu,
  WalletCards,
  WifiOff,
  X,
} from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { toFriendlyError } from "../lib/friendlyError";
import { SPRING_SNAPPY } from "../lib/motionTokens";
import { deriveCompatRole, getEffectivePermissions, hasAnyPermission, PERMISSION_OPTIONS } from "../lib/permissions";
import {
  getActiveGroupForPath,
  getPageTitleForPath,
  getVisibleGroupsForPermissions,
} from "../lib/portalNavigation";
import { useSessionStore } from "../store/useSessionStore";
import type { MemberPermissions, MemberRole } from "../types/mosque";
import { PageTransition } from "./motion/PageTransition";
import { EmptyState, ErrorState, LoadingState, StatusBanner } from "./StateViews";
import { ThemeToggle } from "./ThemeToggle";

function formatAccessBadge(
  perms: MemberPermissions | null,
  role: MemberRole | null,
): string {
  const effective = getEffectivePermissions(perms, role);
  if (!effective || !hasAnyPermission(effective)) return "Belum ada akses";
  const compat = deriveCompatRole(effective);
  if (compat === "superadmin") return "Superadmin";
  if (compat === "manager") return "Admin Signage & Kas";
  if (compat === "treasurer") return "Bendahara";
  if (compat === "content_admin") return "Admin Konten / Dakwah";
  const activeLabels = PERMISSION_OPTIONS.filter((opt) => effective[opt.key]).map(
    (opt) => opt.shortLabel,
  );
  return activeLabels.length <= 2 ? activeLabels.join(" + ") : `${activeLabels.length} Hak Akses`;
}

export function AppShell() {
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyBanner, setVerifyBanner] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerDialogRef = useRef<HTMLDialogElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  const {
    authReady,
    user,
    memberships,
    activeMosqueId,
    activeRole,
    activePermissions,
    activeMemberFlag,
    mosqueData,
    mosqueLoading,
    sessionError,
    pendingInviteNotice,
    selectMosque,
    refreshMemberships,
    sendVerificationEmail,
    logout,
  } = useSessionStore();

  async function onSendVerification() {
    setVerifyBusy(true);
    setVerifyBanner(null);
    try {
      const msg = await sendVerificationEmail();
      setVerifyBanner({ kind: "success", message: msg });
    } catch (err) {
      setVerifyBanner({
        kind: "error",
        message: toFriendlyError(err, "Gagal mengirim email verifikasi."),
      });
    } finally {
      setVerifyBusy(false);
    }
  }

  useEffect(() => {
    const titlePrefix = getPageTitleForPath(location.pathname);
    const mosqueName = mosqueData?.config?.name ?? "Digital Signage Masjid";
    document.title = `${titlePrefix} | ${mosqueName}`;
  }, [location.pathname, mosqueData?.config?.name]);

  useEffect(() => {
    const onPopState = () => setDrawerOpen(false);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const showSidebar = activeMemberFlag && location.pathname !== "/";
  const effectiveDrawerOpen = showSidebar && drawerOpen;

  useEffect(() => {
    const dialog = drawerDialogRef.current;
    if (!dialog) return;

    if (effectiveDrawerOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
      drawerCloseRef.current?.focus();
    } else if (dialog.open || dialog.hasAttribute("open")) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [effectiveDrawerOpen]);

  function closeDrawer() {
    setDrawerOpen(false);
    moreTriggerRef.current?.focus();
  }

  const effectivePermissions = getEffectivePermissions(activePermissions, activeRole);
  const accessBadgeText = formatAccessBadge(effectivePermissions, activeRole);
  const visibleGroups = getVisibleGroupsForPermissions(effectivePermissions);
  const activeGroup = getActiveGroupForPath(location.pathname, activeRole, effectivePermissions);
  const canAccessSignage = Boolean(effectivePermissions?.signage);
  const canAccessKas = Boolean(effectivePermissions?.kas);

  const renderNavContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="noor-scroll min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {/* Deep Emerald Brand Crest with Ivory-Framed Logo */}
        <div className="noor-emerald-banner relative overflow-hidden rounded-2xl p-3.5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 left-0 h-0.5 bg-gradient-to-r from-[#D9B45B]/30 via-[#D9B45B] to-[#D9B45B]/30"
          />
          <img
            src="/images/header-mihrab-pattern.webp"
            alt=""
            width={1200}
            height={514}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
          />
          <div className="relative z-10 flex items-center gap-3">
            {mosqueData?.config?.logoUrl ? (
              <img
                src={mosqueData.config.logoUrl}
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-[10px] border border-[#D9B45B]/55 bg-[#FFFDF8] object-contain p-1"
              />
            ) : (
              <img
                src="/logo-dkm.png"
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-[10px] border border-[#D9B45B]/55 bg-[#FFFDF8] object-contain p-1"
              />
            )}
            <div className="min-w-0">
              <p className="line-clamp-2 break-words text-sm font-bold leading-snug text-[#FAF6EE]">
                {mosqueData?.config?.name ?? "Portal DKM"}
              </p>
              <span className="mt-0.5 inline-flex items-center rounded-[6px] bg-[#12503B] px-1.5 py-0.5 text-[10px] font-bold text-[#F2D27A]">
                {accessBadgeText}
              </span>
            </div>
          </div>

          {memberships.length > 1 ? (
            <div className="relative z-10 mt-3">
              <label htmlFor={onNavigate ? "mosque-switcher-drawer" : "mosque-switcher"} className="sr-only">
                Pilih Masjid
              </label>
              <select
                id={onNavigate ? "mosque-switcher-drawer" : "mosque-switcher"}
                value={activeMosqueId ?? ""}
                onChange={(e) => selectMosque(e.target.value)}
                className="min-h-11 w-full rounded-[10px] border border-[#D9B45B]/35 bg-[#12503B] px-2.5 text-xs font-semibold text-[#FAF6EE]"
              >
                {memberships.map((m) => (
                  <option key={m.mosqueId} value={m.mosqueId}>
                    {m.mosqueName}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <LayoutGroup id={onNavigate ? "drawer-nav" : "sidebar-nav"}>
          <nav aria-label="Menu Portal DKM" className="space-y-3.5">
            {visibleGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                <p className="px-2.5 text-[10px] font-bold tracking-[0.08em] text-on-surface-variant uppercase">
                  {group.heading}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          end={item.to === "/"}
                          onClick={onNavigate}
                          className={({ isActive }) =>
                            `relative flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm transition-colors lg:min-h-9 lg:py-1.5 lg:text-[13px] ${
                              isActive
                                ? "font-bold text-on-primary-container"
                                : "font-medium text-on-surface hover:bg-surface-container"
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive ? (
                                <motion.span
                                  layoutId={onNavigate ? "drawer-active-pill" : "sidebar-active-pill"}
                                  transition={SPRING_SNAPPY}
                                  aria-hidden="true"
                                  className="absolute inset-0 rounded-[10px] border-l-[3px] border-tertiary bg-primary-container shadow-xs"
                                />
                              ) : null}
                              <Icon
                                className={`relative z-10 h-4 w-4 shrink-0 ${
                                  isActive ? "text-tertiary" : "text-primary"
                                }`}
                                aria-hidden={true}
                              />
                              <span className="relative z-10 truncate">{item.label}</span>
                            </>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </LayoutGroup>
      </div>

      {/* Bottom Account Dock */}
      <div className="shrink-0 space-y-2.5 rounded-xl border border-outline/20 bg-surface-container/65 p-3">
        <p className="truncate px-0.5 text-xs font-medium text-on-surface-variant">{user?.email}</p>
        <div className="flex items-center gap-1.5">
          <ThemeToggle compact className="min-h-11 bg-surface lg:min-h-9 lg:px-2.5" />
          <button
            type="button"
            onClick={() => void logout()}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-error/30 bg-surface px-2.5 py-2 text-xs font-bold text-on-error-container transition-colors hover:bg-error-container lg:min-h-9 lg:py-1.5"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-neutral text-on-surface">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {/* Top Header: shown on mobile for feature pages, and across all viewports when sidebar is hidden */}
      <header
        className={`sticky top-0 z-30 border-b border-outline/18 bg-surface/92 px-4 py-2.5 backdrop-blur-md print:hidden sm:px-6 ${
          showSidebar ? "lg:hidden" : "lg:px-8"
        }`}
      >
        <div
          className={`flex items-center justify-between gap-3 ${
            showSidebar ? "" : "mx-auto w-full max-w-6xl"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {mosqueData?.config?.logoUrl ? (
              <img
                src={mosqueData.config.logoUrl}
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-[10px] border border-[#D9B45B]/50 bg-[#FFFDF8] object-contain p-1"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#D9B45B]/50 bg-[#0B3B2B] text-xs font-extrabold text-[#D9B45B]"
              >
                DKM
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-on-surface">
                {mosqueData?.config?.name ?? "Portal DKM"}
              </p>
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                <p className="truncate text-xs font-semibold text-on-surface-variant">{accessBadgeText}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {!showSidebar && user?.email ? (
              <p className="hidden max-w-56 truncate rounded-[8px] border border-outline/20 bg-surface-container/65 px-2.5 py-1 text-xs font-medium text-on-surface-variant md:block">
                {user.email}
              </p>
            ) : null}

            {memberships.length > 1 ? (
              <select
                aria-label="Pilih Masjid"
                value={activeMosqueId ?? ""}
                onChange={(e) => selectMosque(e.target.value)}
                className="min-h-11 rounded-[10px] border border-outline/35 bg-surface-container px-2.5 text-xs font-semibold text-on-surface"
              >
                {memberships.map((m) => (
                  <option key={m.mosqueId} value={m.mosqueId}>
                    {m.mosqueName}
                  </option>
                ))}
              </select>
            ) : null}

            <ThemeToggle compact />

            <button
              type="button"
              aria-label="Keluar Akun"
              onClick={() => void logout()}
              className={`inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-error/30 bg-surface px-3 text-xs font-bold text-on-error-container transition-colors hover:bg-error-container ${
                showSidebar ? "lg:hidden" : ""
              }`}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar Akun</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Modal Drawer (<dialog> provides native focus trap & Escape handling) */}
      {showSidebar ? (
        <dialog
          ref={drawerDialogRef}
          id="mobile-nav-drawer"
          aria-label="Navigasi Utama Portal"
          onCancel={(e) => {
            e.preventDefault();
            closeDrawer();
          }}
          onClick={(e) => {
            if (e.target === drawerDialogRef.current) {
              closeDrawer();
            }
          }}
          className="m-0 h-dvh max-h-dvh w-80 max-w-[85vw] border-r border-outline/25 bg-surface p-4 text-on-surface shadow-2xl backdrop:bg-primary-container/55 backdrop:backdrop-blur-[2px] lg:hidden"
        >
          {effectiveDrawerOpen ? (
            <div className="flex h-full flex-col">
              <div className="mb-3 flex items-center justify-between border-b border-outline/15 pb-2.5">
                <span className="text-sm font-bold text-on-surface">Navigasi Portal</span>
                <button
                  ref={drawerCloseRef}
                  type="button"
                  aria-label="Tutup menu navigasi"
                  onClick={closeDrawer}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-outline/30 bg-surface-container text-on-surface hover:bg-surface-container-high"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {renderNavContent(() => setDrawerOpen(false))}
              </div>
            </div>
          ) : null}
        </dialog>
      ) : null}

      <div className="mx-auto flex max-w-[1360px]">
        {/* Desktop Persistent Sidebar (only shown on feature pages, hidden on Home and category choices) */}
        {showSidebar ? (
          <aside className="hidden w-[276px] shrink-0 border-r border-outline/18 bg-surface/75 print:hidden lg:block">
            <div className="sticky top-0 h-dvh p-4">{renderNavContent()}</div>
          </aside>
        ) : null}

        {/* Main Workspace */}
        <main
          id="main-content"
          tabIndex={-1}
          className={`min-w-0 flex-1 px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:py-8 ${
            showSidebar ? "pb-28 lg:pb-12" : "pb-12"
          }`}
        >
          {!isOnline ? (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto mb-5 flex max-w-6xl items-center gap-2.5 rounded-xl border border-error/40 bg-error-container px-4 py-3 text-sm font-semibold text-on-error-container"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sedang offline. Perubahan baru belum dapat disimpan sampai internet tersambung kembali.</span>
            </div>
          ) : null}

          {!authReady || mosqueLoading ? (
            <div className="mx-auto max-w-6xl">
              <LoadingState
                variant={location.pathname === "/" ? "home" : "cards"}
                label={!authReady ? "Memeriksa sesi Portal DKM..." : "Memuat konfigurasi masjid dan hak akses pengurus..."}
              />
            </div>
          ) : sessionError ? (
            <div className="mx-auto max-w-6xl">
              <ErrorState
                title="Gagal memuat data masjid"
                description={sessionError}
                onRetry={() => void refreshMemberships()}
              />
            </div>
          ) : !activeMosqueId || !activeMemberFlag ? (
            <div className="mx-auto max-w-xl space-y-4 py-8">
              {verifyBanner ? <StatusBanner kind={verifyBanner.kind} message={verifyBanner.message} /> : null}
              <EmptyState
                title={
                  memberships.length > 0 && !activeMemberFlag
                    ? "Akun Pengurus Nonaktif"
                    : "Belum Terhubung ke Masjid"
                }
                description={
                  pendingInviteNotice ??
                  (memberships.length > 0 && !activeMemberFlag
                    ? "Status keanggotaan Anda dinonaktifkan oleh Superadmin. Hubungi Superadmin / Admin DKM apabila memerlukan akses kembali."
                    : `Akun ${user?.email ?? ""} belum memiliki akses pengurus aktif atau undangan yang terverifikasi. Pastikan Anda masuk dengan alamat email yang diundang oleh Superadmin.`)
                }
                actionLabel="Periksa Undangan Ulang"
                onAction={() => void refreshMemberships()}
                secondaryActionLabel={
                  pendingInviteNotice ? (verifyBusy ? "Mengirim Email..." : "Kirim Email Verifikasi") : undefined
                }
                onSecondaryAction={pendingInviteNotice ? () => void onSendVerification() : undefined}
                secondaryBusy={verifyBusy}
              />
            </div>
          ) : (
            <div className="mx-auto max-w-6xl space-y-6">
              {showSidebar && activeGroup && activeGroup.items.length > 1 ? (
                <LayoutGroup id="mobile-subnav">
                  <nav
                    aria-label={`Submenu ${activeGroup.shortTitle}`}
                    className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-outline/18 pb-3 print:hidden lg:hidden"
                  >
                    {activeGroup.items.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          `relative inline-flex min-h-11 shrink-0 items-center rounded-[10px] border px-3.5 text-xs font-bold whitespace-nowrap transition-colors ${
                            isActive
                              ? "border-primary-container text-on-primary-container"
                              : "border-outline/30 bg-surface text-on-surface hover:bg-surface-container"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive ? (
                              <motion.span
                                layoutId="mobile-subnav-pill"
                                transition={SPRING_SNAPPY}
                                aria-hidden="true"
                                className="absolute inset-0 rounded-[9px] bg-primary-container"
                              />
                            ) : null}
                            <span className="relative z-10">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    ))}
                  </nav>
                </LayoutGroup>
              ) : null}
              <PageTransition transitionKey={`${location.pathname}${location.search}`}>
                <Outlet />
              </PageTransition>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (only shown on feature pages together with sidebar) */}
      {showSidebar ? (
        <LayoutGroup id="mobile-bottom-nav">
          <nav
            aria-label="Navigasi Cepat Seluler"
            className="fixed right-0 bottom-0 left-0 z-30 flex items-stretch justify-around gap-1 border-t border-outline/20 bg-surface/95 px-2 pt-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))] backdrop-blur-md print:hidden lg:hidden"
          >
            {(() => {
              const isHomeActive = location.pathname === "/";
              const isSignageActive = location.pathname.startsWith("/signage");
              const isKasActive = location.pathname.startsWith("/kas");
              const isMoreActive =
                effectiveDrawerOpen ||
                location.pathname.startsWith("/aset") ||
                location.pathname.startsWith("/web") ||
                location.pathname === "/pengurus" ||
                location.pathname === "/perangkat";
              return (
                <>
                  <Link
                    to="/"
                    onClick={() => setDrawerOpen(false)}
                    className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] px-2 text-xs font-bold transition-colors ${
                      isHomeActive ? "text-on-secondary-container" : "text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    {isHomeActive ? (
                      <motion.span
                        layoutId="mobile-bottom-pill"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-[10px] bg-secondary-container"
                      />
                    ) : null}
                    <Home className="relative z-10 h-4 w-4" aria-hidden="true" />
                    <span className="relative z-10">Beranda</span>
                  </Link>
                  {canAccessSignage ? (
                    <Link
                      to="/signage/profil"
                      onClick={() => setDrawerOpen(false)}
                      className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] px-2 text-xs font-bold transition-colors ${
                        isSignageActive
                          ? "text-on-secondary-container"
                          : "text-on-surface-variant hover:bg-surface-container"
                      }`}
                    >
                      {isSignageActive ? (
                        <motion.span
                          layoutId="mobile-bottom-pill"
                          transition={SPRING_SNAPPY}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-[10px] bg-secondary-container"
                        />
                      ) : null}
                      <CalendarClock className="relative z-10 h-4 w-4" aria-hidden="true" />
                      <span className="relative z-10">Signage</span>
                    </Link>
                  ) : null}
                  {canAccessKas ? (
                    <Link
                      to="/kas/input"
                      onClick={() => setDrawerOpen(false)}
                      className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] px-2 text-xs font-bold transition-colors ${
                        isKasActive
                          ? "text-on-secondary-container"
                          : "text-on-surface-variant hover:bg-surface-container"
                      }`}
                    >
                      {isKasActive ? (
                        <motion.span
                          layoutId="mobile-bottom-pill"
                          transition={SPRING_SNAPPY}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-[10px] bg-secondary-container"
                        />
                      ) : null}
                      <WalletCards className="relative z-10 h-4 w-4" aria-hidden="true" />
                      <span className="relative z-10">Kas</span>
                    </Link>
                  ) : null}
                  <button
                    ref={moreTriggerRef}
                    type="button"
                    aria-expanded={effectiveDrawerOpen}
                    aria-controls="mobile-nav-drawer"
                    onClick={() => setDrawerOpen(true)}
                    className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] px-2 text-xs font-bold transition-colors ${
                      isMoreActive
                        ? "text-on-secondary-container"
                        : "text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    {isMoreActive ? (
                      <motion.span
                        layoutId="mobile-bottom-pill"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-[10px] bg-secondary-container"
                      />
                    ) : null}
                    <Menu className="relative z-10 h-4 w-4" aria-hidden="true" />
                    <span className="relative z-10">Lainnya</span>
                  </button>
                </>
              );
            })()}
          </nav>
        </LayoutGroup>
      ) : null}
    </div>
  );
}
