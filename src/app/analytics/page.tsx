"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CategoryIcon } from "@/components/CategoryIcon";
import { SpendingBarChart } from "@/components/SpendingBarChart";
import { useToast } from "@/components/ToastProvider";
import { formatINR, formatMonthLabel, getMonthKey } from "@/lib/format";
import { DashboardDataDTO } from "@/types";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [period, setPeriod] = useState<"week" | "month" | "year">("month");
  const [monthKey, setMonthKey] = useState<string>(getMonthKey());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(() =>
    Number(getMonthKey().slice(0, 4))
  );
  const [data, setData] = useState<DashboardDataDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?month=${monthKey}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json: DashboardDataDTO = await res.json();
      setData(json);
    } catch {
      showToast("Failed to load analytics", "error");
    } finally {
      setLoading(false);
    }
  }, [monthKey, showToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const activeTotal = !data
    ? 0
    : period === "week"
      ? data.weeklyExpenses
      : period === "year"
        ? data.yearlyExpenses
        : data.monthlyExpenses;

  const activeSeries = !data
    ? []
    : period === "week"
      ? data.analytics.week
      : period === "year"
        ? data.analytics.year
        : data.analytics.month;

  const openMonthPicker = () => {
    setPickerYear(Number(monthKey.slice(0, 4)));
    setPickerOpen(true);
  };

  const selectMonth = (monthIndex: number) => {
    const m = String(monthIndex + 1).padStart(2, "0");
    setMonthKey(`${pickerYear}-${m}`);
    setPickerOpen(false);
  };

  return (
    <AppShell>
      {/* Top Bar matching reference */}
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/dashboard"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow-card transition active:scale-95 dark:bg-[#131C18] dark:text-slate-200"
          aria-label="Back to home"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>

        <div className="min-w-0 text-center">
          <h1 className="truncate text-[17px] font-bold text-slate-900 dark:text-white">
            Spending Analytics
          </h1>
        </div>

        <button
          type="button"
          onClick={openMonthPicker}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow-card transition active:scale-95 dark:bg-[#131C18] dark:text-slate-200"
          aria-label="Select month"
        >
          <Calendar className="h-5 w-5" />
        </button>
      </header>

      {/* Segmented Period Tabs */}
      <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-full bg-[#EBF1EE] p-1 dark:bg-[#131C18]">
        {(["week", "month", "year"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setPeriod(tab)}
            className={`rounded-full py-2.5 text-sm font-semibold capitalize transition ${
              period === tab
                ? "bg-[#0B5D3E] text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading || !data ? (
        <div className="flex min-h-[45vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0B5D3E]" />
        </div>
      ) : (
        <>
          {/* Summary & Bar Chart Card */}
          <section className="mt-4 rounded-[24px] bg-white p-4 shadow-card dark:bg-[#131C18] sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {period === "week"
                    ? "This Week Spending"
                    : period === "year"
                      ? `${monthKey.slice(0, 4)} Yearly Spending`
                      : `Total Spending · ${formatMonthLabel(monthKey)}`}
                </p>
                <p className="mt-1 text-[28px] font-bold leading-tight tabular-nums text-slate-900 dark:text-white sm:text-3xl">
                  {formatINR(activeTotal)}
                </p>

                {period === "month" && data.lastMonthExpenses > 0 && (
                  <p
                    className={`mt-1.5 inline-flex items-center gap-1 text-xs font-semibold ${
                      data.monthlyChangePercent <= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {data.monthlyChangePercent <= 0 ? (
                      <TrendingDown className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingUp className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {Math.abs(data.monthlyChangePercent)}%{" "}
                      {data.monthlyChangePercent <= 0 ? "less" : "more"} vs. last
                      month
                    </span>
                  </p>
                )}
              </div>
            </div>

            <SpendingBarChart data={activeSeries} />
          </section>

          {/* Daily / Weekly / Monthly / Yearly Totals */}
          <section className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
              <p className="text-[11px] font-medium text-slate-400">Today</p>
              <p className="mt-1 truncate text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatINR(data.dailyExpenses)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
              <p className="text-[11px] font-medium text-slate-400">This Week</p>
              <p className="mt-1 truncate text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatINR(data.weeklyExpenses)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
              <p className="text-[11px] font-medium text-slate-400">This Month</p>
              <p className="mt-1 truncate text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatINR(data.monthlyExpenses)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
              <p className="text-[11px] font-medium text-slate-400">This Year</p>
              <p className="mt-1 truncate text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatINR(data.yearlyExpenses)}
              </p>
            </div>
          </section>

          {/* Top Spending Categories */}
          <section className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Top Spending Categories
              </h2>
              <Link
                href="/transactions"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5D3E] hover:underline dark:text-emerald-400"
              >
                <span>See All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.categoryBreakdown.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 text-center text-sm text-slate-500 shadow-card dark:bg-[#131C18]">
                No expenses recorded for {formatMonthLabel(monthKey)}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.categoryBreakdown.map((cat) => (
                  <div
                    key={cat.categoryId}
                    className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]"
                  >
                    <CategoryIcon icon={cat.icon} color={cat.color} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {cat.categoryName}
                        </p>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-medium text-slate-400">
                            {cat.percentage}%
                          </span>
                          <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatINR(cat.amount)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(4, cat.percentage)}%`,
                            backgroundColor: cat.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Reliable Touch-Friendly Month Picker Sheet */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-t-[28px] bg-white p-5 pb-7 shadow-xl dark:bg-[#131C18] sm:rounded-[28px]">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Select Month
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                aria-label="Close month picker"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#F6F9F7] px-3 py-2 dark:bg-[#0D1511]">
              <button
                type="button"
                onClick={() => setPickerYear((y) => y - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm dark:bg-[#131C18] dark:text-slate-200"
                aria-label="Previous year"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {pickerYear}
              </span>
              <button
                type="button"
                onClick={() => setPickerYear((y) => y + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm dark:bg-[#131C18] dark:text-slate-200"
                aria-label="Next year"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {MONTH_NAMES.map((name, idx) => {
                const candidate = `${pickerYear}-${String(idx + 1).padStart(2, "0")}`;
                const isSelected = candidate === monthKey;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => selectMonth(idx)}
                    className={`rounded-2xl py-2.5 text-sm font-semibold transition ${
                      isSelected
                        ? "bg-[#0B5D3E] text-white shadow-sm"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const current = getMonthKey();
                setMonthKey(current);
                setPickerYear(Number(current.slice(0, 4)));
                setPickerOpen(false);
              }}
              className="mt-4 w-full rounded-full bg-[#EEF8F3] py-2.5 text-xs font-semibold text-[#0B5D3E] dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              Jump to Current Month
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
