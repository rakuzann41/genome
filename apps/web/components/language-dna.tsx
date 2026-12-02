"use client";

import { useEffect, useRef } from "react";

function helix(progress: number) {
  // Stable SVG coordinates across server and browser math implementations.
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const turns = 1.05 - progress * 0.4;
  const phase = 0.4 + progress * Math.PI * 1.4;
  const radius = 6.5 + progress;
  const position = (fraction: number) =>
    round(15 + Math.sin(fraction * Math.PI * 2 * turns + phase) * radius);
  const strands = [1, -1].map((side) =>
    Array.from({ length: 65 }, (_, index) => {
      const fraction = index / 64;
      return `${index ? "L" : "M"}${round(15 + side * (position(fraction) - 15))},${round(3 + fraction * 28)}`;
    }).join(" "),
  );
  const rungs = Array.from({ length: 9 }, (_, index) => ({
    x: position(index / 8),
    y: round(3 + (index / 8) * 28),
    depth: round(
      (Math.cos((index / 8) * Math.PI * 2 * turns + phase) + 1) / 2,
    ),
  }));
  return { strands, rungs };
}

const resting = helix(0);

export function LanguageDna({ open }: { open: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const progress = useRef(0);

  useEffect(() => {
    const target = open ? 1 : 0;
    if (progress.current === target) return;
    const back = svg.current!.querySelector(".language-dna-back")!;
    const front = svg.current!.querySelector(".language-dna-front")!;
    const rungs = svg.current!.querySelectorAll("g");
    const start = progress.current;
    const started = performance.now();
    let frame = 0;
    const animate = (time: number) => {
      const elapsed = Math.min(1, (time - started) / 540);
      const eased = elapsed * elapsed * (3 - 2 * elapsed);
      progress.current = start + (target - start) * eased;
      const shape = helix(progress.current);
      back.setAttribute("d", shape.strands[1]);
      front.setAttribute("d", shape.strands[0]);
      rungs.forEach((rung, index) => {
        const { x, depth } = shape.rungs[index];
        const line = rung.querySelector("line")!;
        const nodes = rung.querySelectorAll("circle");
        line.setAttribute("x1", String(x));
        line.setAttribute("x2", String(30 - x));
        nodes[0].setAttribute("cx", String(x));
        nodes[1].setAttribute("cx", String(30 - x));
        nodes[0].setAttribute("opacity", String(0.4 + depth * 0.6));
        nodes[1].setAttribute("opacity", String(1 - depth * 0.6));
      });
      if (elapsed < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <svg
      className="language-dna"
      viewBox="0 0 30 34"
      aria-hidden="true"
      ref={svg}
    >
      <path className="language-dna-back" d={resting.strands[1]} />
      {resting.rungs.map(({ x, y, depth }, index) => (
        <g key={index}>
          <line x1={x} y1={y} x2={30 - x} y2={y} />
          <circle cx={x} cy={y} r="0.95" opacity={0.4 + depth * 0.6} />
          <circle cx={30 - x} cy={y} r="0.95" opacity={1 - depth * 0.6} />
        </g>
      ))}
      <path className="language-dna-front" d={resting.strands[0]} />
    </svg>
  );
}
