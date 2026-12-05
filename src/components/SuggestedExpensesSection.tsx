"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardPaste,
  Loader2,
  Plus,
  Settings2,
  Smartphone,
  X,
} from "lucide-react";
import { formatDateGroupLabel, formatINR } from "@/lib/format";
import { DetectedTransactionDTO } from "@/types";
import { useToast } from "./ToastProvider";

interface CapacitorWindow extends Window {
  Capacitor?: {
    Plugins?: {
      TransactionListener?: {
        getPendingNotifications?: () => Promise<{
          items?: Array<{
            text: string;
            sourceLabel?: string;
            timestamp?: number;
          }>;
        }>;
        clearPendingNotifications?: () => Promise<void>;
      };
    };
  };
}

export function SuggestedExpensesSection({
  items,
  onAddExpense,
  onRefresh,
}: {
  items: DetectedTransactionDTO[];
  onAddExpense: (item: DetectedTransactionDTO) => void;
  onRefresh: () => void;
}) {
  const { showToast } = useToast();
  const [scanOpen, setScanOpen] = useState(false);
  const [alertText, setAlertText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [dismissingId, setDismissingId] = useState<string | null>(null);

  const submitAlertText = useCallback(
    async (
      text: string,
      sourceType: "share_target" | "manual_parse" | "android_notification",
      sourceLabel: string,
      timestamp?: number
    ) => {
      const res = await fetch("/api/detected-transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          sourceType,
          sourceLabel,
          timestamp,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not detect a debit payment");
      }
      return json;
    },
    []
  );

  // Handle PWA Share Target (?shared_text=... or ?text=...) & Capacitor Android bridge on mount
  useEffect(() => {
    const runStartupSync = async () => {
      const url = new URL(window.location.href);
      const sharedText =
        url.searchParams.get("shared_text") ||
        url.searchParams.get("text") ||
        url.searchParams.get("title");

      if (sharedText && sharedText.trim().length > 3) {
        url.searchParams.delete("shared_text");
        url.searchParams.delete("text");
        url.searchParams.delete("title");
        window.history.replaceState({}, "", url.pathname + url.search);
        try {
          const result = await submitAlertText(
            sharedText,
            "share_target",
            "Shared Payment Alert"
          );
          if (result.duplicate) {
            showToast("Payment was already detected");
          } else {
            showToast("Payment detected! Review in Suggested Expenses");
          }
          onRefresh();
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : "No payment detected",
            "error"
          );
        }
      }

      // Capacitor Android NotificationListener bridge if running inside Android APK
      const capWin = window as CapacitorWindow;
      const plugin = capWin.Capacitor?.Plugins?.TransactionListener;
      if (plugin?.getPendingNotifications) {
        try {
          const pending = await plugin.getPendingNotifications();
          const list = pending?.items || [];
          if (list.length > 0) {
            let addedAny = false;
            for (const entry of list) {
              if (!entry?.text) continue;
              try {
                await submitAlertText(
                  entry.text,
                  "android_notification",
                  entry.sourceLabel || "Android Notification",
                  entry.timestamp
                );
                addedAny = true;
              } catch {
                // Ignore non-debit notifications
              }
            }
            if (plugin.clearPendingNotifications) {
              await plugin.clearPendingNotifications();
            }
            if (addedAny) {
              onRefresh();
            }
          }
        } catch {
          // Ignore if plugin unavailable
        }
      }
    };

    runStartupSync();
  }, [onRefresh, showToast, submitAlertText]);

  const handleDismiss = async (id: string) => {
    setDismissingId(id);
    try {
      const res = await fetch(`/api/detected-transactions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "dismissed" }),
      });
      if (!res.ok) {
        showToast("Could not dismiss suggestion", "error");
        return;
      }
      onRefresh();
    } catch {
      showToast("Network error", "error");
    } finally {
      setDismissingId(null);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        showToast("Clipboard is empty", "error");
        return;
      }
      setAlertText(clip);
    } catch {
      showToast("Please paste the message manually below", "error");
    }
  };

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await submitAlertText(
        alertText,
        "manual_parse",
        "Payment Alert"
      );
      if (result.duplicate) {
        showToast("This payment was already detected");
      } else {
        showToast("Payment detected! Tap Add Expense to review & save");
      }
      setAlertText("");
      setScanOpen(false);
      onRefresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Unable to detect payment",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Suggested Expenses Section */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Suggested Expenses
            </h2>
            {items.length > 0 && (
              <span className="rounded-full bg-[#EEF8F3] px-2 py-0.5 text-[11px] font-bold text-[#0B5D3E] dark:bg-emerald-950 dark:text-emerald-400">
                {items.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScanOpen(true)}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#0B5D3E] shadow-card transition hover:bg-slate-50 dark:bg-[#131C18] dark:text-emerald-400"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Scan Alert</span>
            </button>
            <Link
              href="/profile?tab=detection"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-500 shadow-card hover:text-[#0B5D3E] dark:bg-[#131C18] dark:text-slate-400"
              aria-label="Payment detection settings"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-xs text-slate-500 shadow-card dark:bg-[#131C18] dark:text-slate-400">
            <span className="leading-relaxed">
              No pending UPI or bank payment alerts.{" "}
              <Link
                href="/profile?tab=detection"
                className="font-semibold text-[#0B5D3E] underline dark:text-emerald-400"
              >
                Enable auto-detect
              </Link>{" "}
              or tap Scan Alert.
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-card dark:border-emerald-950 dark:bg-[#131C18]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF8F3] text-[#0B5D3E] dark:bg-emerald-950/60 dark:text-emerald-400">
                      <Smartphone className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.merchantOrPayee}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {formatDateGroupLabel(item.date)} · {item.paymentMethod}
                        {item.referenceId ? ` · Ref ${item.referenceId}` : ""}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Via {item.sourceLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatINR(item.amount)}
                    </span>
                    <button
                      type="button"
                      disabled={dismissingId === item.id}
                      onClick={() => handleDismiss(item.id)}
                      className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                      aria-label={`Dismiss ${item.merchantOrPayee}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onAddExpense(item)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0B5D3E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#094B33] active:scale-[0.98]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Expense</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Paste / Scan UPI or Bank SMS Sheet */}
      {scanOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-[28px] bg-white p-5 pb-7 shadow-xl dark:bg-[#131C18] sm:rounded-[28px] sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Detect UPI / Bank Payment
              </h3>
              <button
                type="button"
                onClick={() => setScanOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Paste a UPI or bank debit SMS/notification below to extract the
              amount, date, and payee as a suggested expense.
            </p>

            <form onSubmit={handleScanSubmit} className="mt-4 space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF8F3] px-3 py-1.5 text-xs font-semibold text-[#0B5D3E] dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Paste from Clipboard</span>
                </button>
              </div>

              <textarea
                rows={4}
                required
                value={alertText}
                onChange={(e) => setAlertText(e.target.value)}
                placeholder="e.g. Paid Rs.450.00 to BigBasket via UPI Ref No 412345678901"
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] p-3.5 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] py-3.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Detect Payment</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
