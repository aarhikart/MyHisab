"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BellRing,
  Check,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FolderKanban,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { usePwa } from "@/components/PwaManager";
import { useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";
import { CATEGORY_COLOR_OPTIONS, CATEGORY_ICON_OPTIONS } from "@/lib/constants";
import { getMonthKey } from "@/lib/format";
import {
  CategoryDTO,
  PartnerInvitationDTO,
  PartnerMemberDTO,
  UserProfileDTO,
} from "@/types";

type ActiveSheet =
  | null
  | "personal"
  | "partner"
  | "categories"
  | "password"
  | "export"
  | "detection"
  | "install";

interface PartnerState {
  household: { id: string; name: string; ownerId: string; isShared: boolean };
  role: "owner" | "partner";
  members: PartnerMemberDTO[];
  outgoingInvitations: PartnerInvitationDTO[];
  incomingInvitations: PartnerInvitationDTO[];
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const { isInstalled, canPromptInstall, platform, triggerInstallPrompt } =
    usePwa();

  const [user, setUser] = useState<UserProfileDTO | null>(null);
  const [partner, setPartner] = useState<PartnerState | null>(null);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);

  // Personal Info form
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Change Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Partner form
  const [inviteIdentifier, setInviteIdentifier] = useState("");
  const [inviting, setInviting] = useState(false);
  const [removeMemberTarget, setRemoveMemberTarget] =
    useState<PartnerMemberDTO | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [partnerBusy, setPartnerBusy] = useState(false);

  // Category form
  const [editingCat, setEditingCat] = useState<CategoryDTO | null>(null);
  const [catName, setCatName] = useState("");
  const [catIcon, setCatIcon] = useState("circle-ellipsis");
  const [catColor, setCatColor] = useState("#0F704C");
  const [savingCat, setSavingCat] = useState(false);
  const [deleteCatTarget, setDeleteCatTarget] = useState<CategoryDTO | null>(
    null
  );
  const [deletingCat, setDeletingCat] = useState(false);

  // Export state
  const [exportMonth, setExportMonth] = useState(getMonthKey());
  const [exportAllTime, setExportAllTime] = useState(false);
  const [exportType, setExportType] = useState<"all" | "expenses" | "income">(
    "all"
  );

  // Payment Auto-Detect webhook token
  const [webhookToken, setWebhookToken] = useState("");
  const [tokenBusy, setTokenBusy] = useState(false);

  // Logout
  const [loggingOut, setLoggingOut] = useState(false);

  const loadProfileData = useCallback(async () => {
    try {
      const [meRes, partnerRes, catRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/partner", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);

      if (meRes.ok) {
        const meJson = await meRes.json();
        setUser(meJson.user);
        setEditName(meJson.user.name);
        setEditPhone(meJson.user.phone);
        setEditEmail(meJson.user.email);
      }
      if (partnerRes.ok) {
        const pJson: PartnerState = await partnerRes.json();
        setPartner(pJson);
      }
      if (catRes.ok) {
        const cJson = await catRes.json();
        setCategories(cJson.categories || []);
      }
    } catch {
      showToast("Failed to load profile", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "partner") setActiveSheet("partner");
    else if (tab === "categories") setActiveSheet("categories");
    else if (tab === "export") setActiveSheet("export");
    else if (tab === "detection") setActiveSheet("detection");
    else if (tab === "install") setActiveSheet("install");
  }, [searchParams]);

  useEffect(() => {
    if (activeSheet === "detection" && !webhookToken) {
      fetch("/api/detected-transactions/token", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.webhookToken) setWebhookToken(d.webhookToken);
        })
        .catch(() => {});
    }
  }, [activeSheet, webhookToken]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          email: editEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not update profile", "error");
        return;
      }
      showToast("Profile updated");
      setActiveSheet(null);
      loadProfileData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Password update failed", "error");
        return;
      }
      showToast("Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
      setActiveSheet(null);
    } catch {
      showToast("Network error", "error");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleInvitePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await fetch("/api/partner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: inviteIdentifier }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to send invitation", "error");
        return;
      }
      showToast(json.message || "Invitation sent");
      setInviteIdentifier("");
      loadProfileData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setInviting(false);
    }
  };

  const handleInvitationAction = async (
    invitationId: string,
    action: "accept" | "reject" | "cancel"
  ) => {
    setPartnerBusy(true);
    try {
      const res = await fetch("/api/partner", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId, action }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Action failed", "error");
        return;
      }
      showToast(json.message || "Updated");
      loadProfileData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setPartnerBusy(false);
    }
  };

  const handleRemovePartner = async () => {
    if (!removeMemberTarget) return;
    setPartnerBusy(true);
    try {
      const res = await fetch(
        `/api/partner?memberId=${removeMemberTarget.userId}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to remove partner", "error");
        return;
      }
      showToast("Partner access removed");
      setRemoveMemberTarget(null);
      loadProfileData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setPartnerBusy(false);
    }
  };

  const handleLeaveShared = async () => {
    setPartnerBusy(true);
    try {
      const res = await fetch("/api/partner", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to leave shared account", "error");
        return;
      }
      showToast(json.message || "Left shared account");
      setLeaveConfirmOpen(false);
      loadProfileData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setPartnerBusy(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const url = editingCat
        ? `/api/categories/${editingCat.id}`
        : "/api/categories";
      const res = await fetch(url, {
        method: editingCat ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName, icon: catIcon, color: catColor }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to save category", "error");
        return;
      }
      showToast(editingCat ? "Category updated" : "Category created");
      setEditingCat(null);
      setCatName("");
      setCatIcon("circle-ellipsis");
      setCatColor("#0F704C");
      loadProfileData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCatTarget) return;
    setDeletingCat(true);
    try {
      const res = await fetch(`/api/categories/${deleteCatTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Cannot delete category", "error");
        return;
      }
      showToast("Category deleted");
      setDeleteCatTarget(null);
      loadProfileData();
    } catch {
      showToast("Network error", "error");
    } finally {
      setDeletingCat(false);
    }
  };

  const handleExport = (format: "csv" | "xlsx") => {
    const params = new URLSearchParams({
      format,
      type: exportType,
      month: exportAllTime ? "all" : exportMonth,
    });
    window.location.href = `/api/export?${params.toString()}`;
    showToast(`Downloading ${format.toUpperCase()} report...`);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      showToast("Logout failed", "error");
      setLoggingOut(false);
    }
  };

  if (loading || !user) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0B5D3E]" />
        </div>
      </AppShell>
    );
  }

  const otherMembers =
    partner?.members.filter((m) => m.userId !== user.id) || [];
  const pendingIncoming = partner?.incomingInvitations || [];

  return (
    <AppShell>
      {/* Profile Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0B5D3E] text-lg font-bold text-white shadow-sm">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-slate-900 dark:text-white">
              {user.name}
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {user.email} · {user.phone}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-card transition hover:bg-slate-50 dark:bg-[#131C18] dark:text-slate-200"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>
      </header>

      {/* Household / Partner Highlight Card matching reference */}
      <section className="mt-5 rounded-[24px] bg-gradient-to-br from-[#0A5337] via-[#0E6B47] to-[#168459] p-5 text-white shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-100">
              Household Account
            </p>
            <p className="mt-0.5 text-lg font-bold">
              {partner?.household.isShared
                ? `Shared (${partner.members.length} Members)`
                : "Personal Account"}
            </p>
            <p className="mt-1 text-xs text-emerald-50/90">
              {partner?.household.isShared
                ? `Managing together with ${otherMembers.map((m) => m.name).join(", ")}`
                : "Invite your partner to manage expenses together."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet("partner")}
            className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-4 border-emerald-300/60 bg-white/10 text-xs font-bold"
          >
            <Users className="h-5 w-5" />
          </button>
        </div>
      </section>

      {/* Settings Menu List matching reference */}
      <section className="mt-5 overflow-hidden rounded-[24px] bg-white shadow-card dark:bg-[#131C18]">
        <MenuRow
          icon={User}
          label="Personal Information"
          onClick={() => setActiveSheet("personal")}
        />
        <MenuRow
          icon={Users}
          label="Partner Access"
          badge={
            pendingIncoming.length > 0
              ? `${pendingIncoming.length} Invite`
              : partner?.household.isShared
                ? "Shared"
                : undefined
          }
          onClick={() => setActiveSheet("partner")}
        />
        <MenuRow
          icon={FolderKanban}
          label="Expense Categories"
          badge={`${categories.length}`}
          onClick={() => setActiveSheet("categories")}
        />
        <MenuRow
          icon={Lock}
          label="Security & Password"
          onClick={() => setActiveSheet("password")}
        />
        <MenuRow
          icon={FileSpreadsheet}
          label="Export CSV & Excel Reports"
          onClick={() => setActiveSheet("export")}
        />
        <MenuRow
          icon={BellRing}
          label="UPI & Bank Payment Detection"
          onClick={() => setActiveSheet("detection")}
        />
        <MenuRow
          icon={Smartphone}
          label="Install App"
          badge={isInstalled ? "Installed" : undefined}
          onClick={() => setActiveSheet("install")}
        />
        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between px-4 py-4 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2F6F4] text-[#0B5D3E] dark:bg-slate-800 dark:text-emerald-400">
              {theme === "dark" ? (
                <Moon className="h-[18px] w-[18px]" />
              ) : (
                <Sun className="h-[18px] w-[18px]" />
              )}
            </span>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Dark Mode
            </span>
          </div>
          <span
            className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 transition ${
              theme === "dark" ? "bg-[#0B5D3E]" : "bg-slate-200"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-white shadow-sm transition ${
                theme === "dark" ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </span>
        </button>
      </section>

      {/* Log Out Pill Button matching reference */}
      <button
        type="button"
        disabled={loggingOut}
        onClick={handleLogout}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#E9F5EE] py-3.5 text-sm font-semibold text-[#0B5D3E] transition hover:bg-[#DCF0E4] disabled:opacity-60 dark:bg-[#14261E] dark:text-emerald-400"
      >
        {loggingOut ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <LogOut className="h-4 w-4" />
        )}
        <span>{loggingOut ? "Logging Out..." : "Log Out"}</span>
      </button>

      {/* PERSONAL INFO MODAL */}
      {activeSheet === "personal" && (
        <SheetWrapper
          title="Personal Information"
          onClose={() => setActiveSheet(null)}
        >
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Full Name
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Email Address
              </label>
              <input
                type="email"
                required
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] py-3.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Save Profile</span>
            </button>
          </form>
        </SheetWrapper>
      )}

      {/* PARTNER ACCESS MODAL */}
      {activeSheet === "partner" && partner && (
        <SheetWrapper
          title="Partner Access"
          onClose={() => setActiveSheet(null)}
        >
          <div className="space-y-5">
            {/* Incoming invitations for this user */}
            {partner.incomingInvitations.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-amber-600">
                  Incoming Invitations
                </h3>
                {partner.incomingInvitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900 dark:bg-amber-950/30"
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {inv.ownerName} invited you to {inv.householdName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {inv.ownerEmail}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={partnerBusy}
                        onClick={() => handleInvitationAction(inv.id, "accept")}
                        className="rounded-full bg-[#0B5D3E] py-2 text-xs font-semibold text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={partnerBusy}
                        onClick={() => handleInvitationAction(inv.id, "reject")}
                        className="rounded-full border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Current Household Members */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Household Members ({partner.members.length})
              </h3>
              <div className="space-y-2">
                {partner.members.map((m) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between rounded-2xl bg-[#F6F9F7] p-3.5 dark:bg-[#0D1511]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {m.name}
                          {m.userId === user.id ? " (You)" : ""}
                        </p>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B5D3E] dark:bg-emerald-950 dark:text-emerald-400">
                          {m.role}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {m.email} · {m.phone}
                      </p>
                    </div>

                    {partner.role === "owner" && m.userId !== user.id && (
                      <button
                        type="button"
                        onClick={() => setRemoveMemberTarget(m)}
                        className="ml-2 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {partner.role === "partner" && (
                <button
                  type="button"
                  onClick={() => setLeaveConfirmOpen(true)}
                  className="mt-3 w-full rounded-full border border-rose-200 py-2.5 text-xs font-semibold text-rose-600 dark:border-rose-900 dark:text-rose-400"
                >
                  Leave Shared Account
                </button>
              )}
            </div>

            {/* Owner Invite Form */}
            {partner.role === "owner" && (
              <form onSubmit={handleInvitePartner} className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Invite Partner
                </h3>
                <p className="text-xs text-slate-500">
                  Enter your partner&apos;s registered MyHisab email or phone
                  number. Both accounts keep their own login and share the same
                  expenses, income, and budget.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={inviteIdentifier}
                    onChange={(e) => setInviteIdentifier(e.target.value)}
                    placeholder="Partner email or 10-digit phone"
                    className="flex-1 rounded-2xl border border-slate-200 bg-[#F8FAF9] px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={inviting}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0B5D3E] px-4 py-3 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {inviting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    <span>Invite</span>
                  </button>
                </div>
              </form>
            )}

            {/* Outgoing Pending Invitations */}
            {partner.role === "owner" &&
              partner.outgoingInvitations.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Pending Sent Invitations
                  </h3>
                  <div className="space-y-2">
                    {partner.outgoingInvitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {inv.inviteeName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {inv.inviteeEmail} · Pending acceptance
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={partnerBusy}
                          onClick={() =>
                            handleInvitationAction(inv.id, "cancel")
                          }
                          className="ml-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        </SheetWrapper>
      )}

      {/* CATEGORIES MODAL */}
      {activeSheet === "categories" && (
        <SheetWrapper
          title="Expense Categories"
          onClose={() => {
            setActiveSheet(null);
            setEditingCat(null);
            setCatName("");
          }}
        >
          <div className="space-y-5">
            <form
              onSubmit={handleSaveCategory}
              className="space-y-3 rounded-2xl bg-[#F6F9F7] p-4 dark:bg-[#0D1511]"
            >
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                {editingCat ? "Edit Category" : "Create Custom Category"}
              </p>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name (e.g. Subscriptions)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#131C18] dark:text-white"
              />

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-slate-500">
                  Icon
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCatIcon(opt.id)}
                      className={`rounded-xl p-1.5 transition ${
                        catIcon === opt.id
                          ? "ring-2 ring-[#0B5D3E]"
                          : "opacity-70 hover:opacity-100"
                      }`}
                      title={opt.label}
                    >
                      <CategoryIcon icon={opt.id} color={catColor} size="sm" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-slate-500">
                  Color
                </p>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLOR_OPTIONS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setCatColor(col)}
                      className={`h-7 w-7 rounded-full transition ${
                        catColor === col
                          ? "scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white"
                          : ""
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={`Select color ${col}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingCat}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B5D3E] py-2.5 text-xs font-semibold text-white"
                >
                  {savingCat ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>
                    {editingCat ? "Update Category" : "Add Category"}
                  </span>
                </button>
                {editingCat && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCat(null);
                      setCatName("");
                    }}
                    className="rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 p-2.5 dark:border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <CategoryIcon icon={cat.icon} color={cat.color} size="sm" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {cat.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {cat.isDefault ? "Default" : "Custom"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCat(cat);
                        setCatName(cat.name);
                        setCatIcon(cat.icon);
                        setCatColor(cat.color);
                      }}
                      className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {!cat.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDeleteCatTarget(cat)}
                        className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SheetWrapper>
      )}

      {/* SECURITY & PASSWORD MODAL */}
      {activeSheet === "password" && (
        <SheetWrapper
          title="Change Password"
          onClose={() => setActiveSheet(null)}
        >
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                New Password (min 6 characters)
              </label>
              <input
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#0B5D3E] dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] py-3.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Update Password</span>
            </button>
          </form>
        </SheetWrapper>
      )}

      {/* EXPORT & REPORTS MODAL */}
      {activeSheet === "export" && (
        <SheetWrapper
          title="Export Monthly Reports"
          onClose={() => setActiveSheet(null)}
        >
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                Report Scope
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExportAllTime(false)}
                  className={`rounded-2xl border py-2.5 text-xs font-semibold ${
                    !exportAllTime
                      ? "border-[#0B5D3E] bg-[#EEF8F3] text-[#0B5D3E] dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  Specific Month
                </button>
                <button
                  type="button"
                  onClick={() => setExportAllTime(true)}
                  className={`rounded-2xl border py-2.5 text-xs font-semibold ${
                    exportAllTime
                      ? "border-[#0B5D3E] bg-[#EEF8F3] text-[#0B5D3E] dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  All Time
                </button>
              </div>
            </div>

            {!exportAllTime && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Select Month
                </label>
                <input
                  type="month"
                  value={exportMonth}
                  onChange={(e) =>
                    e.target.value && setExportMonth(e.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF9] px-4 py-2.5 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-[#0D1511] dark:text-white"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                Include
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "all", label: "All" },
                    { key: "expenses", label: "Expenses" },
                    { key: "income", label: "Income" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setExportType(item.key)}
                    className={`rounded-full py-2 text-xs font-semibold ${
                      exportType === item.key
                        ? "bg-[#0B5D3E] text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleExport("csv")}
                className="flex items-center justify-center gap-2 rounded-full border border-[#0B5D3E] py-3 text-xs font-semibold text-[#0B5D3E] dark:border-emerald-500 dark:text-emerald-400"
              >
                <Download className="h-4 w-4" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleExport("xlsx")}
                className="flex items-center justify-center gap-2 rounded-full bg-[#0B5D3E] py-3 text-xs font-semibold text-white"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Download Excel</span>
              </button>
            </div>
          </div>
        </SheetWrapper>
      )}

      {/* UPI & BANK PAYMENT DETECTION MODAL */}
      {activeSheet === "detection" && (
        <SheetWrapper
          title="UPI & Bank Payment Detection"
          onClose={() => setActiveSheet(null)}
        >
          <div className="space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <div className="rounded-2xl bg-[#EEF8F3] p-3.5 text-[#0B5D3E] dark:bg-emerald-950/40 dark:text-emerald-200">
              <p className="font-bold">How Platform Detection Works</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>
                  <strong>Web / PWA Browsers:</strong> Browsers cannot read SMS
                  or other apps&apos; notifications directly. Use{" "}
                  <strong>Scan Alert</strong> on Home or Android&apos;s{" "}
                  <strong>Share to MyHisab</strong> menu.
                </li>
                <li>
                  <strong>iPhone (iOS):</strong> iOS blocks apps from reading
                  SMS/notifications. Use{" "}
                  <strong>Apple Shortcuts Automation</strong> (below) to send
                  bank SMS or Transaction alerts automatically to your private
                  webhook.
                </li>
                <li>
                  <strong>Android (Capacitor APK):</strong> Supports background
                  UPI &amp; bank notification detection via Android{" "}
                  <strong>Notification Access</strong> (included in{" "}
                  <code>android-bridge/</code>).
                </li>
              </ul>
            </div>

            <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Private Webhook Endpoint
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={
                    typeof window !== "undefined"
                      ? `${window.location.origin}/api/detected-transactions/webhook`
                      : "/api/detected-transactions/webhook"
                  }
                  className="flex-1 truncate rounded-xl bg-[#F8FAF9] px-3 py-2 font-mono text-[11px] text-slate-800 outline-none dark:bg-[#0D1511] dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/api/detected-transactions/webhook`;
                    navigator.clipboard?.writeText(url);
                    showToast("Webhook URL copied");
                  }}
                  className="rounded-xl bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  aria-label="Copy webhook URL"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <p className="font-bold text-slate-900 dark:text-white">
                  Bearer Token
                </p>
                <button
                  type="button"
                  disabled={tokenBusy}
                  onClick={async () => {
                    setTokenBusy(true);
                    try {
                      const res = await fetch(
                        "/api/detected-transactions/token",
                        { method: "POST" }
                      );
                      const d = await res.json();
                      if (res.ok && d.webhookToken) {
                        setWebhookToken(d.webhookToken);
                        showToast("New token generated");
                      }
                    } finally {
                      setTokenBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B5D3E] dark:text-emerald-400"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Regenerate</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={webhookToken || "Loading token..."}
                  className="flex-1 truncate rounded-xl bg-[#F8FAF9] px-3 py-2 font-mono text-[11px] text-slate-800 outline-none dark:bg-[#0D1511] dark:text-slate-200"
                />
                <button
                  type="button"
                  disabled={!webhookToken}
                  onClick={() => {
                    navigator.clipboard?.writeText(webhookToken);
                    showToast("Token copied");
                  }}
                  className="rounded-xl bg-slate-100 p-2 text-slate-700 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200"
                  aria-label="Copy token"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F6F9F7] p-3.5 dark:bg-[#0D1511]">
              <p className="font-bold text-slate-900 dark:text-white">
                iPhone Shortcuts Setup
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>
                  Open Apple <strong>Shortcuts</strong> -&gt;{" "}
                  <strong>Automation</strong> -&gt; <strong>+</strong>.
                </li>
                <li>
                  Choose <strong>Message</strong> (e.g. sender or contains
                  &ldquo;debited&rdquo; / &ldquo;UPI&rdquo;) or{" "}
                  <strong>Transaction</strong> -&gt;{" "}
                  <strong>Run Immediately</strong>.
                </li>
                <li>
                  Add action <strong>Get Contents of URL</strong> (Method:{" "}
                  <code>POST</code>), Header{" "}
                  <code>Authorization: Bearer &lt;token&gt;</code>, JSON body{" "}
                  <code>{`{"text": "<Shortcut Input>", "sourceLabel": "iPhone Shortcut"}`}</code>
                  .
                </li>
              </ol>
            </div>

            <button
              type="button"
              disabled={!webhookToken || tokenBusy}
              onClick={async () => {
                setTokenBusy(true);
                try {
                  const res = await fetch("/api/detected-transactions/webhook", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      Authorization: `Bearer ${webhookToken}`,
                    },
                    body: JSON.stringify({
                      text: `Paid Rs.299.00 to Swiggy via UPI Ref No ${Date.now().toString().slice(-10)}`,
                      sourceType: "ios_shortcut",
                      sourceLabel: "Test Payment Alert",
                    }),
                  });
                  if (res.ok) {
                    showToast(
                      "Sample payment detected! Check Suggested Expenses on Home."
                    );
                    setActiveSheet(null);
                    router.push("/dashboard");
                  } else {
                    showToast("Failed to create test suggestion", "error");
                  }
                } finally {
                  setTokenBusy(false);
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] py-3 text-xs font-semibold text-white disabled:opacity-60"
            >
              <span>Test Payment Detection</span>
            </button>
          </div>
        </SheetWrapper>
      )}

      {/* INSTALL APP (PWA) MODAL */}
      {activeSheet === "install" && (
        <SheetWrapper
          title="Install MyHisab App"
          onClose={() => setActiveSheet(null)}
        >
          <div className="space-y-4">
            {isInstalled ? (
              <div className="rounded-2xl bg-[#EEF8F3] p-5 text-center dark:bg-emerald-950/40">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0B5D3E] text-white">
                  <Check className="h-6 w-6" />
                </div>
                <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  Already Installed
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  MyHisab is running in standalone app mode on this device.
                </p>
              </div>
            ) : canPromptInstall ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#F6F9F7] p-4 text-sm text-slate-700 dark:bg-[#0D1511] dark:text-slate-300">
                  Install MyHisab on your device home screen for fast,
                  app-like one-tap access.
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const outcome = await triggerInstallPrompt();
                    if (outcome === "accepted") {
                      showToast("MyHisab installed!");
                      setActiveSheet(null);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0B5D3E] py-3.5 text-sm font-semibold text-white"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Install MyHisab Now</span>
                </button>
              </div>
            ) : platform === "ios" ? (
              <div className="space-y-3 rounded-2xl bg-[#F6F9F7] p-4 text-sm dark:bg-[#0D1511]">
                <p className="font-bold text-slate-900 dark:text-white">
                  Install on iPhone / iPad (Safari)
                </p>
                <ol className="space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B5D3E] text-[10px] font-bold text-white">
                      1
                    </span>
                    <span>
                      Open MyHisab in <strong>Safari</strong>.
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B5D3E] text-[10px] font-bold text-white">
                      2
                    </span>
                    <span className="inline-flex items-center gap-1">
                      Tap the <strong>Share</strong> icon{" "}
                      <Share2 className="inline h-3.5 w-3.5 text-[#0B5D3E]" />{" "}
                      at the bottom of Safari.
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B5D3E] text-[10px] font-bold text-white">
                      3
                    </span>
                    <span>
                      Scroll down and tap{" "}
                      <strong>&ldquo;Add to Home Screen&rdquo;</strong>, then
                      tap <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl bg-[#F6F9F7] p-4 text-sm dark:bg-[#0D1511]">
                <p className="font-bold text-slate-900 dark:text-white">
                  {platform === "android"
                    ? "Install on Android"
                    : "Install on Desktop"}
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {platform === "android"
                    ? 'Open the browser menu (⋮) in Chrome and select "Install app" or "Add to Home screen".'
                    : 'Click the Install icon in the right side of Chrome or Edge address bar, or open browser menu -> "Install MyHisab".'}
                </p>
                <div className="flex items-center gap-2 rounded-xl bg-white p-3 text-xs text-slate-600 dark:bg-[#131C18] dark:text-slate-300">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0B5D3E]" />
                  <span>
                    Note: Browser install prompts appear automatically over
                    HTTPS (or localhost).
                  </span>
                </div>
              </div>
            )}
          </div>
        </SheetWrapper>
      )}

      <ConfirmDialog
        open={Boolean(removeMemberTarget)}
        title="Remove Partner Access?"
        message={`Remove ${removeMemberTarget?.name} from your shared household? They will return to their personal account and lose access to shared records.`}
        confirmLabel="Remove"
        loading={partnerBusy}
        onCancel={() => setRemoveMemberTarget(null)}
        onConfirm={handleRemovePartner}
      />

      <ConfirmDialog
        open={leaveConfirmOpen}
        title="Leave Shared Account?"
        message="Are you sure you want to leave this shared household and return to your personal account?"
        confirmLabel="Leave"
        loading={partnerBusy}
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={handleLeaveShared}
      />

      <ConfirmDialog
        open={Boolean(deleteCatTarget)}
        title="Delete Custom Category?"
        message={`Delete "${deleteCatTarget?.name}"? Any existing expenses in this category will be moved to "Other".`}
        loading={deletingCat}
        onCancel={() => setDeleteCatTarget(null)}
        onConfirm={handleDeleteCategory}
      />
    </AppShell>
  );
}

function MenuRow({
  icon: Icon,
  label,
  badge,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  badge?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between border-b border-slate-100 px-4 py-4 text-left transition hover:bg-slate-50 dark:border-slate-800/80 dark:hover:bg-slate-800/40"
    >
      <div className="flex items-center gap-3.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2F6F4] text-[#0B5D3E] dark:bg-slate-800 dark:text-emerald-400">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {label}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {badge && (
          <span className="rounded-full bg-[#EEF8F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B5D3E] dark:bg-emerald-950 dark:text-emerald-400">
            {badge}
          </span>
        )}
        <ChevronRight className="h-4 w-4 text-slate-400" />
      </div>
    </button>
  );
}

function SheetWrapper({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white p-6 pb-8 shadow-xl dark:bg-[#131C18] sm:rounded-[28px]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex min-h-[60vh] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#0B5D3E]" />
          </div>
        </AppShell>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
