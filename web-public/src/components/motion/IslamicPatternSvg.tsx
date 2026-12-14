import React from "react";

interface PatternProps {
  className?: string;
  opacity?: number;
}

export function MashrabiyaPattern({
  className = "w-full h-full",
  opacity = 0.08,
}: PatternProps) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="mashrabiya-octagon"
          width="80"
          height="80"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M40 0 L51.7 28.3 L80 40 L51.7 51.7 L40 80 L28.3 51.7 L0 40 L28.3 28.3 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeOpacity={opacity}
          />
          <rect
            x="20"
            y="20"
            width="40"
            height="40"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.6"
            strokeOpacity={opacity * 0.85}
            transform="rotate(45 40 40)"
          />
          <circle
            cx="40"
            cy="40"
            r="6"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.6"
            strokeOpacity={opacity}
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#mashrabiya-octagon)" />
    </svg>
  );
}

export function OctagonCalligraphyFrame({
  className = "w-72 h-72",
  strokeColor = "#C8A253",
}: {
  className?: string;
  strokeColor?: string;
}) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="35"
        y="35"
        width="170"
        height="170"
        stroke={strokeColor}
        strokeWidth="1"
        strokeOpacity="0.45"
      />
      <rect
        x="35"
        y="35"
        width="170"
        height="170"
        stroke={strokeColor}
        strokeWidth="1"
        strokeOpacity="0.75"
        transform="rotate(45 120 120)"
      />
      <circle
        cx="120"
        cy="120"
        r="92"
        stroke={strokeColor}
        strokeWidth="0.75"
        strokeDasharray="4 6"
        strokeOpacity="0.55"
      />
    </svg>
  );
}

export function MasjidEmblem({
  className = "w-9 h-9",
  color = "#C8A253",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="9"
        y="9"
        width="30"
        height="30"
        stroke={color}
        strokeWidth="1.4"
        transform="rotate(45 24 24)"
      />
      <rect
        x="11"
        y="11"
        width="26"
        height="26"
        stroke={color}
        strokeWidth="1"
        strokeOpacity="0.65"
      />
      <path
        d="M24 14C20.5 18 18 21.5 18 25.5V33H30V25.5C30 21.5 27.5 18 24 14Z"
        stroke={color}
        strokeWidth="1.5"
      />
      <path d="M24 10V13" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="24" cy="25" r="2" fill={color} />
    </svg>
  );
}
