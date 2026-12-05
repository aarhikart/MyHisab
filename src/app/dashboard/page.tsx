"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  Loader2,
  PieChart,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SuggestedExpensesSection } from "@/components/SuggestedExpensesSection";
import { useToast } from "@/components/ToastProvider";
import { TransactionDetailModal } from "@/components/TransactionDetailModal";
import {
  EditableTransaction,
  TransactionModal,
} from "@/components/TransactionModal";
import { formatDateGroupLabel, formatINR, formatTime } from "@/lib/format";
import {
  DashboardDataDTO,
  DetectedTransactionDTO,
  UnifiedTransaction,
} from "@/types";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning,";
  if (hour < 17) return "Good Afternoon,";
  return "Good Evening,";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function DashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardDataDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [hideBalance, setHideBalance] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState<"expense" | "income">("expense");
  const [editingTx, setEditingTx] = useState<EditableTransaction | null>(null);
  const [prefillDetected, setPrefillDetected] =
    useState<DetectedTransactionDTO | null>(null);
  const [detectedItems, setDetectedItems] = useState<DetectedTransactionDTO[]>(
    []
  );
  const [selectedTx, setSelectedTx] = useState<UnifiedTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [dashRes, detRes] = await Promise.all([
        fetch("/api/dashboard", { cache: "no-store" }),
        fetch("/api/detected-transactions", { cache: "no-store" }),
      ]);
      if (dashRes.ok) {
        const json: DashboardDataDTO = await dashRes.json();
        setData(json);
      }
      if (detRes.ok) {
        const detJson = await detRes.json();
        setDetectedItems(detJson.detectedTransactions || []);
      }
    } catch {
      showToast("Unable to load dashboard", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openAddModal = (mode: "expense" | "income") => {
    setEditingTx(null);
    setPrefillDetected(null);
    setTxModalMode(mode);
    setTxModalOpen(true);
  };

  const handleAddFromDetected = (item: DetectedTransactionDTO) => {
    setEditingTx(null);
    setPrefillDetected(item);
    setTxModalMode("expense");
    setTxModalOpen(true);
  };

  const handleEditTx = (tx: UnifiedTransaction) => {
    setSelectedTx(null);
    setPrefillDetected(null);
    setEditingTx({
      id: tx.id,
      type: tx.type,
      title: tx.title,
      amount: tx.amount,
      date: tx.date,
      description: tx.description,
      categoryId: tx.categoryId,
      paymentMethod: tx.paymentMethod,
      incomeType: tx.incomeType,
    });
    setTxModalMode(tx.type);
    setTxModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const url =
        deleteTarget.type === "expense"
          ? `/api/expenses/${deleteTarget.id}`
          : `/api/incomes/${deleteTarget.id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "Delete failed", "error");
        return;
      }
      showToast("Transaction deleted");
      setDeleteTarget(null);
      setSelectedTx(null);
      loadDashboard();
    } catch {
      showToast("Network error while deleting", "error");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0B5D3E]" />
        </div>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <div className="rounded-3xl bg-white p-6 text-center shadow-card dark:bg-[#131C18]">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Could not load your financial summary.
          </p>
          <button
            type="button"
            onClick={loadDashboard}
            className="mt-4 rounded-full bg-[#0B5D3E] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </AppShell>
    );
  }

  const netThisMonth = data.monthlyIncome - data.monthlyExpenses;

  return (
    <AppShell>
      {/* Header matching reference */}
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {getGreeting()}
          </p>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {data.user.name}
          </h1>
        </div>

        <Link
          href="/profile"
          className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[#0B5D3E] text-sm font-bold text-white shadow-sm"
          aria-label="Profile and settings"
        >
          {getInitials(data.user.name)}
          {data.partnerSummary.incomingInvitationsCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#F6F9F7] bg-amber-500 dark:border-[#0B110E]" />
          )}
        </Link>
      </header>

      {/* Total Balance Emerald Card */}
      <section className="relative mt-5 overflow-hidden rounded-[26px] bg-gradient-to-br from-[#0A5337] via-[#0E6B47] to-[#168459] p-5 text-white shadow-md">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-12 right-12 h-28 w-28 rounded-full bg-white/5" />

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-100">
            <span>Total Balance</span>
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              className="rounded-full p-1 hover:bg-white/10"
              aria-label={hideBalance ? "Show balance" : "Hide balance"}
            >
              {hideBalance ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          {data.partnerSummary.isShared && (
            <Link
              href="/profile?tab=partner"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Shared</span>
            </Link>
          )}
        </div>

        <p className="relative mt-2 text-[32px] font-bold leading-tight tabular-nums tracking-tight">
          {hideBalance ? "₹ ••••••" : formatINR(data.totalBalance)}
        </p>

        <div className="relative mt-3 inline-flex items-center gap-2 rounded-full bg-black/20 px-3.5 py-1.5 text-xs font-medium text-emerald-50">
          <span>
            {netThisMonth >= 0 ? "+" : ""}
            {hideBalance ? "₹ ••••" : formatINR(netThisMonth)} net this month
          </span>
        </div>
      </section>

      {/* 4 Quick Actions matching reference */}
      <section className="mt-5 grid grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => openAddModal("expense")}
          className="flex flex-col items-center gap-2 rounded-2xl py-2 transition active:scale-95"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0B5D3E] shadow-card dark:bg-[#131C18] dark:text-emerald-400">
            <ArrowUpRight className="h-6 w-6" />
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Add Expense
          </span>
        </button>

        <button
          type="button"
          onClick={() => openAddModal("income")}
          className="flex flex-col items-center gap-2 rounded-2xl py-2 transition active:scale-95"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0B5D3E] shadow-card dark:bg-[#131C18] dark:text-emerald-400">
            <ArrowDownLeft className="h-6 w-6" />
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Add Income
          </span>
        </button>

        <Link
          href="/budget"
          className="flex flex-col items-center gap-2 rounded-2xl py-2 transition active:scale-95"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0B5D3E] shadow-card dark:bg-[#131C18] dark:text-emerald-400">
            <PieChart className="h-6 w-6" />
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Budget
          </span>
        </Link>

        <Link
          href="/profile?tab=partner"
          className="flex flex-col items-center gap-2 rounded-2xl py-2 transition active:scale-95"
        >
          <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#0B5D3E] shadow-card dark:bg-[#131C18] dark:text-emerald-400">
            <Users className="h-6 w-6" />
            {data.partnerSummary.incomingInvitationsCount > 0 && (
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-amber-500" />
            )}
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Partner
          </span>
        </Link>
      </section>

      {/* Compact Monthly Summary Strip */}
      <section className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Monthly Income
          </p>
          <p className="mt-1 text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-base">
            {hideBalance ? "₹ ••••" : formatINR(data.monthlyIncome)}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-[#131C18]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Monthly Spent
          </p>
          <p className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-white sm:text-base">
            {hideBalance ? "₹ ••••" : formatINR(data.monthlyExpenses)}
          </p>
        </div>

        <Link
          href="/budget"
          className="rounded-2xl bg-white p-3.5 shadow-card transition hover:bg-slate-50 dark:bg-[#131C18] dark:hover:bg-[#17231E]"
        >
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Budget Left
          </p>
          <p
            className={`mt-1 text-sm font-bold tabular-nums sm:text-base ${
              data.budget.status === "exceeded"
                ? "text-rose-600 dark:text-rose-400"
                : data.budget.status === "warning"
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-[#0B5D3E] dark:text-emerald-400"
            }`}
          >
            {data.budget.monthlyLimit > 0
              ? hideBalance
                ? "₹ ••••"
                : formatINR(data.budget.remaining)
              : "Set Budget"}
          </p>
        </Link>
      </section>

      {/* Budget Alert Banner when reaching or exceeding budget */}
      {(data.budget.status === "warning" || data.budget.status === "exceeded") && (
        <Link
          href="/budget"
          className={`mt-4 flex items-center gap-3 rounded-2xl p-3.5 text-sm ${
            data.budget.status === "exceeded"
              ? "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              : "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          }`}
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">
              {data.budget.status === "exceeded"
                ? "Monthly budget exceeded"
                : `${data.budget.percentUsed}% of monthly budget used`}
            </p>
            <p className="text-xs opacity-90">
              {data.budget.status === "exceeded"
                ? `You are ${formatINR(Math.abs(data.budget.remaining))} over your ${formatINR(data.budget.monthlyLimit)} limit.`
                : `${formatINR(data.budget.remaining)} remaining for this month.`}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}

      {/* Incoming Partner Invitation Banner */}
      {data.partnerSummary.incomingInvitationsCount > 0 && (
        <Link
          href="/profile?tab=partner"
          className="mt-4 flex items-center justify-between rounded-2xl bg-[#EEF8F3] px-4 py-3 text-sm font-medium text-[#0B5D3E] dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span>
            You have {data.partnerSummary.incomingInvitationsCount} pending
            partner invitation
            {data.partnerSummary.incomingInvitationsCount > 1 ? "s" : ""}.
          </span>
          <span className="font-semibold underline">View</span>
        </Link>
      )}

      {/* Suggested Expenses from Detected UPI / Bank Alerts */}
      <SuggestedExpensesSection
        items={detectedItems}
        onAddExpense={handleAddFromDetected}
        onRefresh={loadDashboard}
      />

      {/* Recent Transactions */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Recent Transactions
          </h2>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5D3E] hover:underline dark:text-emerald-400"
          >
            <span>See All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {data.recentTransactions.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-card dark:bg-[#131C18]">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No transactions yet
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Tap &ldquo;Add Expense&rdquo; or &ldquo;Add Income&rdquo; above to
              record your first entry.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {data.recentTransactions.map((tx) => {
              const isIncome = tx.type === "income";
              return (
                <button
                  key={`${tx.type}-${tx.id}`}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="flex w-full items-center gap-3.5 rounded-2xl bg-white p-3.5 text-left shadow-card transition hover:bg-slate-50/80 active:scale-[0.99] dark:bg-[#131C18] dark:hover:bg-[#17231E]"
                >
                  <CategoryIcon icon={tx.icon} color={tx.color} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {tx.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                      {formatDateGroupLabel(tx.date)}, {formatTime(tx.date)}
                      {data.partnerSummary.isShared
                        ? ` · ${tx.createdByName.split(" ")[0]}`
                        : ""}
                    </p>
                  </div>

                  <p
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      isIncome
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {isIncome ? "+" : "-"}
                    {formatINR(tx.amount)}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <TransactionModal
        open={txModalOpen}
        mode={txModalMode}
        categories={data.categories}
        initialTransaction={editingTx}
        prefillDetected={prefillDetected}
        onClose={() => {
          setTxModalOpen(false);
          setPrefillDetected(null);
        }}
        onSaved={loadDashboard}
      />

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onEdit={handleEditTx}
        onDelete={(tx) => setDeleteTarget(tx)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Transaction?"
        message={`Are you sure you want to delete "${deleteTarget?.title}" (${deleteTarget ? formatINR(deleteTarget.amount) : ""})? This action cannot be undone.`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </AppShell>
  );
}
