"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart2,
  Home,
  PieChart,
  ReceiptText,
  User,
  WifiOff,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { usePwa } from "./PwaManager";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/analytics", label: "Analytics", icon: BarChart2 },
  { href: "/transactions", label: "History", icon: ReceiptText },
  { href: "/budget", label: "Budget", icon: PieChart },
  { href: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isOnline } = usePwa();

  return (
    <div className="min-h-screen bg-[#F6F9F7] dark:bg-[#0B110E] md:flex">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-200/80 md:bg-white md:px-4 md:py-6 dark:md:border-slate-800 dark:md:bg-[#111915]">
        <div className="px-2">
          <BrandLogo size="md" />
        </div>

        <nav className="mt-8 flex-1 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? "bg-[#EEF8F3] text-[#0B5D3E] dark:bg-emerald-950/60 dark:text-emerald-400"
                    : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/60"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="rounded-2xl bg-[#EEF8F3] p-4 text-xs text-slate-600 dark:bg-emerald-950/30 dark:text-slate-300">
          <p className="font-semibold text-[#0B5D3E] dark:text-emerald-400">
            MyHisab Household
          </p>
          <p className="mt-1 leading-relaxed">
            Your expenses, income, and partner sync are backed up in MongoDB Atlas.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-w-0 flex-1 overflow-x-hidden pb-24 md:pb-8">
        {!isOnline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-xs font-semibold text-white">
            <WifiOff className="h-3.5 w-3.5" />
            <span>You are offline. Changes require an internet connection.</span>
          </div>
        )}
        <div className="mx-auto w-full max-w-2xl px-4 pt-4 sm:px-6 sm:pt-6">
          {children}
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Primary Navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-100 bg-white/95 backdrop-blur-md shadow-nav dark:border-slate-800 dark:bg-[#111915]/95 md:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around px-2 pt-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-w-[56px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium transition ${
                  active
                    ? "font-semibold text-[#0B5D3E] dark:text-emerald-400"
                    : "text-slate-400 hover:text-slate-600 dark:text-slate-500"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.3]" : ""}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
