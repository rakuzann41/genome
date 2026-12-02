"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function LandingScroll({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current!;
    const hero = element.querySelector<HTMLElement>(".hero")!;
    const sequence = element.querySelector<HTMLElement>(
      ".transition-sequence",
    )!;
    const report = element.querySelector<HTMLElement>(".landing-report")!;
    let frame = 0;
    let previousTime = 0;
    let sequenceProgress: number | null = null;
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    const update = (time: number) => {
      frame = 0;
      const delta = previousTime ? Math.min(time - previousTime, 48) : 16;
      previousTime = time;
      const progress = clamp(
        -element.getBoundingClientRect().top / hero.offsetHeight,
      );
      const targetProgress = clamp(
        (innerHeight * 0.78 - sequence.getBoundingClientRect().top) /
          (innerHeight * 0.75),
      );
      sequenceProgress ??= targetProgress;
      const distance = targetProgress - sequenceProgress;
      // Wheel events can move hundreds of pixels at once. Limit the visual
      // travel speed and ease into the target, without changing page scrolling.
      const step = Math.min(
        Math.abs(distance) * (1 - Math.exp(-delta / 180)),
        (delta / 1000) * 0.85,
      );
      if (Math.abs(distance) < 0.001) {
        sequenceProgress = targetProgress;
      } else {
        sequenceProgress += Math.sign(distance) * step;
      }
      const reveal = clamp(sequenceProgress * 4);
      // Expand, hold through the substitution, then return to the sequence.
      // The same scroll position produces the same pose in both directions.
      const liftPhase = Math.min(
        clamp((sequenceProgress - 0.08) / 0.27),
        1 - clamp((sequenceProgress - 0.68) / 0.28),
      );
      const lift = liftPhase * liftPhase * (3 - 2 * liftPhase);
      const swapPhase = clamp((sequenceProgress - 0.42) / 0.18);
      const swap = swapPhase * swapPhase * (3 - 2 * swapPhase);
      element.style.setProperty("--dna-opacity", String(1 - progress));
      element.style.setProperty("--dna-offset", `${-progress * 60}px`);
      element.style.setProperty("--sequence-opacity", String(reveal));
      element.style.setProperty("--base-lift", `${-64 * lift}px`);
      element.style.setProperty("--base-scale", String(1 + 2.2 * lift));
      element.style.setProperty("--neighbor-opacity", String(1 - 0.75 * lift));
      element.style.setProperty("--base-ref-opacity", String(1 - swap));
      element.style.setProperty("--base-alt-opacity", String(swap));
      element.style.setProperty("--base-ref-offset", `${-14 * swap}px`);
      element.style.setProperty("--base-alt-offset", `${14 * (1 - swap)}px`);
      const reportProgress = clamp(
        (innerHeight - report.getBoundingClientRect().top) /
          (innerHeight * 0.65),
      );
      element.style.setProperty(
        "--report-opacity",
        String(0.35 + reportProgress * 0.65),
      );
      element.style.setProperty(
        "--report-offset",
        `${(1 - reportProgress) * 24}px`,
      );
      if (sequenceProgress !== targetProgress) {
        frame = requestAnimationFrame(update);
      } else {
        previousTime = 0;
      }
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    update(performance.now());
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return (
    <div className="landing-journey" ref={root}>
      {children}
    </div>
  );
}
