"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { ArticleItem, GalleryItem } from "@/data";
import { useLenisScroll } from "@/components/motion/LenisProvider";

export type OverlayType =
  | null
  | { type: "dkm" }
  | { type: "finance"; tab: "kas" | "aset" }
  | { type: "qris" }
  | { type: "article"; article: ArticleItem }
  | { type: "gallery"; item: GalleryItem }
  | { type: "serambi" }
  | {
      type: "actionForm";
      tab: "peminjaman" | "pendaftaran";
      preset?: { programId?: string; assetId?: string };
    };

interface DrawerContextValue {
  activeOverlay: OverlayType;
  openDkm: () => void;
  openFinance: (tab?: "kas" | "aset") => void;
  openQris: () => void;
  openArticle: (article: ArticleItem) => void;
  openGalleryModal: (item: GalleryItem) => void;
  openSerambi: () => void;
  openActionForm: (
    tab?: "peminjaman" | "pendaftaran",
    preset?: { programId?: string; assetId?: string }
  ) => void;
  closeAll: () => void;
  toastMessage: string | null;
  showToast: (message: string) => void;
}

const DrawerContext = createContext<DrawerContextValue>({
  activeOverlay: null,
  openDkm: () => {},
  openFinance: () => {},
  openQris: () => {},
  openArticle: () => {},
  openGalleryModal: () => {},
  openSerambi: () => {},
  openActionForm: () => {},
  closeAll: () => {},
  toastMessage: null,
  showToast: () => {},
});

export function DrawerProvider({ children }: { children: React.ReactNode }) {
  const [activeOverlay, setActiveOverlay] = useState<OverlayType>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const { getLenis } = useLenisScroll();

  const closeAll = useCallback(() => {
    setActiveOverlay(null);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const lenis = getLenis();
    if (activeOverlay !== null) {
      lenis?.stop();
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      lenis?.start();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeOverlay !== null) {
        closeAll();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [activeOverlay, closeAll, getLenis]);

  const openDkm = useCallback(() => setActiveOverlay({ type: "dkm" }), []);
  const openFinance = useCallback(
    (tab: "kas" | "aset" = "kas") => setActiveOverlay({ type: "finance", tab }),
    []
  );
  const openQris = useCallback(() => setActiveOverlay({ type: "qris" }), []);
  const openArticle = useCallback(
    (article: ArticleItem) => setActiveOverlay({ type: "article", article }),
    []
  );
  const openGalleryModal = useCallback(
    (item: GalleryItem) => setActiveOverlay({ type: "gallery", item }),
    []
  );
  const openSerambi = useCallback(() => setActiveOverlay({ type: "serambi" }), []);
  const openActionForm = useCallback(
    (
      tab: "peminjaman" | "pendaftaran" = "pendaftaran",
      preset?: { programId?: string; assetId?: string }
    ) => setActiveOverlay({ type: "actionForm", tab, preset }),
    []
  );

  return (
    <DrawerContext.Provider
      value={{
        activeOverlay,
        openDkm,
        openFinance,
        openQris,
        openArticle,
        openGalleryModal,
        openSerambi,
        openActionForm,
        closeAll,
        toastMessage,
        showToast,
      }}
    >
      {children}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-[120] -translate-x-1/2 rounded-full border border-gold/50 bg-emerald-deep/95 px-5 py-2.5 text-xs font-semibold text-gold-light shadow-2xl backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}
    </DrawerContext.Provider>
  );
}

export function useDrawer() {
  return useContext(DrawerContext);
}
