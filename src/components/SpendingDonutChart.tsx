"use client";

import React from "react";
import { formatINR } from "@/lib/format";
import { CategoryBreakdownItem } from "@/types";

export function SpendingDonutChart({
  items,
  totalSpent,
}: {
  items: CategoryBreakdownItem[];
  totalSpent: number;
}) {
  const radius = 52;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  const topItems = items.slice(0, 5);
  const othersAmount = items
    .slice(5)
    .reduce((sum, item) => sum + item.amount, 0);

  const segments = [
    ...topItems.map((i) => ({
      name: i.categoryName,
      color: i.color,
      amount: i.amount,
      percentage: i.percentage,
    })),
    ...(othersAmount > 0
      ? [
          {
            name: "Others",
            color: "#94A3B8",
            amount: othersAmount,
            percentage:
              totalSpent > 0 ? Math.round((othersAmount / totalSpent) * 100) : 0,
          },
        ]
      : []),
  ];

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-40 w-40 -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-slate-100 dark:text-slate-800"
          />
          {totalSpent > 0 &&
            segments.map((seg) => {
              const fraction = seg.amount / totalSpent;
              const dashLength = fraction * circumference;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += dashLength;

              return (
                <circle
                  key={seg.name}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {formatINR(totalSpent)}
          </span>
          <span className="text-[11px] font-medium text-slate-400">spent</span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5">
        {segments.length === 0 ? (
          <p className="text-sm text-slate-400">
            No expenses recorded for this month yet.
          </p>
        ) : (
          segments.map((seg) => (
            <div
              key={seg.name}
              className="flex items-center justify-between text-sm"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate text-slate-600 dark:text-slate-300">
                  {seg.name}
                </span>
              </div>
              <span className="ml-3 shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                {seg.percentage}%
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
