"use client";

import { useState } from "react";

export function CellContext() {
  return (
    <svg
      viewBox="0 0 640 450"
      role="img"
      aria-label="Поясняющая схема: одна последовательность ДНК, разные типы клеток"
      className="cell-context"
    >
      <defs>
        <radialGradient id="cell-light">
          <stop offset="0" stopColor="var(--story-cell-core)" />
          <stop offset="1" stopColor="var(--story-cell-edge)" />
        </radialGradient>
      </defs>
      {Array.from({ length: 42 }, (_, i) => {
        const cluster = i % 3;
        const angle = i * 2.4;
        const radius = 18 + Math.sqrt(Math.floor(i / 3)) * 19;
        const x = [165, 455, 340][cluster] + Math.cos(angle) * radius;
        const y = [155, 165, 320][cluster] + Math.sin(angle) * radius * 0.65;
        return (
          <g key={i} className={`cell-cluster cluster-${cluster}`}>
            <circle
              cx={x}
              cy={y}
              r={13 + (i % 4) * 3}
              fill="url(#cell-light)"
              stroke="var(--story-cell-line)"
              strokeWidth="0.7"
            />
            <circle
              cx={x - 2}
              cy={y + 1}
              r={4 + (i % 3)}
              fill="var(--story-nucleus)"
            />
          </g>
        );
      })}
      <g className="diagram-labels">
        <text x="60" y="60">
          Одна ДНК
        </text>
        <path d="M146 67 L180 102" />
        <text x="430" y="65">
          Разные клетки
        </text>
        <path d="M470 75 L455 110" />
        <text x="45" y="380">
          Разная активность генов
        </text>
        <path d="M245 375 L283 341" />
      </g>
    </svg>
  );
}

export function SequenceExperiment() {
  const [changed, setChanged] = useState(false);
  const letters = "ACGTACAATCGT".split("");
  return (
    <div className="sequence-experiment">
      <div className="sequence-top">
        <span>Фрагмент последовательности</span>
        <span>Поясняющая схема</span>
      </div>
      <div
        className="sequence-letters"
        aria-label={
          changed
            ? "Изменённая последовательность, A заменена на G"
            : "Исходная последовательность"
        }
      >
        {letters.map((letter, i) => (
          <span key={i} className={i === 6 ? "selected-base" : ""}>
            {i === 6 && changed ? "G" : letter}
          </span>
        ))}
      </div>
      <div className="sequence-pointer">
        <span>{changed ? "G" : "A"}</span>
        <p>
          {changed ? "Одна буква изменилась." : "Выбрана одна буква ДНК."}
          <br />
          Что это может изменить в клетке?
        </p>
      </div>
      <button
        className="button button-light"
        aria-pressed={changed}
        onClick={() => setChanged(!changed)}
      >
        {changed ? "Вернуть исходную букву" : "Заменить A на G"}
      </button>
      <p className="diagram-caption" role="status">
        {changed
          ? "Замена показана. Её эффект нужно исследовать — по одной букве его определить нельзя."
          : "Нажмите, чтобы увидеть принцип сравнения исходной и изменённой ДНК."}
      </p>
    </div>
  );
}
