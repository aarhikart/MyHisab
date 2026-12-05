"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { TransactionDetailModal } from "@/components/TransactionDetailModal";
import {
  EditableTransaction,
  TransactionModal,
} from "@/components/TransactionModal";
import { formatDateGroupLabel, formatINR, formatTime } from "@/lib/format";
import {
  CategoryDTO,
  ExpenseDTO,
  IncomeDTO,
  UnifiedTransaction,
} from "@/types";

export default function TransactionsPage() {
  const { showToast } = useToast();

  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expenses">(
    "all"
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [incomes, setIncomes] = useState<IncomeDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState<"expense" | "income">("expense");
  const [editingTx, setEditingTx] = useState<EditableTransaction | null>(null);
  const [selectedTx, setSelectedTx] = useState<UnifiedTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedTransaction | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const expParams = new URLSearchParams();
      const incParams = new URLSearchParams();
      if (searchQuery.trim()) {
        expParams.set("search", searchQuery.trim());
        incParams.set("search", searchQuery.trim());
      }
      if (dateFilter) {
        expParams.set("date", dateFilter);
        incParams.set("date", dateFilter);
      } else if (monthFilter) {
        expParams.set("month", monthFilter);
        incParams.set("month", monthFilter);
      } else if (yearFilter) {
        expParams.set("year", yearFilter);
        incParams.set("year", yearFilter);
      }
      if (categoryFilter) {
        expParams.set("categoryId", categoryFilter);
      }

      const [expRes, incRes, catRes] = await Promise.all([
        fetch(`/api/expenses?${expParams.toString()}`, { cache: "no-store" }),
        fetch(`/api/incomes?${incParams.toString()}`, { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);

      if (expRes.ok) {
        const d = await expRes.json();
        setExpenses(d.expenses || []);
      }
      if (incRes.ok) {
        const d = await incRes.json();
        setIncomes(d.incomes || []);
      }
      if (catRes.ok) {
        const d = await catRes.json();
        setCategories(d.categories || []);
      }
    } catch {
      showToast("Failed to load transactions", "error");
    } finally {
      setLoading(false);
    }
  }, [
    searchQuery,
    dateFilter,
    monthFilter,
    yearFilter,
    categoryFilter,
    showToast,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadData]);

  const unifiedList = useMemo<UnifiedTransaction[]>(() => {
    const expItems: UnifiedTransaction[] =
      typeFilter === "income" || false
        ? []
        : expenses.map((e) => ({
            id: e.id,
            type: "expense",
            title: e.title,
            amount: e.amount,
            subtitle: e.categoryName,
            icon: e.categoryIcon,
            color: e.categoryColor,
            date: e.date,
            paymentMethod: e.paymentMethod,
            categoryId: e.categoryId,
            categoryName: e.categoryName,
            description: e.description,
            createdBy: e.createdBy,
            createdByName: e.createdByName,
            updatedBy: e.updatedBy,
            updatedByName: e.updatedByName,
          }));

    const incItems: UnifiedTransaction[] =
      typeFilter === "expenses" || Boolean(categoryFilter)
        ? []
        : incomes.map((i) => ({
            id: i.id,
            type: "income",
            title: i.title,
            amount: i.amount,
            subtitle:
              i.incomeType === "salary" ? "Monthly Salary" : "Additional Income",
            icon: "wallet",
            color: "#0F704C",
            date: i.date,
            incomeType: i.incomeType,
            description: i.description,
            createdBy: i.createdBy,
            createdByName: i.createdByName,
            updatedBy: i.updatedBy,
            updatedByName: i.updatedByName,
          }));

    return [...expItems, ...incItems].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [expenses, incomes, typeFilter, categoryFilter]);

  const groupedTransactions = useMemo(() => {
    const groups: Array<{ label: string; items: UnifiedTransaction[] }> = [];
    const map = new Map<string, UnifiedTransaction[]>();
    for (const tx of unifiedList) {
      const label = formatDateGroupLabel(tx.date);
      const existing = map.get(label);
      if (existing) {
        existing.push(tx);
      } else {
        const arr = [tx];
        map.set(label, arr);
        groups.push({ label, items: arr });
      }
    }
    return groups;
  }, [unifiedList]);

  const hasActiveFilters = Boolean(
    searchQuery || dateFilter || monthFilter || yearFilter || categoryFilter
  );

  const clearFilters = () => {
    setSearchQuery("");
    setDateFilter("");
    setMonthFilter("");
    setYearFilter("");
    setCategoryFilter("");
  };

  const handleEditTx = (tx: UnifiedTransaction) => {
    setSelectedTx(null);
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
      loadData();
    } catch {
      showToast("Network error while deleting", "error");
    } finally {
      setDeleting(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 6 }, (_, i) => String(currentYear - i));

  return (
    <AppShell>
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <Link
          href="/dashboard"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-card dark:bg-[#131C18] dark:text-slate-200"
          aria-label="Back to home"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">
          Transactions
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className={`flex h-10 w-10 items-center justify-center rounded-full shadow-card transition ${
              searchOpen || searchQuery
                ? "bg-[#0B5D3E] text-white"
                : "bg-white text-slate-700 dark:bg-[#131C18] dark:text-slate-200"
            }`}
            aria-label="Search transactions"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            className={`flex h-10 w-10 items-center justify-center rounded-full shadow-card transition ${
              filterOpen || dateFilter || monthFilter || yearFilter || categoryFilter
                ? "bg-[#0B5D3E] text-white"
                : "bg-white text-slate-700 dark:bg-[#131C18] dark:text-slate-200"
            }`}
            aria-label="Filter transactions"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setTxModalMode("expense");
              setTxModalOpen(true);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0B5D3E] text-white shadow-card"
            aria-label="Add transaction"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Pill Filter Tabs: All | Income | Expenses */}
      <div className="mt-5 flex items-center gap-2">
        {(
          [
            { key: "all", label: "All" },
            { key: "income", label: "Income" },
            { key: "expenses", label: "Expenses" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setTypeFilter(tab.key)}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
              typeFilter === tab.key
                ? "bg-[#0B5D3E] text-white shadow-sm"
                : "bg-white text-slate-600 shadow-card hover:bg-slate-50 dark:bg-[#131C18] dark:text-slate-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Expandable Search Input */}
      {(searchOpen || searchQuery) && (
        <div className="relative mt-4">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search expenses or income by title..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-10 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#131C18] dark:text-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Expandable Filter Panel */}
      {filterOpen && (
        <div className="mt-4 rounded-3xl bg-white p-4 shadow-card dark:bg-[#131C18]">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Filter By
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Reset All
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Specific Date
              </label>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  if (e.target.value) {
                    setMonthFilter("");
                    setYearFilter("");
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAF9] px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Month
              </label>
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => {
                  setMonthFilter(e.target.value);
                  if (e.target.value) {
                    setDateFilter("");
                    setYearFilter("");
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAF9] px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Year
              </label>
              <select
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  if (e.target.value) {
                    setDateFilter("");
                    setMonthFilter("");
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAF9] px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              >
                <option value="">All Years</option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Expense Category
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAF9] px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Date-grouped Transaction List */}
      <section className="mt-5">
        {loading ? (
          <div className="flex min-h-[40vh] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#0B5D3E]" />
          </div>
        ) : groupedTransactions.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-card dark:bg-[#131C18]">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No matching transactions
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {hasActiveFilters
                ? "Try clearing your filters or search query."
                : "Tap the + button at the top right to add your first transaction."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-full bg-[#EEF8F3] px-4 py-2 text-xs font-semibold text-[#0B5D3E]"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedTransactions.map((group) => (
              <div key={group.label}>
                <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.label}
                </h2>
                <div className="space-y-2.5">
                  {group.items.map((tx) => {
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
                            {tx.subtitle} · {tx.createdByName.split(" ")[0]}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`text-sm font-bold tabular-nums ${
                              isIncome
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {isIncome ? "+" : "-"}
                            {formatINR(tx.amount)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {formatTime(tx.date)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <TransactionModal
        open={txModalOpen}
        mode={txModalMode}
        categories={categories}
        initialTransaction={editingTx}
        onClose={() => setTxModalOpen(false)}
        onSaved={loadData}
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
        message={`Are you sure you want to delete "${deleteTarget?.title}" (${deleteTarget ? formatINR(deleteTarget.amount) : ""})?`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </AppShell>
  );
}
