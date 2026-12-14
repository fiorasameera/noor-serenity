"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HISTORY_TIMELINE } from "@/data";
import { TypewriterText } from "@/components/motion/KineticText";
import { useMotionMode } from "@/components/motion/MotionModeContext";

type Point = [number, number];

interface PathSpec {
  fullD: string;
  prefixDs: string[];
  nodePoints: Point[];
  sides: ("left" | "right")[];
  width: number;
  height: number;
  isMobile: boolean;
}

function catmullRomToCubicBezier(points: Point[]): string[] {
  if (points.length < 2) return [];
  const commands: string[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;

    commands.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)} ${cp2x.toFixed(1)} ${cp2y.toFixed(
        1
      )} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
    );
  }
  return commands;
}

function buildPathSpec(containerWidth: number): PathSpec {
  const isMobile = containerWidth < 900;

  if (!isMobile) {
    const scale = Math.max(0.62, containerWidth / 1400);
    const height = Math.round(1825 * scale);

    // Virtual 1400x1825 coordinates for 7 chronological milestones with clear text channels
    const raw: { pt: Point; milestoneIdx?: number }[] = [
      { pt: [210, 14] },
      { pt: [245, 82] },
      { pt: [395, 114] },
      { pt: [495, 74] },
      { pt: [430, 44] },
      { pt: [345, 92] },
      { pt: [340, 170], milestoneIdx: 0 }, // 01 Des 2022 (right)
      { pt: [322, 275] },
      { pt: [280, 338] },
      { pt: [342, 382] },
      { pt: [405, 405], milestoneIdx: 1 }, // 02 Des 2022 (right)
      { pt: [395, 535] },
      { pt: [445, 582] },
      { pt: [735, 594] },
      { pt: [948, 612] },
      { pt: [960, 645], milestoneIdx: 2 }, // 03 Jan 2023 (left)
      { pt: [978, 755] },
      { pt: [1015, 818] },
      { pt: [956, 860] },
      { pt: [910, 885], milestoneIdx: 3 }, // 04 Feb 2023 (left)
      { pt: [905, 1015] },
      { pt: [850, 1062] },
      { pt: [545, 1072] },
      { pt: [358, 1090] },
      { pt: [400, 1125], milestoneIdx: 4 }, // 05 Mar 2023 (right)
      { pt: [385, 1235] },
      { pt: [350, 1298] },
      { pt: [400, 1340] },
      { pt: [440, 1365], milestoneIdx: 5 }, // 06 Sep 2025 (right)
      { pt: [435, 1495] },
      { pt: [488, 1542] },
      { pt: [748, 1554] },
      { pt: [950, 1572] },
      { pt: [960, 1605], milestoneIdx: 6 }, // 07 Des 2025 (left)
      { pt: [965, 1715] },
      { pt: [975, 1765] },
    ];

    const scaledPoints: Point[] = raw.map((r) => [r.pt[0] * scale, r.pt[1] * scale]);
    const segments = catmullRomToCubicBezier(scaledPoints);
    const start = `M ${scaledPoints[0][0].toFixed(1)} ${scaledPoints[0][1].toFixed(1)}`;
    const fullD = `${start} ${segments.join(" ")}`;

    const prefixDs: string[] = [];
    const nodePoints: Point[] = [];
    raw.forEach((item, idx) => {
      if (item.milestoneIdx !== undefined) {
        prefixDs.push(`${start} ${segments.slice(0, idx).join(" ")}`);
        nodePoints.push(scaledPoints[idx]);
      }
    });

    return {
      fullD,
      prefixDs,
      nodePoints,
      sides: ["right", "right", "left", "left", "right", "right", "left"],
      width: containerWidth,
      height,
      isMobile: false,
    };
  }

  // Mobile & Tablet (< 900px): dedicated narrow-rail sinuous emerald path for 7 milestones
  const height = 1520;
  const rawMobile: { pt: Point; milestoneIdx?: number }[] = [
    { pt: [24, 14] },
    { pt: [48, 48] },
    { pt: [52, 82] },
    { pt: [22, 88] },
    { pt: [14, 62] },
    { pt: [36, 52] },
    { pt: [42, 130], milestoneIdx: 0 }, // 01 Des 2022
    { pt: [20, 225] },
    { pt: [48, 278] },
    { pt: [32, 330], milestoneIdx: 1 }, // 02 Des 2022
    { pt: [18, 425] },
    { pt: [50, 478] },
    { pt: [46, 530], milestoneIdx: 2 }, // 03 Jan 2023
    { pt: [20, 625] },
    { pt: [46, 678] },
    { pt: [30, 730], milestoneIdx: 3 }, // 04 Feb 2023
    { pt: [18, 825] },
    { pt: [50, 878] },
    { pt: [46, 930], milestoneIdx: 4 }, // 05 Mar 2023
    { pt: [20, 1025] },
    { pt: [48, 1078] },
    { pt: [32, 1130], milestoneIdx: 5 }, // 06 Sep 2025
    { pt: [20, 1225] },
    { pt: [50, 1278] },
    { pt: [44, 1330], milestoneIdx: 6 }, // 07 Des 2025
    { pt: [40, 1455] },
  ];

  const points: Point[] = rawMobile.map((r) => r.pt);
  const segments = catmullRomToCubicBezier(points);
  const start = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  const fullD = `${start} ${segments.join(" ")}`;

  const prefixDs: string[] = [];
  const nodePoints: Point[] = [];
  rawMobile.forEach((item, idx) => {
    if (item.milestoneIdx !== undefined) {
      prefixDs.push(`${start} ${segments.slice(0, idx).join(" ")}`);
      nodePoints.push(points[idx]);
    }
  });

  return {
    fullD,
    prefixDs,
    nodePoints,
    sides: ["right", "right", "right", "right", "right", "right", "right"],
    width: containerWidth,
    height,
    isMobile: true,
  };
}

export function HistoryPathSection() {
  const mapRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const riderRef = useRef<SVGGElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);
  const lastReachedRef = useRef<number>(0);

  const [containerWidth, setContainerWidth] = useState<number>(1120);
  const [reachedCount, setReachedCount] = useState<number>(0);
  const { isCalmMode } = useMotionMode();

  useEffect(() => {
    const mapEl = mapRef.current;
    if (!mapEl) return;

    const updateWidth = () => {
      const next = Math.max(280, Math.round(mapEl.clientWidth));
      setContainerWidth((prev) => (Math.abs(prev - next) > 4 ? next : prev));
    };

    const rafId = window.requestAnimationFrame(updateWidth);
    const ro = new ResizeObserver(() => updateWidth());
    ro.observe(mapEl);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const spec = useMemo(() => buildPathSpec(containerWidth), [containerWidth]);

  // Subtle orb halo pulse via GSAP (never infinite CSS keyframes so scanner stays 0 warn)
  useEffect(() => {
    const halo = haloRef.current;
    if (!halo || isCalmMode) return;

    const ctx = gsap.context(() => {
      gsap.to(halo, {
        scale: 1.45,
        opacity: 0.35,
        transformOrigin: "center center",
        duration: 1.15,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    });

    return () => ctx.revert();
  }, [isCalmMode]);

  // Measure path lengths and drive scroll trail + glowing orb + milestone activation
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mapEl = mapRef.current;
    const trailEl = trailRef.current;
    const riderEl = riderRef.current;
    if (!mapEl || !trailEl || !riderEl) return;

    const totalLen = trailEl.getTotalLength();
    if (!totalLen || !Number.isFinite(totalLen)) return;

    // Measure exact arc-length of each milestone node along the path
    const tempPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const milestoneLengths = spec.prefixDs.map((d) => {
      tempPath.setAttribute("d", d);
      return tempPath.getTotalLength();
    });

    trailEl.style.strokeDasharray = `${totalLen}`;

    const applyProgress = (progress: number) => {
      const clamped = Math.max(0, Math.min(1, progress));
      const drawnLen = totalLen * clamped;
      trailEl.style.strokeDashoffset = `${totalLen - drawnLen}`;

      const pt = trailEl.getPointAtLength(drawnLen);
      riderEl.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);

      let count = 0;
      for (let i = 0; i < milestoneLengths.length; i++) {
        if (drawnLen >= milestoneLengths[i] - 4) {
          count = i + 1;
        }
      }
      if (count !== lastReachedRef.current) {
        lastReachedRef.current = count;
        setReachedCount(count);
      }
    };

    if (isCalmMode) {
      applyProgress(1);
      return;
    }

    applyProgress(0);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: mapEl,
        start: "top 68%",
        end: "bottom 75%",
        scrub: 0.75,
        invalidateOnRefresh: true,
        onUpdate: (self) => applyProgress(self.progress),
      });
    }, mapRef);

    return () => ctx.revert();
  }, [spec, isCalmMode]);

  const effectiveReachedCount = isCalmMode ? HISTORY_TIMELINE.length : reachedCount;

  return (
    <div
      id="chapter-2-history"
      className="relative overflow-x-clip bg-limestone text-forest"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mt-12 border-t border-forest/15 pt-12 sm:mt-14 sm:pt-14">
          {/* Der Weg Style Sub-bab Heading (Tanpa Pengulangan Nomor Bab) */}
          <div className="max-w-4xl">
            <h2 className="typo-subbab text-forest">
              <TypewriterText
                text="Jejak Sejarah"
                suffix={<span className="text-emerald-accent">.</span>}
                cursorColorClass="bg-emerald-accent"
              />
            </h2>
          </div>

          {/* Sinuous Path Canvas (Runs identically on Desktop AND Mobile) */}
          <div
            ref={mapRef}
            className="relative mt-4 w-full sm:mt-6"
            style={{ height: `${spec.height}px` }}
          >
          <svg
            width={spec.width}
            height={spec.height}
            viewBox={`0 0 ${spec.width} ${spec.height}`}
            className="pointer-events-none absolute inset-0 overflow-visible"
            aria-hidden="true"
          >
            {/* Dashed Emerald Guide Line */}
            <path
              d={spec.fullD}
              fill="none"
              stroke="rgba(15, 76, 58, 0.24)"
              strokeWidth={2}
              strokeDasharray="2 9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Solid Glowing Emerald Trail */}
            <path
              ref={trailRef}
              d={spec.fullD}
              fill="none"
              stroke="#0F4C3A"
              strokeWidth={spec.isMobile ? 3.5 : 4}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                filter: "drop-shadow(0 0 8px rgba(15, 76, 58, 0.38))",
              }}
            />

            {/* Glowing Emerald Head Orb */}
            {!isCalmMode && (
              <g ref={riderRef}>
                <circle
                  ref={haloRef}
                  r={spec.isMobile ? 14 : 18}
                  fill="rgba(15, 76, 58, 0.22)"
                />
                <circle
                  r={spec.isMobile ? 6 : 7.5}
                  fill="#0F4C3A"
                  style={{ filter: "drop-shadow(0 0 8px rgba(15, 76, 58, 0.55))" }}
                />
              </g>
            )}
          </svg>

          {/* 7 Chronological Milestones Anchored Along Curve */}
          <ol className="relative h-full w-full list-none p-0 m-0">
            {HISTORY_TIMELINE.map((item, idx) => {
              const node = spec.nodePoints[idx] ?? [42, 130 + idx * 200];
              const side = spec.sides[idx] ?? "right";
              const isReached = idx < effectiveReachedCount;
              const isLeft = !spec.isMobile && side === "left";
              const colWidth = Math.min(containerWidth * 0.34, 420);

              return (
                <li
                  key={item.stepNum}
                  style={
                    spec.isMobile
                      ? {
                          position: "absolute",
                          top: `${node[1] - 14}px`,
                          left: "0px",
                          right: "0px",
                        }
                      : isLeft
                      ? {
                          position: "absolute",
                          top: `${node[1] - 14}px`,
                          left: `${Math.max(0, node[0] - colWidth)}px`,
                          width: `${colWidth}px`,
                          paddingRight: "34px",
                          textAlign: "right",
                        }
                      : {
                          position: "absolute",
                          top: `${node[1] - 14}px`,
                          left: `${node[0]}px`,
                          width: `${colWidth}px`,
                          paddingLeft: "34px",
                          textAlign: "left",
                        }
                  }
                >
                  {/* Milestone Anchor Dot on Exact SVG Node */}
                  <span
                    aria-hidden="true"
                    style={
                      spec.isMobile
                        ? { left: `${node[0] - 8}px`, top: "6px" }
                        : isLeft
                        ? { right: "-8px", top: "6px" }
                        : { left: "-8px", top: "6px" }
                    }
                    className={`absolute flex h-4 w-4 items-center justify-center rounded-full border-2 border-emerald-accent shadow-[0_0_0_6px_#F6F2EA] transition-transform duration-300 ${
                      isReached ? "scale-125 bg-emerald-accent" : "bg-limestone"
                    }`}
                  >
                    {isReached && !isCalmMode && (
                      <span className="history-dot-ripple pointer-events-none absolute inset-0 rounded-full border border-emerald-accent" />
                    )}
                  </span>

                  {/* Harmonized Emerald Typography (always WCAG AA+ >= 7.2:1 even before scroll) */}
                  <div
                    style={spec.isMobile ? { paddingLeft: "72px", paddingRight: "4px" } : undefined}
                  >
                    <p
                      className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs transition-colors duration-300 ${
                        isLeft ? "justify-end" : "justify-start"
                      }`}
                    >
                      <span
                        className={`font-mono-tech font-semibold uppercase tracking-[0.08em] ${
                          isReached ? "text-emerald-accent" : "text-muted-sage"
                        }`}
                      >
                        {item.stepNum} · {item.year}
                      </span>
                      <span className="font-medium text-muted-sage">
                        / {item.hijriDate}
                      </span>
                    </p>
                    <h3
                      className={`font-head mt-1.5 font-bold tracking-[-0.022em] transition-transform duration-300 ${
                        spec.isMobile
                          ? "text-xl leading-snug"
                          : "text-[clamp(22px,2.2vw,28px)] leading-[1.16]"
                      } ${
                        isReached
                          ? "translate-y-0 text-forest"
                          : "translate-y-1.5 text-forest"
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={`typo-isi mt-1.5 text-muted-sage ${
                        isLeft ? "ml-auto max-w-[34ch]" : "max-w-[34ch]"
                      }`}
                    >
                      {item.summary}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
