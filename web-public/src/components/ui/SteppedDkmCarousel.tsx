"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMotionMode } from "@/components/motion/MotionModeContext";

export interface SteppedCarouselPerson {
  id: string;
  name: string;
  role: string;
  initials: string;
  image?: string;
}

interface SlotDimensions {
  w: number;
  h: number;
  p: number;
  r: number;
}

interface LayoutMetrics {
  full: SlotDimensions;
  half: SlotDimensions;
  quarter: SlotDimensions;
  gap: number;
  stageHeight: number;
}

function getLayoutMetrics(stageWidth: number): LayoutMetrics {
  if (stageWidth < 350) {
    return {
      full: { w: 152, h: 224, p: 5, r: 20 },
      half: { w: 36, h: 148, p: 4, r: 14 },
      quarter: { w: 18, h: 92, p: 3, r: 10 },
      gap: 5,
      stageHeight: 248,
    };
  }
  if (stageWidth < 480) {
    return {
      full: { w: 188, h: 264, p: 6, r: 22 },
      half: { w: 44, h: 174, p: 4, r: 16 },
      quarter: { w: 22, h: 108, p: 3, r: 12 },
      gap: 6,
      stageHeight: 288,
    };
  }
  if (stageWidth < 620) {
    return {
      full: { w: 224, h: 304, p: 7, r: 24 },
      half: { w: 72, h: 204, p: 5, r: 18 },
      quarter: { w: 36, h: 126, p: 4, r: 14 },
      gap: 8,
      stageHeight: 332,
    };
  }
  if (stageWidth < 820) {
    return {
      full: { w: 268, h: 350, p: 8, r: 26 },
      half: { w: 100, h: 236, p: 6, r: 20 },
      quarter: { w: 50, h: 144, p: 5, r: 16 },
      gap: 11,
      stageHeight: 382,
    };
  }
  return {
    full: { w: 332, h: 420, p: 9, r: 30 },
    half: { w: 140, h: 286, p: 7, r: 24 },
    quarter: { w: 74, h: 174, p: 6, r: 18 },
    gap: 14,
    stageHeight: 454,
  };
}

interface VirtualItem {
  virtualKey: string;
  originalIndex: number;
  person: SteppedCarouselPerson;
}

interface SteppedDkmCarouselProps {
  items: SteppedCarouselPerson[];
  ariaLabel: string;
  autoPlayInterval?: number;
}

/**
 * Stepped 5-slot portrait carousel (`1/4 - 1/2 - Full - 1/2 - 1/4`).
 * Displays only Nama and Jabatan directly over the active card without extra descriptions.
 */
export function SteppedDkmCarousel({
  items,
  ariaLabel,
  autoPlayInterval = 4800,
}: SteppedDkmCarouselProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState<number>(860);
  const [activeVirtualIndex, setActiveVirtualIndex] = useState<number>(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const { isCalmMode } = useMotionMode();

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setStageWidth(el.clientWidth);
      }
    };

    updateWidth();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateWidth);
      return () => window.removeEventListener("resize", updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const virtualItems = useMemo<VirtualItem[]>(() => {
    if (items.length === 0) return [];
    const copiesNeeded = items.length >= 5 ? 1 : Math.ceil(6 / items.length);
    const ring: VirtualItem[] = [];
    for (let copy = 0; copy < copiesNeeded; copy += 1) {
      items.forEach((person, originalIndex) => {
        ring.push({
          virtualKey: `${person.id}-v${copy}`,
          originalIndex,
          person,
        });
      });
    }
    return ring;
  }, [items]);

  const totalVirtual = virtualItems.length;
  const totalOriginal = items.length;
  const safeVirtualIndex =
    totalVirtual > 0
      ? ((activeVirtualIndex % totalVirtual) + totalVirtual) % totalVirtual
      : 0;
  const activeOriginalIndex =
    totalVirtual > 0 ? virtualItems[safeVirtualIndex].originalIndex : 0;

  const handleNext = useCallback(() => {
    if (totalVirtual <= 1) return;
    setDirection(1);
    setActiveVirtualIndex((prev) => (prev + 1) % totalVirtual);
  }, [totalVirtual]);

  const handlePrev = useCallback(() => {
    if (totalVirtual <= 1) return;
    setDirection(-1);
    setActiveVirtualIndex((prev) => (prev - 1 + totalVirtual) % totalVirtual);
  }, [totalVirtual]);

  const goToVirtualIndex = useCallback(
    (targetVirtualIndex: number) => {
      if (totalVirtual <= 1 || targetVirtualIndex === safeVirtualIndex) return;
      const forwardDist =
        (targetVirtualIndex - safeVirtualIndex + totalVirtual) % totalVirtual;
      const backwardDist =
        (safeVirtualIndex - targetVirtualIndex + totalVirtual) % totalVirtual;
      setDirection(forwardDist <= backwardDist ? 1 : -1);
      setActiveVirtualIndex(targetVirtualIndex);
    },
    [safeVirtualIndex, totalVirtual]
  );

  const goToOriginalIndex = useCallback(
    (targetOriginalIndex: number) => {
      if (totalVirtual <= 1 || targetOriginalIndex === activeOriginalIndex) {
        return;
      }

      let bestTarget = targetOriginalIndex;
      let bestDist = Infinity;
      let bestDir: 1 | -1 = 1;

      virtualItems.forEach((vItem, idx) => {
        if (vItem.originalIndex !== targetOriginalIndex) return;
        const forwardDist =
          (idx - safeVirtualIndex + totalVirtual) % totalVirtual;
        const backwardDist =
          (safeVirtualIndex - idx + totalVirtual) % totalVirtual;
        const minDist = Math.min(forwardDist, backwardDist);
        if (minDist < bestDist) {
          bestDist = minDist;
          bestTarget = idx;
          bestDir = forwardDist <= backwardDist ? 1 : -1;
        }
      });

      setDirection(bestDir);
      setActiveVirtualIndex(bestTarget);
    },
    [activeOriginalIndex, safeVirtualIndex, totalVirtual, virtualItems]
  );

  useEffect(() => {
    if (isCalmMode || isPaused || totalVirtual <= 1) return;
    const timer = window.setInterval(handleNext, autoPlayInterval);
    return () => window.clearInterval(timer);
  }, [autoPlayInterval, handleNext, isCalmMode, isPaused, totalVirtual]);

  if (totalOriginal === 0) {
    return null;
  }

  const metrics = getLayoutMetrics(stageWidth);
  const { full, half, quarter, gap, stageHeight } = metrics;
  const x1 = full.w / 2 + gap + half.w / 2;
  const x2 = x1 + half.w / 2 + gap + quarter.w / 2;
  const xExit = x2 + quarter.w / 2 + gap + 24;

  const bridgePositions = [
    -(full.w / 2 + gap / 2),
    full.w / 2 + gap / 2,
    -(x1 + half.w / 2 + gap / 2),
    x1 + half.w / 2 + gap / 2,
  ];

  const getSlotStyle = (offset: number) => {
    if (offset === 0) {
      return {
        x: 0,
        width: full.w,
        height: full.h,
        padding: full.p,
        borderRadius: full.r,
        opacity: 1,
        zIndex: 30,
      };
    }
    if (Math.abs(offset) === 1) {
      return {
        x: offset * x1,
        width: half.w,
        height: half.h,
        padding: half.p,
        borderRadius: half.r,
        opacity: 0.96,
        zIndex: 20,
      };
    }
    return {
      x: Math.sign(offset) * x2,
      width: quarter.w,
      height: quarter.h,
      padding: quarter.p,
      borderRadius: quarter.r,
      opacity: 0.88,
      zIndex: 10,
    };
  };

  const visibleSlots = [-2, -1, 0, 1, 2].map((offset) => {
    const virtualIndex = (safeVirtualIndex + offset + totalVirtual) % totalVirtual;
    return {
      offset,
      virtualIndex,
      vItem: virtualItems[virtualIndex],
    };
  });

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -45) {
      handleNext();
    } else if (info.offset.x > 45) {
      handlePrev();
    }
  };

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrev();
    }
  };

  const springTransition = isCalmMode
    ? { duration: 0 }
    : {
        type: "spring" as const,
        stiffness: 260,
        damping: 28,
        mass: 0.9,
      };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
      className="flex w-full flex-col items-center justify-center rounded-3xl select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink"
    >
      {/* 5-Slot Symmetric Stage: 1/4 - 1/2 - Full - 1/2 - 1/4 */}
      <div
        ref={stageRef}
        className="relative flex w-full items-center justify-center overflow-hidden"
        style={{ height: stageHeight }}
      >
        {/* Warm limestone bridges connecting stepped slots */}
        {bridgePositions.map((bx, idx) => (
          <div
            key={idx}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 z-0 rounded-full bg-paper shadow-[0_2px_10px_rgba(20,35,29,0.06)]"
            style={{
              left: `calc(50% + ${bx}px)`,
              width: gap + 12,
              height: stageWidth < 620 ? 12 : 18,
              transform: "translate(-50%, -50%)",
            }}
          />
        ))}

        <AnimatePresence initial={false} custom={direction}>
          {visibleSlots.map(({ offset, virtualIndex, vItem }) => {
            const { person, virtualKey } = vItem;
            const slot = getSlotStyle(offset);
            const isCenter = offset === 0;
            const innerRadius = Math.max(slot.borderRadius - slot.padding, 10);
            const hasPhoto = Boolean(person.image) && !failedIds[person.id];

            return (
              <motion.div
                key={virtualKey}
                custom={direction}
                role="button"
                tabIndex={0}
                aria-label={`${person.name} — ${person.role}`}
                aria-pressed={isCenter}
                drag={isCenter && !isCalmMode ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={isCenter ? handleDragEnd : undefined}
                onClick={() => goToVirtualIndex(virtualIndex)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    goToVirtualIndex(virtualIndex);
                  }
                }}
                initial={{
                  x: direction >= 0 ? xExit : -xExit,
                  width: quarter.w,
                  height: quarter.h,
                  padding: quarter.p,
                  borderRadius: quarter.r,
                  opacity: 0,
                  scale: 0.85,
                }}
                animate={{
                  x: slot.x,
                  width: slot.width,
                  height: slot.height,
                  padding: slot.padding,
                  borderRadius: slot.borderRadius,
                  opacity: slot.opacity,
                  scale: 1,
                }}
                exit={{
                  x: direction >= 0 ? -xExit : xExit,
                  width: quarter.w,
                  height: quarter.h,
                  padding: quarter.p,
                  borderRadius: quarter.r,
                  opacity: 0,
                  scale: 0.85,
                }}
                whileHover={
                  !isCenter && !isCalmMode
                    ? {
                        scale: 1.04,
                        transition: { duration: 0.2 },
                      }
                    : undefined
                }
                transition={springTransition}
                style={{ zIndex: slot.zIndex }}
                className="absolute cursor-pointer bg-paper shadow-[0_14px_38px_-12px_rgba(20,35,29,0.14),0_2px_10px_rgba(20,35,29,0.05)] ring-1 ring-forest/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink"
              >
                <div
                  className="relative h-full w-full overflow-hidden bg-obsidian"
                  style={{ borderRadius: innerRadius }}
                >
                  {hasPhoto && person.image ? (
                    <Image
                      src={person.image}
                      alt={`${person.name} — ${person.role}`}
                      fill
                      sizes="(max-width: 640px) 220px, 400px"
                      draggable={false}
                      onError={() =>
                        setFailedIds((prev) => ({
                          ...prev,
                          [person.id]: true,
                        }))
                      }
                      className={`object-cover object-top transition-transform duration-500 ease-out ${
                        isCenter ? "scale-100" : "scale-[1.06]"
                      }`}
                    />
                  ) : (
                    <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-b from-obsidian via-emerald-deep to-emerald-nocturnal">
                      <svg
                        viewBox="0 0 240 300"
                        fill="none"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-3 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] text-gold/25"
                      >
                        <path
                          d="M28 288V120C28 64 76 24 120 14C164 24 212 64 212 120V288"
                          stroke="currentColor"
                          strokeWidth="1"
                        />
                        <path
                          d="M44 288V126C44 78 82 44 120 34C158 44 196 78 196 126V288"
                          stroke="currentColor"
                          strokeWidth="0.75"
                          strokeDasharray="4 4"
                        />
                      </svg>

                      <div
                        className={`relative flex items-center justify-center rounded-full border border-gold/40 bg-emerald-deep/75 shadow-inner transition-transform duration-300 ${
                          isCenter
                            ? "h-20 w-20 -translate-y-10 sm:h-24 sm:w-24 sm:-translate-y-12"
                            : Math.abs(offset) === 1
                              ? "h-12 w-12 sm:h-16 sm:w-16"
                              : "h-7 w-7 sm:h-10 sm:w-10"
                        }`}
                      >
                        <span
                          className={`font-head font-semibold tracking-wider text-gold-light ${
                            isCenter
                              ? "text-3xl sm:text-4xl"
                              : Math.abs(offset) === 1
                                ? "text-base sm:text-xl"
                                : "text-xs"
                          }`}
                        >
                          {person.initials}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Active Card Overlay: Role + Name directly on card image */}
                  <AnimatePresence>
                    {isCenter && (
                      <motion.div
                        initial={isCalmMode ? { opacity: 1 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={isCalmMode ? { opacity: 0 } : { opacity: 0, transition: { duration: 0.1 } }}
                        transition={
                          isCalmMode
                            ? { duration: 0 }
                            : { duration: 0.24, delay: 0.15, ease: "easeOut" }
                        }
                        className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-emerald-nocturnal/95 via-emerald-deep/80 to-transparent px-3.5 pt-14 pb-3.5 text-left sm:px-5 sm:pt-16 sm:pb-5"
                      >
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-light">
                          {person.role}
                        </p>
                        <h4 className="font-head mt-1 text-base font-semibold leading-snug text-limestone sm:text-xl">
                          {person.name}
                        </h4>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Bottom Controls: Prev + Pagination Dots/Pill + Next */}
      <div className="mt-4 flex items-center justify-center gap-3 sm:mt-5 sm:gap-4">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Pengurus sebelumnya"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-forest/15 bg-paper text-forest transition-colors duration-200 hover:border-gold-ink hover:bg-sand active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-1">
          {items.map((person, idx) => {
            const isActive = idx === activeOriginalIndex;
            return (
              <button
                key={person.id}
                type="button"
                onClick={() => goToOriginalIndex(idx)}
                aria-label={`Pilih ${person.name} (${idx + 1} dari ${totalOriginal})`}
                aria-current={isActive ? "true" : undefined}
                className="flex min-h-11 items-center justify-center px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink"
              >
                <motion.span
                  animate={{
                    width: isActive ? 36 : 8,
                  }}
                  transition={
                    isCalmMode
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 350, damping: 30 }
                  }
                  className={`block h-2 rounded-full transition-colors duration-300 ${
                    isActive
                      ? "bg-emerald-deep"
                      : "bg-forest/25 hover:bg-forest/45"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Pengurus berikutnya"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-forest/15 bg-paper text-forest transition-colors duration-200 hover:border-gold-ink hover:bg-sand active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-ink"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
