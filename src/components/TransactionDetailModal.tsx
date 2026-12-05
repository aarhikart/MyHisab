"use client";

import React from "react";
import { Calendar, CreditCard, Edit3, Trash2, UserCheck, X } from "lucide-react";
import { formatINR, formatTime } from "@/lib/format";
import { UnifiedTransaction } from "@/types";
import { CategoryIcon } from "./CategoryIcon";

export function TransactionDetailModal({
  transaction,
  onClose,
  onEdit,
  onDelete,
}: {
  transaction: UnifiedTransaction | null;
  onClose: () => void;
  onEdit: (tx: UnifiedTransaction) => void;
  onDelete: (tx: UnifiedTransaction) => void;
}) {
  if (!transaction) return null;

  const isIncome = transaction.type === "income";
  const formattedDate = new Date(transaction.date).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-t-[28px] bg-white p-6 pb-8 shadow-xl dark:bg-[#131C18] sm:rounded-[28px]">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {isIncome ? "Income Details" : "Expense Details"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex items-center gap-4">
          <CategoryIcon
            icon={transaction.icon}
            color={transaction.color}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-bold text-slate-900 dark:text-white">
              {transaction.title}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {transaction.subtitle}
            </p>
          </div>
          <p
            className={`text-xl font-bold tabular-nums ${
              isIncome
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {isIncome ? "+" : "-"}
            {formatINR(transaction.amount)}
          </p>
        </div>

        <div className="mt-6 space-y-3 rounded-2xl bg-[#F6F9F7] p-4 text-sm dark:bg-[#0D1511]">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-2 text-slate-500">
              <Calendar className="h-4 w-4" />
              Date &amp; Time
            </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {formattedDate}, {formatTime(transaction.date)}
            </span>
          </div>

          {!isIncome && transaction.paymentMethod && (
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-2 text-slate-500">
                <CreditCard className="h-4 w-4" />
                Payment Method
              </span>
              <span className="font-medium text-slate-900 dark:text-white">
                {transaction.paymentMethod}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-2 text-slate-500">
              <UserCheck className="h-4 w-4" />
              Added By
            </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {transaction.createdByName}
            </span>
          </div>

          {transaction.updatedByName &&
            transaction.updatedByName !== transaction.createdByName && (
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span className="text-slate-500">Last Updated By</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {transaction.updatedByName}
                </span>
              </div>
            )}

          {transaction.description && (
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500">Note</p>
              <p className="mt-1 text-slate-800 dark:text-slate-200">
                {transaction.description}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onEdit(transaction)}
            className="flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <Edit3 className="h-4 w-4" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(transaction)}
            className="flex items-center justify-center gap-2 rounded-full bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </div>
  );
}
