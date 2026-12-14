interface SimansetLogoProps {
  variant?: "auto" | "light" | "on-dark";
  compact?: boolean;
  className?: string;
}

/**
 * Logo vektor bersih SIMANSET+ (Sistem Manajemen Aset Masjid).
 * Mengadaptasi siluet kubah masjid, bulan sabit & bintang emas, pintu pada huruf A, dan aksen plus emas.
 */
export function SimansetLogo({
  variant = "auto",
  compact = false,
  className = "",
}: SimansetLogoProps) {
  const mainTextColor =
    variant === "on-dark"
      ? "#FAF6EE"
      : variant === "light"
        ? "#0B3B2B"
        : "var(--color-primary)";
  const domeStrokeColor =
    variant === "on-dark"
      ? "#FAF6EE"
      : variant === "light"
        ? "#0B3B2B"
        : "var(--color-primary)";
  const subTextColor =
    variant === "on-dark"
      ? "#DCE9E1"
      : variant === "light"
        ? "#145A41"
        : "var(--color-on-surface-variant)";

  return (
    <svg
      viewBox={compact ? "0 0 420 112" : "0 0 420 144"}
      role="img"
      aria-label="SIMANSET+ Sistem Manajemen Aset Masjid"
      className={`select-none ${className}`.trim()}
    >
      {/* Sayap kanan & kiri atap kubah */}
      <path d="M24 58 L142 40 L142 56 L24 58 Z" fill={domeStrokeColor} />
      <path d="M396 58 L278 40 L278 56 L396 58 Z" fill={domeStrokeColor} />

      {/* Lengkungan kubah utama */}
      <path
        d="M142 58 C142 36 172 24 210 8 C248 24 278 36 278 58"
        fill="none"
        stroke={domeStrokeColor}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="210" cy="6" r="3.5" fill="#D9B45B" />

      {/* Bulan sabit & bintang emas */}
      <path
        d="M206 25 A12 12 0 1 0 218 44 A9.5 9.5 0 1 1 206 25 Z"
        fill="#D9B45B"
      />
      <polygon
        points="214,27 215.6,31 219.8,31.2 216.5,33.8 217.6,37.9 214,35.6 210.4,37.9 211.5,33.8 208.2,31.2 212.4,31"
        fill="#D9B45B"
      />

      {/* S - I - M */}
      <text
        x="22"
        y="102"
        fill={mainTextColor}
        fontFamily='"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif'
        fontSize="50"
        fontWeight="900"
        letterSpacing="1.5"
      >
        SIM
      </text>

      {/* Huruf A bergaya kubah & pintu emas di tengah */}
      <g transform="translate(114, 62)">
        <path
          d="M0 40 L0 16 C0 8 11 1 21 0 C31 1 42 8 42 16 L42 40 L31 40 L31 20 C31 16 26 12 21 12 C16 12 11 16 11 20 L11 40 Z"
          fill={mainTextColor}
        />
        <path
          d="M14.5 40 L14.5 22 C14.5 18 17.5 15.5 21 15.5 C24.5 15.5 27.5 18 27.5 22 L27.5 40 Z"
          fill="#D9B45B"
        />
      </g>

      {/* N - S - E - T */}
      <text
        x="162"
        y="102"
        fill={mainTextColor}
        fontFamily='"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif'
        fontSize="50"
        fontWeight="900"
        letterSpacing="1.5"
      >
        NSET
      </text>

      {/* Tanda + Emas */}
      <g transform="translate(344, 63)">
        <rect x="17" y="0" width="12" height="40" rx="2" fill="#D9B45B" />
        <rect x="3" y="14" width="40" height="12" rx="2" fill="#D9B45B" />
      </g>

      {!compact ? (
        <text
          x="210"
          y="132"
          textAnchor="middle"
          fill={subTextColor}
          fontFamily='"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif'
          fontSize="13.5"
          fontWeight="800"
          letterSpacing="3.4"
        >
          SISTEM MANAJEMEN ASET MASJID
        </text>
      ) : null}
    </svg>
  );
}
