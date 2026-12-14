"use client";

import React, { useId, useState } from "react";
import { motion } from "framer-motion";
import { useMotionMode } from "@/components/motion/MotionModeContext";
import { formatCompactIdr, formatIdr } from "@/lib/format";

export interface CashFlowTrendPoint {
  month: number;
  year: number;
  label: string;
  income: number;
  expense: number;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0]?.x} ${points[0]?.y}`;

  const segments: string[] = [`M ${points[0]?.x} ${points[0]?.y}`];
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (!prev || !curr) continue;
    const midX = (prev.x + curr.x) / 2;
    segments.push(
      `C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`
    );
  }
  return segments.join(" ");
}

function buildAreaPath(
  points: Array<{ x: number; y: number }>,
  baselineY: number
): string {
  const line = buildSmoothPath(points);
  if (!line || points.length === 0) return "";
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return "";
  return `${line} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`;
}

/**
 * Grafik arus kas 6 bulan terakhir (kurva halus pemasukan & pengeluaran)
 * yang selaras dengan token Cream/Hijau/Gold dan standar WCAG 2.1.
 */
export function CashFlowChart({
  points,
}: {
  points: readonly CashFlowTrendPoint[];
}) {
  const gradientId = useId();
  const { isCalmMode } = useMotionMode();
  const [activeIndex, setActiveIndex] = useState<number>(
    Math.max(0, points.length - 1)
  );

  const maxVal = Math.max(
    100_000,
    ...points.flatMap((p) => [p.income, p.expense])
  );

  const width = 620;
  const height = 220;
  const padLeft = 80;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  const coords = points.map((p, idx) => {
    const x =
      points.length > 1
        ? padLeft + (idx / (points.length - 1)) * plotW
        : padLeft + plotW / 2;
    const yIncome = padTop + plotH - (p.income / maxVal) * plotH;
    const yExpense = padTop + plotH - (p.expense / maxVal) * plotH;
    return { x, yIncome, yExpense, point: p };
  });

  const incomePoints = coords.map((c) => ({ x: c.x, y: c.yIncome }));
  const incomePath = buildSmoothPath(incomePoints);
  const incomeAreaPath = buildAreaPath(incomePoints, baselineY);
  const expensePath = buildSmoothPath(
    coords.map((c) => ({ x: c.x, y: c.yExpense }))
  );

  const active = coords[activeIndex] ?? coords[coords.length - 1];

  return (
    <div className="min-w-0">
      {/* Header Info */}
      <div className="border-b border-forest/15 pb-4">
        <h4 className="font-head text-lg font-semibold text-forest sm:text-xl">
          Arus Kas 6 Bulan Terakhir
        </h4>
        <p className="mt-1 text-xs text-muted-sage">
          Pilih bulan di bawah untuk memeriksa nominal pemasukan dan pengeluaran.
        </p>
      </div>

      <div className="space-y-4 pt-4">
        {/* Banner Detail Bulan Aktif */}
        {active ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-limestone/85 px-4 py-3 text-xs">
            <span className="font-semibold text-forest">
              {active.point.label}
            </span>
            <div className="font-mono-tech tabular-nums-strict flex flex-wrap items-center gap-4">
              <span className="font-semibold text-emerald-accent">
                Masuk: {formatIdr(active.point.income)}
              </span>
              <span className="font-semibold text-gold-ink">
                Keluar: {formatIdr(active.point.expense)}
              </span>
            </div>
          </div>
        ) : null}

        {/* Visualisasi SVG */}
        <div className="overflow-x-auto pb-1">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full min-w-[400px] sm:min-w-0"
            role="img"
            aria-label="Grafik garis pemasukan dan pengeluaran"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F4C3A" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#0F4C3A" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Garis Horizontal & Label Y */}
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + plotH - ratio * plotH;
              const tickVal = Math.round(maxVal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#14231D"
                    strokeOpacity={0.12}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-muted-sage font-mono-tech tabular-nums-strict text-xs"
                  >
                    {formatCompactIdr(tickVal)}
                  </text>
                </g>
              );
            })}

            {/* Area Hijau Zamrud (Pemasukan) */}
            {incomeAreaPath ? (
              <path d={incomeAreaPath} fill={`url(#${gradientId})`} />
            ) : null}

            {/* Garis Emas (Pengeluaran) */}
            {expensePath ? (
              <motion.path
                d={expensePath}
                fill="none"
                stroke="#C8A253"
                strokeWidth={2.5}
                strokeLinecap="round"
                initial={
                  isCalmMode ? false : { pathLength: 0, opacity: 0.4 }
                }
                animate={{ pathLength: 1, opacity: 1 }}
                transition={
                  isCalmMode
                    ? { duration: 0 }
                    : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }
                }
              />
            ) : null}

            {/* Garis Hijau Zamrud (Pemasukan) */}
            {incomePath ? (
              <motion.path
                d={incomePath}
                fill="none"
                stroke="#0F4C3A"
                strokeWidth={3}
                strokeLinecap="round"
                initial={
                  isCalmMode ? false : { pathLength: 0, opacity: 0.4 }
                }
                animate={{ pathLength: 1, opacity: 1 }}
                transition={
                  isCalmMode
                    ? { duration: 0 }
                    : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }
                }
              />
            ) : null}

            {/* Garis Vertikal Penunjuk Bulan Aktif */}
            {active ? (
              <motion.line
                y1={padTop}
                y2={baselineY}
                initial={false}
                animate={{ x1: active.x, x2: active.x }}
                transition={
                  isCalmMode
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 32 }
                }
                stroke="#0F4C3A"
                strokeOpacity={0.35}
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
            ) : null}

            {/* Titik & Interaksi Hover/Klik */}
            {coords.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <g key={item.point.label}>
                  <circle
                    cx={item.x}
                    cy={item.yExpense}
                    r={isSelected ? 5 : 3.5}
                    fill="#C8A253"
                    stroke="#FAF8F4"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={item.x}
                    cy={item.yIncome}
                    r={isSelected ? 5.5 : 4}
                    fill="#0F4C3A"
                    stroke="#FAF8F4"
                    strokeWidth={1.5}
                  />

                  {/* Label Bulan pada Sumbu X */}
                  <text
                    x={item.x}
                    y={height - 10}
                    textAnchor="middle"
                    className={`text-xs ${
                      isSelected
                        ? "fill-emerald-accent font-bold"
                        : "fill-muted-sage font-medium"
                    }`}
                  >
                    {item.point.label.split(" ")[0]}
                  </text>

                  {/* Hitbox Transparan untuk interaksi */}
                  <rect
                    x={item.x - 30}
                    y={padTop}
                    width={60}
                    height={plotH + 24}
                    rx={6}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${item.point.label}: Pemasukan ${formatIdr(
                      item.point.income
                    )}, Pengeluaran ${formatIdr(item.point.expense)}`}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    onClick={() => setActiveIndex(idx)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveIndex(idx);
                      }
                    }}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend & Filter Tombol Bulan */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-4 text-xs text-muted-sage">
            <span className="inline-flex items-center gap-1.5 font-medium text-forest">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-accent" />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-forest">
              <span className="h-2.5 w-2.5 rounded-full bg-gold" />
              Pengeluaran
            </span>
          </div>

          <div
            role="group"
            aria-label="Pilih bulan laporan arus kas"
            className="flex flex-wrap items-center gap-1.5"
          >
            {points.map((pt, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={pt.label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveIndex(idx)}
                  className={`min-h-11 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink ${
                    selected
                      ? "bg-emerald-deep text-limestone"
                      : "bg-limestone text-forest hover:bg-sand"
                  }`}
                >
                  {pt.label.split(" ")[0]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
