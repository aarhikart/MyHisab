"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Edit3,
  Lightbulb,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SpendingDonutChart } from "@/components/SpendingDonutChart";
import { useToast } from "@/components/ToastProvider";
import {
  EditableTransaction,
  TransactionModal,
} from "@/components/TransactionModal";
import {
  formatDateGroupLabel,
  formatINR,
  formatMonthLabel,
  getMonthKey,
} from "@/lib/format";
import { DashboardDataDTO, IncomeDTO } from "@/types";

export default function BudgetPage() {
  const { showToast } = useToast();
  const [monthKey, setMonthKey] = useState(getMonthKey());
  const [data, setData] = useState<DashboardDataDTO | null>(null);
  const [incomes, setIncomes] = useState<IncomeDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [editBudgetOpen, setEditBudgetOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const [savingBudget, setSavingBudget] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] =
    useState<EditableTransaction | null>(null);
  const [deleteIncomeTarget, setDeleteIncomeTarget] =
    useState<IncomeDTO | null>(null);
  const [deletingIncome, setDeletingIncome] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, incRes] = await Promise.all([
        fetch(`/api/dashboard?month=${monthKey}`, { cache: "no-store" }),
        fetch(`/api/incomes?month=${monthKey}`, { cache: "no-store" }),
      ]);
      if (dashRes.ok) {
        const dashJson: DashboardDataDTO = await dashRes.json();
        setData(dashJson);
        setBudgetInput(
          dashJson.budget.monthlyLimit > 0
            ? String(dashJson.budget.monthlyLimit)
            : ""
        );
      }
      if (incRes.ok) {
        const incJson = await incRes.json();
        setIncomes(incJson.incomes || []);
      }
    } catch {
      showToast("Failed to load budget details", "error");
    } finally {
      setLoading(false);
    }
  }, [monthKey, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBudget(true);
    try {
      const res = await fetch("/api/budget", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthKey,
          monthlyLimit: Number(budgetInput || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not update budget", "error");
        return;
      }
      showToast("Monthly budget saved");
      setEditBudgetOpen(false);
      loadData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setSavingBudget(false);
    }
  };

  const handleDeleteIncome = async () => {
    if (!deleteIncomeTarget) return;
    setDeletingIncome(true);
    try {
      const res = await fetch(`/api/incomes/${deleteIncomeTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const j = await res.json();
        showToast(j.error || "Failed to delete income", "error");
        return;
      }
      showToast("Income deleted");
      setDeleteIncomeTarget(null);
      loadData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setDeletingIncome(false);
    }
  };

  const progressWidth = data
    ? Math.min(100, Math.max(0, data.budget.percentUsed))
    : 0;
  const remainingIncomeBalance = data
    ? data.monthlyIncome - data.monthlyExpenses
    : 0;

  return (
    <AppShell>
      {/* Header matching reference */}
      <header className="flex items-center justify-between">
        <Link
          href="/dashboard"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-card dark:bg-[#131C18] dark:text-slate-200"
          aria-label="Back to home"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">
          Budget &amp; Income
        </h1>
        <input
          type="month"
          value={monthKey}
          onChange={(e) => e.target.value && setMonthKey(e.target.value)}
          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-card outline-none dark:border-slate-700 dark:bg-[#131C18] dark:text-slate-200"
          aria-label="Select budget month"
        />
      </header>

      {loading || !data ? (
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0B5D3E]" />
        </div>
      ) : (
        <>
          {/* Monthly Budget Emerald Hero Card */}
          <section className="mt-5 rounded-[26px] bg-gradient-to-br from-[#0A5337] via-[#0E6B47] to-[#168459] p-5 text-white shadow-md">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-100">
                  Monthly Budget · {formatMonthLabel(monthKey)}
                </p>
                <p className="mt-1.5 text-3xl font-bold tabular-nums">
                  {data.budget.monthlyLimit > 0
                    ? formatINR(data.budget.monthlyLimit)
                    : "Not Set"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditBudgetOpen(true)}
                className="rounded-full bg-white/20 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-white/30"
              >
                {data.budget.monthlyLimit > 0 ? "Edit" : "Set Budget"}
              </button>
            </div>

            <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  data.budget.status === "exceeded"
                    ? "bg-rose-300"
                    : data.budget.status === "warning"
                      ? "bg-amber-300"
                      : "bg-white"
                }`}
                style={{ width: `${progressWidth}%` }}
              />
            </div>

            <div className="mt-3 flex items-center justify-between text-xs font-medium text-emerald-50">
              <span>{formatINR(data.budget.spent)} spent</span>
              <span>
                {data.budget.monthlyLimit <= 0
                  ? "Tap Set Budget to add a limit"
                  : data.budget.remaining >= 0
                    ? `${formatINR(data.budget.remaining)} remaining`
                    : `${formatINR(Math.abs(data.budget.remaining))} over budget`}
              </span>
            </div>
          </section>

          {/* Income vs Expenses Monthly Summary */}
          <section className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
              <p className="text-[11px] font-medium text-slate-400">
                Total Income
              </p>
              <p className="mt-1 text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatINR(data.monthlyIncome)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
              <p className="text-[11px] font-medium text-slate-400">
                Total Expenses
              </p>
              <p className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatINR(data.monthlyExpenses)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
              <p className="text-[11px] font-medium text-slate-400">
                Net Balance
              </p>
              <p
                className={`mt-1 text-sm font-bold tabular-nums ${
                  remainingIncomeBalance >= 0
                    ? "text-[#0B5D3E] dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {formatINR(remainingIncomeBalance)}
              </p>
            </div>
          </section>

          {/* Spending Breakdown Donut Chart */}
          <section className="mt-5 rounded-[26px] bg-white p-5 shadow-card dark:bg-[#131C18]">
            <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
              Spending Breakdown
            </h2>
            <SpendingDonutChart
              items={data.categoryBreakdown}
              totalSpent={data.monthlyExpenses}
            />
          </section>

          {/* Budget Tip / Warning Banner */}
          <section
            className={`mt-4 flex items-start gap-3 rounded-2xl p-4 text-sm ${
              data.budget.status === "exceeded"
                ? "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                : data.budget.status === "warning"
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  : "bg-[#E9F6EF] text-[#0B5D3E] dark:bg-emerald-950/40 dark:text-emerald-200"
            }`}
          >
            {data.budget.status === "warning" ||
            data.budget.status === "exceeded" ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <Lightbulb className="mt-0.5 h-5 w-5 shrink-0" />
            )}
            <div>
              <p className="font-bold">
                {data.budget.status === "exceeded"
                  ? "Budget Exceeded"
                  : data.budget.status === "warning"
                    ? "Budget Alert"
                    : "Money Tip"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                {data.budget.status === "exceeded"
                  ? `Your expenses have exceeded your ${formatINR(data.budget.monthlyLimit)} monthly budget by ${formatINR(Math.abs(data.budget.remaining))}.`
                  : data.budget.status === "warning"
                    ? `You have used ${data.budget.percentUsed}% of your monthly budget. Only ${formatINR(data.budget.remaining)} remains.`
                    : data.budget.monthlyLimit > 0
                      ? `You're doing great! You've used ${data.budget.percentUsed}% of your ${formatINR(data.budget.monthlyLimit)} monthly budget.`
                      : "Set a monthly expense budget above to receive automatic alerts when spending approaches your limit."}
              </p>
            </div>
          </section>

          {/* Monthly Income Management */}
          <section className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Monthly Income ({formatMonthLabel(monthKey)})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingIncome(null);
                  setTxModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0B5D3E] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Income</span>
              </button>
            </div>

            {incomes.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 text-center shadow-card dark:bg-[#131C18]">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  No income recorded for {formatMonthLabel(monthKey)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Add your monthly salary or additional income to track your
                  remaining balance.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {incomes.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]"
                  >
                    <CategoryIcon icon="wallet" color="#0F704C" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {inc.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {inc.incomeType === "salary"
                          ? "Monthly Salary"
                          : "Additional Income"}{" "}
                        · {formatDateGroupLabel(inc.date)} ·{" "}
                        {inc.createdByName.split(" ")[0]}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      +{formatINR(inc.amount)}
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIncome({
                            id: inc.id,
                            type: "income",
                            title: inc.title,
                            amount: inc.amount,
                            date: inc.date,
                            description: inc.description,
                            incomeType: inc.incomeType,
                          });
                          setTxModalOpen(true);
                        }}
                        className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        aria-label="Edit income"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteIncomeTarget(inc)}
                        className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        aria-label="Delete income"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Edit Monthly Budget Modal */}
      {editBudgetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl dark:bg-[#131C18]">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Set Monthly Budget
              </h3>
              <button
                type="button"
                onClick={() => setEditBudgetOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              For {formatMonthLabel(monthKey)}
            </p>
            <form onSubmit={handleSaveBudget} className="mt-4 space-y-4">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-[#0B5D3E]">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] py-3.5 pl-9 pr-4 text-xl font-bold tabular-nums text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={savingBudget}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] py-3.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {savingBudget && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Monthly Budget</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <TransactionModal
        open={txModalOpen}
        mode="income"
        categories={data?.categories || []}
        initialTransaction={editingIncome}
        onClose={() => setTxModalOpen(false)}
        onSaved={loadData}
      />

      <ConfirmDialog
        open={Boolean(deleteIncomeTarget)}
        title="Delete Income?"
        message={`Are you sure you want to delete "${deleteIncomeTarget?.title}" (${deleteIncomeTarget ? formatINR(deleteIncomeTarget.amount) : ""})?`}
        loading={deletingIncome}
        onCancel={() => setDeleteIncomeTarget(null)}
        onConfirm={handleDeleteIncome}
      />
    </AppShell>
  );
}
