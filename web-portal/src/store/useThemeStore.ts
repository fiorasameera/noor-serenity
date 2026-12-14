import { create } from "zustand";

export type PortalTheme = "light" | "dark";

const THEME_STORAGE_KEY = "dkm_portal_theme";

function readInitialTheme(): PortalTheme {
  if (typeof window === "undefined") return "light";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted browsers.
  }
  return "light";
}

export function applyPortalTheme(theme: PortalTheme): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", theme === "dark" ? "#070A08" : "#0B3B2B");
  }
}

interface ThemeState {
  theme: PortalTheme;
  setTheme: (theme: PortalTheme) => void;
  toggleTheme: () => void;
}

const initialTheme = readInitialTheme();
applyPortalTheme(initialTheme);

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  setTheme: (theme) => {
    applyPortalTheme(theme);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage quota errors.
      }
    }
    set({ theme });
  },
  toggleTheme: () => {
    const next: PortalTheme = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },
}));
