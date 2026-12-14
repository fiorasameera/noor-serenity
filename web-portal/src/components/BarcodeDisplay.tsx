import { useMemo } from "react";
import { encodeCode128, getBarcodeBarRects } from "../features/assets/code128Barcode";

interface BarcodeDisplayProps {
  value: string;
  size?: "sm" | "md" | "lg";
  showNumber?: boolean;
  className?: string;
}

const HEIGHT_CLASS: Record<NonNullable<BarcodeDisplayProps["size"]>, string> = {
  sm: "h-8",
  md: "h-12",
  lg: "h-16",
};

const TEXT_CLASS: Record<NonNullable<BarcodeDisplayProps["size"]>, string> = {
  sm: "text-[10px] tracking-[0.2em]",
  md: "text-xs tracking-[0.24em]",
  lg: "text-sm tracking-[0.28em]",
};

/**
 * Menampilkan barcode Code 128 dengan kontainer putih #FFFFFF dan bar hitam #000000
 * agar selalu mudah dipindai kamera/scanner walaupun portal berada di Dark Mode.
 */
export function BarcodeDisplay({
  value,
  size = "md",
  showNumber = true,
  className = "",
}: BarcodeDisplayProps) {
  const encoded = useMemo(() => {
    try {
      return encodeCode128(value);
    } catch {
      return null;
    }
  }, [value]);

  const rects = useMemo(() => (encoded ? getBarcodeBarRects(encoded) : []), [encoded]);

  if (!encoded) {
    return (
      <span className="font-mono text-xs text-on-surface-variant">{value}</span>
    );
  }

  return (
    <div
      className={`inline-flex flex-col items-center rounded-[8px] border border-outline/25 bg-[#FFFFFF] px-2 py-1.5 text-[#000000] ${className}`.trim()}
    >
      <svg
        viewBox={`0 0 ${encoded.totalModules} 48`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Barcode ${value}`}
        className={`w-full min-w-[110px] ${HEIGHT_CLASS[size]}`}
      >
        <rect width={encoded.totalModules} height={48} fill="#FFFFFF" />
        {rects.map((bar) => (
          <rect
            key={`${bar.x}-${bar.width}`}
            x={bar.x}
            y={0}
            width={bar.width}
            height={48}
            fill="#000000"
          />
        ))}
      </svg>
      {showNumber ? (
        <span className={`tabular-nums mt-0.5 font-mono font-bold text-[#000000] ${TEXT_CLASS[size]}`}>
          {value}
        </span>
      ) : null}
    </div>
  );
}
