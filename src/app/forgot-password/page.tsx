"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useToast } from "@/components/ToastProvider";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [step, setStep] = useState<"request" | "verify">("request");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to send verification code.");
        return;
      }
      setInfoMessage(data.message);
      if (data.devOtp) {
        setDevOtpHint(data.devOtp);
      }
      setStep("verify");
      showToast("Verification code sent");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to reset password.");
        return;
      }
      showToast("Password reset successfully!");
      router.push("/login");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F6F9F7] px-5 py-6 dark:bg-[#0B110E]">
      <div className="mx-auto max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-card dark:bg-[#131C18] dark:text-slate-200"
            aria-label="Back to login"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <BrandLogo size="sm" />
          <div className="w-10" />
        </div>

        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Reset Your Password
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          {step === "request"
            ? "Enter your registered email address to receive a 6-digit verification code."
            : "Enter the 6-digit code and choose a new password."}
        </p>

        {error && (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <p>{infoMessage}</p>
            {devOtpHint && (
              <p className="mt-1 text-xs font-semibold">
                Dev Mode Code (SMTP not configured): {devOtpHint}
              </p>
            )}
          </div>
        )}

        {step === "request" ? (
          <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Registered Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-base text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#131C18] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#094B33] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-5 w-5 animate-spin" />}
              <span>{loading ? "Sending Code..." : "Send Verification Code"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="otp"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                6-Digit Verification Code
              </label>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-center text-lg font-bold tracking-[0.35em] text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#131C18] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="newPassword"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                New Password
              </label>
              <input
                id="newPassword"
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-base text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#131C18] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#094B33] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-5 w-5 animate-spin" />}
              <span>{loading ? "Resetting..." : "Update Password"}</span>
            </button>

            <button
              type="button"
              onClick={() => setStep("request")}
              className="w-full py-2 text-center text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400"
            >
              Use a different email or resend code
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
