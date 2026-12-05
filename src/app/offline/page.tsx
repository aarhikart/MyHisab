"use client";

import React from "react";
import { WifiOff, RefreshCw } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F6F9F7] px-6 text-center dark:bg-[#0B110E]">
      <BrandLogo size="md" />
      <div className="mt-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-[#0B5D3E] dark:bg-emerald-950 dark:text-emerald-400">
        <WifiOff className="h-8 w-8" />
      </div>
      <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-white">
        You&apos;re Offline
      </h1>
      <p className="mt-2 max-w-xs text-sm text-slate-600 dark:text-slate-400">
        MyHisab requires an internet connection to sync your expenses and shared
        partner data with MongoDB Atlas.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0B5D3E] px-6 py-3 text-sm font-semibold text-white"
      >
        <RefreshCw className="h-4 w-4" />
        <span>Try Again</span>
      </button>
    </main>
  );
}
