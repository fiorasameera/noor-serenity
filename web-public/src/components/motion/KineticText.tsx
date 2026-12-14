"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "framer-motion";
import { useMotionMode } from "./MotionModeContext";
import { formatIdr, formatInteger } from "@/lib/format";

interface MaskedLineRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  yPercent?: number;
}

export function MaskedLineReveal({
  children,
  className = "",
  delay = 0,
  duration = 0.85,
  yPercent = 105,
}: MaskedLineRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const { isCalmMode } = useMotionMode();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const el = innerRef.current;
    const trigger = containerRef.current;
    if (!el || !trigger) return;

    if (isCalmMode) {
      gsap.set(el, { yPercent: 0, opacity: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { yPercent, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration,
          delay,
          ease: "power3.out",
          scrollTrigger: {
            trigger,
            start: "top 88%",
            once: true,
          },
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [isCalmMode, delay, duration, yPercent]);

  return (
    <div ref={containerRef} className={`overflow-hidden ${className}`}>
      <div ref={innerRef} className="will-change-transform">
        {children}
      </div>
    </div>
  );
}

interface VelmaxSegment {
  text: string;
  emphasis?: boolean;
}

interface VelmaxManifestoStatementProps {
  segments: VelmaxSegment[];
  className?: string;
}

export function VelmaxManifestoStatement({
  segments,
  className = "",
}: VelmaxManifestoStatementProps) {
  const containerRef = useRef<HTMLParagraphElement>(null);
  const { isCalmMode } = useMotionMode();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const wordEls = Array.from(el.querySelectorAll<HTMLElement>("[data-velmax-word]"));
    if (wordEls.length === 0) return;

    if (isCalmMode) {
      wordEls.forEach((w) => w.style.setProperty("--o", "1"));
      return;
    }

    const clamp = (v: number, min: number, max: number) =>
      Math.min(max, Math.max(min, v));

    let rafId = 0;
    const updateWords = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const p =
        clamp((vh * 0.85 - rect.top) / (rect.height + vh * 0.35), 0, 1) *
        (wordEls.length + 6);

      for (let i = 0; i < wordEls.length; i++) {
        const o = (0.78 + 0.22 * clamp(p - i, 0, 1)).toFixed(3);
        wordEls[i].style.setProperty("--o", o);
      }
    };

    const onScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateWords);
      }
    };

    updateWords();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [isCalmMode, segments]);

  return (
    <p
      ref={containerRef}
      className={`font-head max-w-4xl text-left font-medium text-[clamp(24px,2.8vw,40px)] leading-[1.2] tracking-[-0.028em] text-forest ${className}`}
    >
      {segments.map((seg, sIdx) => {
        const tokens = seg.text.split(/(\s+)/);
        const content = tokens.map((token, tIdx) => {
          if (/^\s+$/.test(token)) {
            return <React.Fragment key={`sp-${sIdx}-${tIdx}`}>{token}</React.Fragment>;
          }
          if (!token) return null;
          return (
            <span
              key={`wd-${sIdx}-${tIdx}`}
              data-velmax-word
              style={{
                opacity: isCalmMode ? 1 : "var(--o, 0.78)",
                transition: isCalmMode ? "none" : "opacity 0.25s linear",
              }}
              className="inline-block"
            >
              {token}
            </span>
          );
        });

        if (seg.emphasis) {
          return (
            <em
              key={`seg-${sIdx}`}
              className="font-editorial italic text-[1.07em] font-normal tracking-[-0.015em] text-gold-ink"
            >
              {content}
            </em>
          );
        }

        return <React.Fragment key={`seg-${sIdx}`}>{content}</React.Fragment>;
      })}
    </p>
  );
}

interface RollingCounterProps {
  value: number;
  prefix?: string;
  suffix?: string;
  format?: "currency-idr" | "integer";
  className?: string;
  duration?: number;
}

export function RollingCounter({
  value,
  prefix = "",
  suffix = "",
  format = "integer",
  className = "",
  duration = 1.2,
}: RollingCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const { isCalmMode } = useMotionMode();
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const el = ref.current;
    if (!el || isCalmMode) return;

    const counter = { val: 0 };
    const ctx = gsap.context(() => {
      gsap.to(counter, {
        val: value,
        duration,
        ease: "power2.out",
        scrollTrigger: {
          trigger: el,
          start: "top 92%",
          once: true,
        },
        onUpdate: () => {
          setDisplayValue(Math.round(counter.val));
        },
      });
    }, ref);

    return () => ctx.revert();
  }, [value, duration, isCalmMode]);

  const shownValue = isCalmMode ? value : displayValue;
  const formatted =
    format === "currency-idr"
      ? `${prefix === "Rp" ? "" : prefix}${formatIdr(shownValue)}`
      : `${prefix}${formatInteger(shownValue)}`;

  return (
    <span ref={ref} className={`tabular-nums-strict ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
}

interface TypewriterTextProps {
  text: string;
  suffix?: React.ReactNode;
  cursorColorClass?: string;
  speedMs?: number;
  className?: string;
}

/**
 * Typewriter effect khusus judul sub-bab: 0-CLS via ghost text,
 * sekali jalan saat masuk viewport, kursor memudar setelah selesai,
 * dan langsung utuh saat prefers-reduced-motion aktif.
 */
export function TypewriterText({
  text,
  suffix,
  cursorColorClass = "bg-gold",
  speedMs = 30,
  className = "",
}: TypewriterTextProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const { isCalmMode } = useMotionMode();
  const [hasStarted, setHasStarted] = useState(false);
  const [charCount, setCharCount] = useState(0);
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || isCalmMode || hasStarted) return;

    if (typeof IntersectionObserver === "undefined") {
      const raf = window.requestAnimationFrame(() => setHasStarted(true));
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasStarted, isCalmMode]);

  useEffect(() => {
    if (isCalmMode || !hasStarted) return;

    if (charCount >= text.length) {
      const fadeTimer = window.setTimeout(() => setShowCursor(false), 450);
      return () => window.clearTimeout(fadeTimer);
    }

    const stepTimer = window.setTimeout(
      () => setCharCount((prev) => Math.min(text.length, prev + 1)),
      speedMs
    );
    return () => window.clearTimeout(stepTimer);
  }, [charCount, hasStarted, isCalmMode, speedMs, text.length]);

  if (isCalmMode) {
    return (
      <span className={className}>
        {text}
        {suffix}
      </span>
    );
  }

  const isFinished = charCount >= text.length;

  return (
    <span
      ref={containerRef}
      style={{ textWrap: "wrap" }}
      className={`relative inline-block ${className}`}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible select-none">
        {text}
        {suffix}
      </span>
      <span aria-hidden="true" className="absolute inset-0">
        {text.slice(0, charCount)}
        {isFinished ? suffix : null}
        {showCursor && (
          <span className="relative inline-block h-[0.82em] w-0 translate-y-[0.06em] align-baseline">
            <span
              className={`absolute left-[2px] top-0 block h-full w-[2px] transition-opacity duration-300 ${cursorColorClass} ${
                isFinished ? "opacity-0" : "opacity-100"
              }`}
            />
          </span>
        )}
      </span>
    </span>
  );
}

interface RtlCalligraphyRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Mengungkap kaligrafi Arab dari kanan ke kiri sesuai arah baca RTL.
 */
export function RtlCalligraphyReveal({
  children,
  className = "",
  delay = 0,
}: RtlCalligraphyRevealProps) {
  const { isCalmMode } = useMotionMode();

  if (isCalmMode) {
    return <span className={className}>{children}</span>;
  }

  return (
    <motion.span
      initial={{ clipPath: "inset(0 0 0 100%)" }}
      whileInView={{ clipPath: "inset(0 0 0 0%)" }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.span>
  );
}
