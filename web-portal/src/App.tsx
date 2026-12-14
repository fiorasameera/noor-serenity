import { MotionConfig } from "motion/react";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { AppShell } from "./components/AppShell";
import { LoadingState } from "./components/StateViews";
import { ToastViewport } from "./components/ToastViewport";
import { getEffectivePermissions } from "./lib/permissions";
import { useSessionStore } from "./store/useSessionStore";
import type { PermissionKey } from "./types/mosque";

const LoginPage = lazy(() => import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const HomePage = lazy(() => import("./pages/HomePage").then((m) => ({ default: m.HomePage })));
const ProfilePage = lazy(() => import("./pages/signage/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const PrayerSchedulePage = lazy(() =>
  import("./pages/signage/PrayerSchedulePage").then((m) => ({ default: m.PrayerSchedulePage })),
);
const AudioSettingsPage = lazy(() =>
  import("./pages/signage/AudioSettingsPage").then((m) => ({ default: m.AudioSettingsPage })),
);
const StandbyPage = lazy(() => import("./pages/signage/StandbyPage").then((m) => ({ default: m.StandbyPage })));
const QuotesPage = lazy(() => import("./pages/signage/QuotesPage").then((m) => ({ default: m.QuotesPage })));
const RunningTextPage = lazy(() =>
  import("./pages/signage/RunningTextPage").then((m) => ({ default: m.RunningTextPage })),
);
const FridayOfficersPage = lazy(() =>
  import("./pages/signage/FridayOfficersPage").then((m) => ({ default: m.FridayOfficersPage })),
);
const MediaGalleryPage = lazy(() =>
  import("./pages/signage/MediaGalleryPage").then((m) => ({ default: m.MediaGalleryPage })),
);
const FinanceTvSettingsPage = lazy(() =>
  import("./pages/signage/FinanceTvSettingsPage").then((m) => ({ default: m.FinanceTvSettingsPage })),
);
const FinanceInputPage = lazy(() =>
  import("./pages/kas/FinanceInputPage").then((m) => ({ default: m.FinanceInputPage })),
);
const FinanceHistoryPage = lazy(() =>
  import("./pages/kas/FinanceHistoryPage").then((m) => ({ default: m.FinanceHistoryPage })),
);
const FinanceSummaryPage = lazy(() =>
  import("./pages/kas/FinanceSummaryPage").then((m) => ({ default: m.FinanceSummaryPage })),
);
const FinanceExportPage = lazy(() =>
  import("./pages/kas/FinanceExportPage").then((m) => ({ default: m.FinanceExportPage })),
);
const FinanceAccountsQrisPage = lazy(() =>
  import("./pages/kas/FinanceAccountsQrisPage").then((m) => ({ default: m.FinanceAccountsQrisPage })),
);
const WebContactPage = lazy(() =>
  import("./pages/web/WebContactPage").then((m) => ({ default: m.WebContactPage })),
);
const WebDkmOrgPage = lazy(() =>
  import("./pages/web/WebDkmOrgPage").then((m) => ({ default: m.WebDkmOrgPage })),
);
const AssetSummaryPage = lazy(() =>
  import("./pages/aset/AssetSummaryPage").then((m) => ({ default: m.AssetSummaryPage })),
);
const AssetsInventoryPage = lazy(() =>
  import("./pages/aset/AssetsInventoryPage").then((m) => ({ default: m.AssetsInventoryPage })),
);
const AssetBarcodesPage = lazy(() =>
  import("./pages/aset/AssetBarcodesPage").then((m) => ({ default: m.AssetBarcodesPage })),
);
const AssetMaintenance3PPage = lazy(() =>
  import("./pages/aset/AssetMaintenance3PPage").then((m) => ({ default: m.AssetMaintenance3PPage })),
);
const AssetExportPage = lazy(() =>
  import("./pages/aset/AssetExportPage").then((m) => ({ default: m.AssetExportPage })),
);
const MembersPage = lazy(() => import("./pages/admin/MembersPage").then((m) => ({ default: m.MembersPage })));
const DevicesPage = lazy(() => import("./pages/admin/DevicesPage").then((m) => ({ default: m.DevicesPage })));

function AuthGuard({ children }: { children: ReactNode }) {
  const { authReady, user } = useSessionStore();

  if (authReady && !user) {
    return <Navigate to="/masuk" replace />;
  }

  return <>{children}</>;
}

function PermissionGuard({ require, children }: { require: PermissionKey; children: ReactNode }) {
  const { activePermissions, activeRole, mosqueLoading } = useSessionStore();
  if (mosqueLoading) {
    return <LoadingState label="Memeriksa hak akses pengurus..." />;
  }
  const effective = getEffectivePermissions(activePermissions, activeRole);
  if (!effective || !effective[require]) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

const router = createBrowserRouter([
  { path: "/masuk", element: <LoginPage /> },
  {
    path: "/",
    element: (
      <AuthGuard>
        <AppShell />
      </AuthGuard>
    ),
    children: [
      { index: true, element: <HomePage /> },
      {
        path: "signage/profil",
        element: (
          <PermissionGuard require="signage">
            <ProfilePage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/jadwal",
        element: (
          <PermissionGuard require="signage">
            <PrayerSchedulePage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/audio",
        element: (
          <PermissionGuard require="signage">
            <AudioSettingsPage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/siaga",
        element: (
          <PermissionGuard require="signage">
            <StandbyPage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/mutiara",
        element: (
          <PermissionGuard require="signage">
            <QuotesPage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/running-text",
        element: (
          <PermissionGuard require="signage">
            <RunningTextPage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/petugas-jumat",
        element: (
          <PermissionGuard require="signage">
            <FridayOfficersPage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/media",
        element: (
          <PermissionGuard require="signage">
            <MediaGalleryPage />
          </PermissionGuard>
        ),
      },
      {
        path: "signage/kas-tv",
        element: <Navigate to="/kas/tampil-tv" replace />,
      },
      {
        path: "kas/input",
        element: (
          <PermissionGuard require="kas">
            <FinanceInputPage />
          </PermissionGuard>
        ),
      },
      {
        path: "kas/riwayat",
        element: (
          <PermissionGuard require="kas">
            <FinanceHistoryPage />
          </PermissionGuard>
        ),
      },
      {
        path: "kas/ringkasan",
        element: (
          <PermissionGuard require="kas">
            <FinanceSummaryPage />
          </PermissionGuard>
        ),
      },
      {
        path: "kas/ekspor",
        element: (
          <PermissionGuard require="kas">
            <FinanceExportPage />
          </PermissionGuard>
        ),
      },
      {
        path: "kas/tampil-tv",
        element: (
          <PermissionGuard require="kas">
            <FinanceTvSettingsPage />
          </PermissionGuard>
        ),
      },
      {
        path: "kas/rekening-qris",
        element: (
          <PermissionGuard require="kas">
            <FinanceAccountsQrisPage />
          </PermissionGuard>
        ),
      },
      {
        path: "web/informasi-kontak",
        element: (
          <PermissionGuard require="web_public">
            <WebContactPage />
          </PermissionGuard>
        ),
      },
      {
        path: "web/pengurus-masjid",
        element: (
          <PermissionGuard require="web_public">
            <WebDkmOrgPage />
          </PermissionGuard>
        ),
      },
      {
        path: "aset/ringkasan",
        element: (
          <PermissionGuard require="aset">
            <AssetSummaryPage />
          </PermissionGuard>
        ),
      },
      {
        path: "aset/inventaris",
        element: (
          <PermissionGuard require="aset">
            <AssetsInventoryPage />
          </PermissionGuard>
        ),
      },
      {
        path: "aset/stiker-barcode",
        element: (
          <PermissionGuard require="aset">
            <AssetBarcodesPage />
          </PermissionGuard>
        ),
      },
      {
        path: "aset/tindakan-3p",
        element: (
          <PermissionGuard require="aset">
            <AssetMaintenance3PPage />
          </PermissionGuard>
        ),
      },
      {
        path: "aset/ekspor",
        element: (
          <PermissionGuard require="aset">
            <AssetExportPage />
          </PermissionGuard>
        ),
      },
      {
        path: "pengurus",
        element: (
          <PermissionGuard require="administrasi">
            <MembersPage />
          </PermissionGuard>
        ),
      },
      {
        path: "perangkat",
        element: (
          <PermissionGuard require="administrasi">
            <DevicesPage />
          </PermissionGuard>
        ),
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

export function App() {
  const initAuthListener = useSessionStore((state) => state.initAuthListener);

  useEffect(() => {
    const unsubscribe = initAuthListener();
    return () => unsubscribe();
  }, [initAuthListener]);

  return (
    <MotionConfig reducedMotion="user">
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-neutral px-4">
            <div className="w-full max-w-md">
              <LoadingState label="Membuka halaman..." />
            </div>
          </div>
        }
      >
        <RouterProvider router={router} />
        <ToastViewport />
      </Suspense>
    </MotionConfig>
  );
}

export default App;
