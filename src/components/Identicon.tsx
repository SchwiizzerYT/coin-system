"use client";

import { useMemo } from "react";
import { generateIdenticon } from "@/lib/identicon";

interface IdenticonProps {
  seed: string;
  size?: number;
  className?: string;
}

export function Identicon({ seed, size = 36, className = "" }: IdenticonProps) {
  const data = useMemo(() => generateIdenticon(seed), [seed]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 5 5"
      className={`rounded-full shrink-0 border border-slate-200/70 ${className}`}
      style={{ backgroundColor: data.bg }}
      aria-hidden="true"
    >
      {data.cells.map((cell, i) => (
        <rect
          key={i}
          x={cell.x + 0.15}
          y={cell.y + 0.15}
          width={0.7}
          height={0.7}
          rx={0.18}
          fill={cell.color}
        />
      ))}
    </svg>
  );
}
