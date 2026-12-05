"use client";

import React, { useEffect, useState } from "react";
import { formatINR } from "@/lib/format";
import { AnalyticsBarPoint } from "@/types";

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

  const maxAmount = Math.max(...data.map((d) => d.amount), 1);

  return (
    <div className="mt-6">
      <div className="relative flex h-48 items-end justify-between gap-2 pt-8">
        {data.map((point, idx) => {
          const heightPct = Math.max(
            point.amount > 0 ? 12 : 5,
            Math.round((point.amount / maxAmount) * 100)
          );
          const isSelected = idx === selectedIndex;

          return (
            <button
              key={`${point.label}-${idx}`}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className="group relative flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
            >
              {isSelected && (
                <div className="absolute -top-1 z-10 whitespace-nowrap rounded-lg bg-[#0B5D3E] px-2.5 py-1 text-[11px] font-bold tabular-nums text-white shadow-sm">
                  {formatINR(point.amount)}
                </div>
              )}

              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  className={`w-full max-w-[26px] rounded-t-xl transition-all duration-300 ${
                    isSelected
                      ? "bg-[#0B5D3E] dark:bg-emerald-500"
                      : "bg-[#259668]/80 hover:bg-[#0B5D3E]/90 dark:bg-emerald-700/70"
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>

              <span
                className={`mt-2.5 text-xs font-medium ${
                  isSelected
                    ? "font-bold text-[#0B5D3E] dark:text-emerald-400"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              >
                {point.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
