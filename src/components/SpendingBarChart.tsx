"use client";

import React, { useEffect, useState } from "react";
import { formatINR } from "@/lib/format";
import { AnalyticsBarPoint } from "@/types";

function formatCompactTick(value: number): string {
  if (value <= 0) return "0";
  if (value >= 100000) {
    const l = value / 100000;
    return `${Number.isInteger(l) ? l : l.toFixed(1)}L`;
  }
  if (value >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return String(Math.round(value));
}

function getNiceCeiling(maxVal: number): number {
  if (maxVal <= 0) return 2000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const normalized = maxVal / magnitude;
  let step = 1;
  if (normalized <= 1) step = 1;
  else if (normalized <= 2) step = 2;
  else if (normalized <= 2.5) step = 2.5;
  else if (normalized <= 5) step = 5;
  else step = 10;
  const ceiling = step * magnitude;
  return ceiling < maxVal ? ceiling * 2 : ceiling;
}

export function SpendingBarChart({ data }: { data: AnalyticsBarPoint[] }) {
  const defaultIdx = Math.max(
    0,
    data.findIndex((d) => d.isCurrent)
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(defaultIdx);

  useEffect(() => {
    const idx = data.findIndex((d) => d.isCurrent);
    setSelectedIndex(idx >= 0 ? idx : Math.max(0, data.length - 1));
  }, [data]);

  const rawMax = Math.max(...data.map((d) => d.amount), 0);
  const ceiling = getNiceCeiling(rawMax);
  const tickPercentages = [0, 25, 50, 75, 100];
  const tickValues = [
    ceiling,
    ceiling * 0.75,
    ceiling * 0.5,
    ceiling * 0.25,
    0,
  ];
  const isDense = data.length > 7;

  return (
    <div className="mt-5 select-none">
      {/* Row 1: Floating Tooltip Strip aligned with bars */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 shrink-0" />
        <div className={`flex flex-1 min-w-0 ${isDense ? "gap-1" : "gap-2"}`}>
          {data.map((point, idx) => {
            const isSelected = idx === selectedIndex;
            const tooltipAlignClass =
              idx === 0
                ? "left-0"
                : idx === data.length - 1
                  ? "right-0"
                  : "left-1/2 -translate-x-1/2";

            return (
              <div key={`tip-${idx}`} className="relative h-7 flex-1 min-w-0">
                {isSelected && (
                  <div
                    className={`absolute bottom-1 z-10 whitespace-nowrap rounded-lg bg-[#0B5D3E] px-2 py-1 text-[10px] font-bold tabular-nums text-white shadow-sm dark:bg-emerald-500 dark:text-slate-950 ${tooltipAlignClass}`}
                  >
                    {formatINR(point.amount)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Row 2: Y-Axis + Gridlines + Bars (all sharing exact h-32 = 128px) */}
      <div className="mt-1 flex items-stretch gap-2.5">
        {/* Left Y-axis ticks */}
        <div className="relative h-32 w-8 shrink-0 text-right text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
          {tickValues.map((tick, i) => (
            <span
              key={i}
              style={{ top: `${tickPercentages[i]}%` }}
              className="absolute right-0 -translate-y-1/2 leading-none"
            >
              {formatCompactTick(tick)}
            </span>
          ))}
        </div>

        {/* Plot Area */}
        <div className="relative h-32 flex-1 min-w-0">
          {/* Exact horizontal gridlines matching Y-axis tick centers */}
          {tickPercentages.map((pct, i) => (
            <div
              key={i}
              style={{ top: `${pct}%` }}
              className={`pointer-events-none absolute inset-x-0 border-b ${
                i === tickPercentages.length - 1
                  ? "border-slate-200 dark:border-slate-700"
                  : "border-dashed border-slate-100 dark:border-slate-800/80"
              }`}
            />
          ))}

          {/* Interactive Bars */}
          <div
            className={`relative z-10 flex h-full items-end justify-between ${
              isDense ? "gap-1" : "gap-2"
            }`}
          >
            {data.map((point, idx) => {
              const ratio = ceiling > 0 ? point.amount / ceiling : 0;
              const heightPct =
                point.amount > 0
                  ? Math.min(100, Math.max(8, Math.round(ratio * 100)))
                  : 3;
              const isSelected = idx === selectedIndex;

              return (
                <button
                  key={`bar-${point.label}-${idx}`}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  aria-label={`${point.label}: ${formatINR(point.amount)}`}
                  className="flex h-full min-w-0 flex-1 items-end justify-center focus:outline-none"
                >
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      isDense ? "max-w-[16px]" : "max-w-[26px]"
                    } ${
                      isSelected
                        ? "bg-[#0B5D3E] dark:bg-emerald-500"
                        : "bg-[#259668]/75 hover:bg-[#0B5D3E]/90 dark:bg-emerald-700/65"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: X-axis Labels aligned beneath bars */}
      <div className="mt-2.5 flex items-center gap-2.5">
        <div className="w-8 shrink-0" />
        <div className={`flex flex-1 min-w-0 ${isDense ? "gap-1" : "gap-2"}`}>
          {data.map((point, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={`lbl-${point.label}-${idx}`}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`min-w-0 flex-1 truncate text-center font-medium leading-none focus:outline-none ${
                  isDense ? "text-[10px]" : "text-[11px]"
                } ${
                  isSelected
                    ? "font-bold text-[#0B5D3E] dark:text-emerald-400"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              >
                {point.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
