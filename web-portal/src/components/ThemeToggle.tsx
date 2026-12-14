import { Moon, Sun } from "lucide-react";
import { useThemeStore } from "../store/useThemeStore";

export function ThemeToggle({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useThemeStore();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={isDark ? "Ubah ke tema siang (Krem)" : "Ubah ke tema malam (Obsidian)"}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-outline/35 bg-surface-container/80 px-3 text-xs font-bold text-on-surface transition-colors hover:border-outline/55 hover:bg-surface-container-high ${className}`.trim()}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
          {compact ? <span className="hidden sm:inline">Mode Siang</span> : <span>Mode Siang</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          {compact ? <span className="hidden sm:inline">Mode Malam</span> : <span>Mode Malam</span>}
        </>
      )}
    </button>
  );
}
