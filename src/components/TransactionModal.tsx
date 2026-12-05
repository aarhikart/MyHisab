"use client";

import React, { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatDateInputValue } from "@/lib/format";
import {
  CategoryDTO,
  DetectedTransactionDTO,
  IncomeCategory,
  PaymentMethod,
} from "@/types";
import { useToast } from "./ToastProvider";

export interface EditableTransaction {
  id: string;
  type: "expense" | "income";
  title: string;
  amount: number;
  date: string;
  description?: string;
  categoryId?: string;
  paymentMethod?: PaymentMethod;
  incomeType?: IncomeCategory;
}

export function TransactionModal({
  open,
  mode,
  categories,
  initialTransaction,
  prefillDetected,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "expense" | "income";
  categories: CategoryDTO[];
  initialTransaction?: EditableTransaction | null;
  prefillDetected?: DetectedTransactionDTO | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [activeType, setActiveType] = useState<"expense" | "income">(mode);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [incomeType, setIncomeType] = useState<IncomeCategory>("salary");
  const [date, setDate] = useState(formatDateInputValue());
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (initialTransaction) {
      setActiveType(initialTransaction.type);
      setTitle(initialTransaction.title);
      setAmount(String(initialTransaction.amount));
      setDate(formatDateInputValue(initialTransaction.date));
      setDescription(initialTransaction.description || "");
      setCategoryId(
        initialTransaction.categoryId || categories[0]?.id || ""
      );
      setPaymentMethod(initialTransaction.paymentMethod || "UPI");
      setIncomeType(initialTransaction.incomeType || "salary");
    } else if (prefillDetected) {
      setActiveType("expense");
      setTitle(prefillDetected.merchantOrPayee);
      setAmount(String(prefillDetected.amount));
      setDate(formatDateInputValue(prefillDetected.date));
      setDescription(
        prefillDetected.referenceId
          ? `Ref: ${prefillDetected.referenceId} · ${prefillDetected.sourceLabel}`
          : prefillDetected.sourceLabel
      );
      const matchedCat =
        categories.find(
          (c) =>
            c.name.toLowerCase() ===
            prefillDetected.suggestedCategoryName.toLowerCase()
        ) ||
        categories.find((c) => c.name === "Other") ||
        categories[0];
      setCategoryId(matchedCat?.id || "");
      setPaymentMethod(prefillDetected.paymentMethod || "UPI");
      setIncomeType("salary");
    } else {
      setActiveType(mode);
      setTitle("");
      setAmount("");
      setDate(formatDateInputValue());
      setDescription("");
      setCategoryId(categories[0]?.id || "");
      setPaymentMethod("UPI");
      setIncomeType("salary");
    }
  }, [open, mode, initialTransaction, prefillDetected, categories]);

  if (!open) return null;

  const isEdit = Boolean(initialTransaction);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (activeType === "expense") {
        const endpoint = isEdit
          ? `/api/expenses/${initialTransaction!.id}`
          : "/api/expenses";
        const res = await fetch(endpoint, {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            amount: Number(amount),
            categoryId,
            date,
            paymentMethod,
            description,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not save expense.");
          return;
        }
        if (prefillDetected && !isEdit) {
          await fetch(`/api/detected-transactions/${prefillDetected.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              status: "added",
              linkedExpenseId: data.expense?.id,
            }),
          }).catch(() => {});
        }
        showToast(isEdit ? "Expense updated" : "Expense added");
      } else {
        const endpoint = isEdit
          ? `/api/incomes/${initialTransaction!.id}`
          : "/api/incomes";
        const res = await fetch(endpoint, {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            amount: Number(amount),
            incomeType,
            date,
            description,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not save income.");
          return;
        }
        showToast(isEdit ? "Income updated" : "Income added");
      }

      onSaved();
      onClose();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white p-5 pb-8 shadow-xl dark:bg-[#131C18] sm:rounded-[28px] sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEdit
              ? activeType === "expense"
                ? "Edit Expense"
                : "Edit Income"
              : activeType === "expense"
                ? "Add Expense"
                : "Add Income"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {prefillDetected && !isEdit && (
          <div className="mt-3 rounded-2xl bg-[#EEF8F3] px-3.5 py-2 text-xs font-medium text-[#0B5D3E] dark:bg-emerald-950/50 dark:text-emerald-300">
            Detected ₹{prefillDetected.amount} ({prefillDetected.sourceLabel}).
            Review and confirm to save.
          </div>
        )}

        {!isEdit && !prefillDetected && (
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-full bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActiveType("expense")}
              className={`rounded-full py-2 text-sm font-semibold transition ${
                activeType === "expense"
                  ? "bg-[#0B5D3E] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => setActiveType("income")}
              className={`rounded-full py-2 text-sm font-semibold transition ${
                activeType === "income"
                  ? "bg-[#0B5D3E] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Income
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Amount (₹)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-[#0B5D3E] dark:text-emerald-400">
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] py-3.5 pl-10 pr-4 text-2xl font-bold tabular-nums text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {activeType === "expense" ? "Expense Title" : "Income Title"}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                activeType === "expense"
                  ? "e.g. BigBasket Groceries, Uber Ride"
                  : "e.g. Monthly Salary, Freelance Project"
              }
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
            />
          </div>

          {activeType === "expense" ? (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Payment Method
                </label>
                <div className="flex flex-wrap gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                        paymentMethod === method
                          ? "bg-[#0B5D3E] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Income Type
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIncomeType("salary");
                    if (!title) setTitle("Monthly Salary");
                  }}
                  className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                    incomeType === "salary"
                      ? "border-[#0B5D3E] bg-[#EEF8F3] text-[#0B5D3E] dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  Monthly Salary
                </button>
                <button
                  type="button"
                  onClick={() => setIncomeType("additional")}
                  className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                    incomeType === "additional"
                      ? "border-[#0B5D3E] bg-[#EEF8F3] text-[#0B5D3E] dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  Additional Income
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Note / Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add any extra details..."
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#094B33] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-5 w-5 animate-spin" />}
            <span>
              {loading
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : activeType === "expense"
                    ? "Save Expense"
                    : "Save Income"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
