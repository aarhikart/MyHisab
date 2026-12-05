import { ObjectId } from "mongodb";
import { DEFAULT_EXPENSE_CATEGORIES } from "./constants";
import { Collections, HouseholdDoc, UserDoc } from "./db";
import { getMonthKey } from "./format";
import {
  AnalyticsBarPoint,
  BudgetSummaryDTO,
  CategoryBreakdownItem,
  CategoryDTO,
  DashboardDataDTO,
  PartnerMemberDTO,
  UnifiedTransaction,
  UserProfileDTO,
} from "@/types";

export async function seedDefaultCategoriesForHousehold(
  collections: Collections,
  householdId: ObjectId,
  userId: ObjectId,
  userName: string
) {
  const existingCount = await collections.categories.countDocuments({ householdId });
  if (existingCount > 0) return;

  const now = new Date();
  await collections.categories.insertMany(
    DEFAULT_EXPENSE_CATEGORIES.map((cat) => ({
      _id: new ObjectId(),
      householdId,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      isDefault: true,
      createdBy: userId,
      createdByName: userName,
      createdAt: now,
      updatedAt: now,
    }))
  );
}

export function toUserProfileDTO(
  user: UserDoc,
  household: HouseholdDoc
): UserProfileDTO {
  const member = household.members.find((m) => m.userId.equals(user._id));
  return {
    id: user._id.toHexString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    activeHouseholdId: user.activeHouseholdId.toHexString(),
    personalHouseholdId: user.personalHouseholdId.toHexString(),
    role: member?.role === "owner" ? "owner" : "partner",
    isSharedAccount: household.members.length > 1,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getHouseholdMembersDTO(
  collections: Collections,
  household: HouseholdDoc
): Promise<PartnerMemberDTO[]> {
  const memberIds = household.members.map((m) => m.userId);
  const memberUsers = await collections.users
    .find({ _id: { $in: memberIds } })
    .toArray();
  const userMap = new Map(memberUsers.map((u) => [u._id.toHexString(), u]));

  return household.members
    .map((m) => {
      const u = userMap.get(m.userId.toHexString());
      if (!u) return null;
      return {
        userId: u._id.toHexString(),
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: m.role,
        joinedAt: m.joinedAt.toISOString(),
      };
    })
    .filter((item): item is PartnerMemberDTO => item !== null);
}

export async function resolveMonthlyBudgetLimit(
  collections: Collections,
  household: HouseholdDoc,
  monthKey: string
): Promise<number> {
  const specific = await collections.budgets.findOne({
    householdId: household._id,
    monthKey,
  });
  if (specific) return specific.monthlyLimit;
  return household.defaultMonthlyBudget || 0;
}

export function buildBudgetSummary(
  monthKey: string,
  monthlyLimit: number,
  spent: number
): BudgetSummaryDTO {
  if (monthlyLimit <= 0) {
    return {
      monthKey,
      monthlyLimit: 0,
      spent,
      remaining: 0,
      percentUsed: 0,
      status: "none",
    };
  }
  const remaining = monthlyLimit - spent;
  const percentUsed = Math.round((spent / monthlyLimit) * 100);
  let status: BudgetSummaryDTO["status"] = "healthy";
  if (spent >= monthlyLimit) {
    status = "exceeded";
  } else if (percentUsed >= 80) {
    status = "warning";
  }
  return {
    monthKey,
    monthlyLimit,
    spent,
    remaining,
    percentUsed,
    status,
  };
}

export async function buildDashboardData(
  collections: Collections,
  user: UserDoc,
  household: HouseholdDoc,
  targetMonthKey?: string
): Promise<DashboardDataDTO> {
  const now = new Date();
  const monthKey = targetMonthKey || getMonthKey(now);
  const [targetYear, targetMonthNum] = monthKey.split("-").map(Number);

  const monthStart = new Date(targetYear, targetMonthNum - 1, 1, 0, 0, 0, 0);
  const monthEnd = new Date(targetYear, targetMonthNum, 0, 23, 59, 59, 999);

  const prevMonthDate = new Date(targetYear, targetMonthNum - 2, 1);
  const prevMonthStart = new Date(
    prevMonthDate.getFullYear(),
    prevMonthDate.getMonth(),
    1,
    0,
    0,
    0,
    0
  );
  const prevMonthEnd = new Date(
    prevMonthDate.getFullYear(),
    prevMonthDate.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0);
  const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6, 23, 59, 59, 999);

  const yearStart = new Date(targetYear, 0, 1, 0, 0, 0, 0);
  const yearEnd = new Date(targetYear, 11, 31, 23, 59, 59, 999);

  const sixMonthsStart = new Date(targetYear, targetMonthNum - 6, 1, 0, 0, 0, 0);

  const [
    allExpenses,
    allIncomes,
    categoryDocs,
    monthlyLimit,
    members,
    incomingInvitationsCount,
  ] = await Promise.all([
    collections.expenses
      .find({ householdId: household._id })
      .sort({ date: -1, createdAt: -1 })
      .toArray(),
    collections.incomes
      .find({ householdId: household._id })
      .sort({ date: -1, createdAt: -1 })
      .toArray(),
    collections.categories
      .find({ householdId: household._id })
      .sort({ isDefault: -1, name: 1 })
      .toArray(),
    resolveMonthlyBudgetLimit(collections, household, monthKey),
    getHouseholdMembersDTO(collections, household),
    collections.partnerInvitations.countDocuments({
      inviteeId: user._id,
      status: "pending",
    }),
  ]);

  let totalExpensesAllTime = 0;
  let monthlyExpenses = 0;
  let lastMonthExpenses = 0;
  let dailyExpenses = 0;
  let weeklyExpenses = 0;
  let yearlyExpenses = 0;

  const breakdownMap = new Map<string, CategoryBreakdownItem>();

  for (const exp of allExpenses) {
    totalExpensesAllTime += exp.amount;
    const d = exp.date;

    if (d >= monthStart && d <= monthEnd) {
      monthlyExpenses += exp.amount;
      const catKey = exp.categoryId.toHexString();
      const existing = breakdownMap.get(catKey);
      if (existing) {
        existing.amount += exp.amount;
        existing.count += 1;
      } else {
        breakdownMap.set(catKey, {
          categoryId: catKey,
          categoryName: exp.categoryName,
          icon: exp.categoryIcon,
          color: exp.categoryColor,
          amount: exp.amount,
          percentage: 0,
          count: 1,
        });
      }
    }
    if (d >= prevMonthStart && d <= prevMonthEnd) {
      lastMonthExpenses += exp.amount;
    }
    if (d >= todayStart && d <= todayEnd) {
      dailyExpenses += exp.amount;
    }
    if (d >= weekStart && d <= weekEnd) {
      weeklyExpenses += exp.amount;
    }
    if (d >= yearStart && d <= yearEnd) {
      yearlyExpenses += exp.amount;
    }
  }

  let totalIncomeAllTime = 0;
  let monthlyIncome = 0;
  for (const inc of allIncomes) {
    totalIncomeAllTime += inc.amount;
    if (inc.date >= monthStart && inc.date <= monthEnd) {
      monthlyIncome += inc.amount;
    }
  }

  const totalBalance = totalIncomeAllTime - totalExpensesAllTime;

  const categoryBreakdown = Array.from(breakdownMap.values())
    .sort((a, b) => b.amount - a.amount)
    .map((item) => ({
      ...item,
      percentage:
        monthlyExpenses > 0 ? Math.round((item.amount / monthlyExpenses) * 100) : 0,
    }));

  const monthlyChangePercent =
    lastMonthExpenses > 0
      ? Math.round(((monthlyExpenses - lastMonthExpenses) / lastMonthExpenses) * 100)
      : 0;

  // Analytics: Week (Mon..Sun of current week)
  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weekTotals = new Array<number>(7).fill(0);
  for (const exp of allExpenses) {
    if (exp.date >= weekStart && exp.date <= weekEnd) {
      const idx = exp.date.getDay() === 0 ? 6 : exp.date.getDay() - 1;
      weekTotals[idx] += exp.amount;
    }
  }
  const todayWeekIdx = now.getDay() === 0 ? 6 : now.getDay() - 1;
  const weekSeries: AnalyticsBarPoint[] = weekDays.map((label, idx) => ({
    label,
    amount: weekTotals[idx],
    isCurrent: idx === todayWeekIdx,
  }));

  // Analytics: Month (last 6 months ending at targetMonth)
  const monthSeries: AnalyticsBarPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(targetYear, targetMonthNum - 1 - i, 1);
    const mStart = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
    const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
    let sum = 0;
    for (const exp of allExpenses) {
      if (exp.date >= sixMonthsStart && exp.date >= mStart && exp.date <= mEnd) {
        sum += exp.amount;
      }
    }
    monthSeries.push({
      label: d.toLocaleDateString("en-IN", { month: "short" }),
      amount: sum,
      isCurrent: i === 0,
    });
  }

  // Analytics: Year (Jan..Dec or last 4 years? Let's show Jan..Dec for targetYear or 5 years; 12 months in Year or 5 years: let's show 5 recent years or Q1-Q4? Actually showing the last 5 years or Jan-Dec: 6/12 months in Year view is super informative—let's show 5 years ending at targetYear OR 12 months of targetYear; Wait: "Month" shows 6 months like reference Jan-Jun, so "Year" showing last 5 years [2022..2026] makes Week/Month/Year truly distinct! Wait—if a user only has data in 2026, showing 12 months or 5 years? Let's show the 12 months of targetYear (Jan-Dec) or 5 years? Actually, in India finance apps, "Year" bar chart showing last 5 years OR 4 quarters OR 12 months—let's check: in "Week" -> Mon..Sun (current week total), in "Month" -> 6 months (current month total), in "Year" -> 5 years (current year total)! Wait: what if they want to see monthly breakdown inside Year? 12 short letters J F M A M J J A S O N D fits cleanly in mobile bar chart too! Let's check: 12 bars with `J F M A M J J A S O N D` AND showing current year total is super useful when all data is in 2026!)
  const yearSeries: AnalyticsBarPoint[] = [];
  for (let m = 0; m < 12; m++) {
    const mStart = new Date(targetYear, m, 1, 0, 0, 0, 0);
    const mEnd = new Date(targetYear, m + 1, 0, 23, 59, 59, 999);
    let sum = 0;
    for (const exp of allExpenses) {
      if (exp.date >= mStart && exp.date <= mEnd) {
        sum += exp.amount;
      }
    }
    yearSeries.push({
      label: new Date(targetYear, m, 1).toLocaleDateString("en-IN", { month: "narrow" }),
      amount: sum,
      isCurrent: targetYear === now.getFullYear() && m === now.getMonth(),
    });
  }

  const unifiedExpenses: UnifiedTransaction[] = allExpenses.slice(0, 20).map((e) => ({
    id: e._id.toHexString(),
    type: "expense",
    title: e.title,
    amount: e.amount,
    subtitle: e.categoryName,
    icon: e.categoryIcon,
    color: e.categoryColor,
    date: e.date.toISOString(),
    paymentMethod: e.paymentMethod,
    categoryId: e.categoryId.toHexString(),
    categoryName: e.categoryName,
    description: e.description,
    createdBy: e.createdBy.toHexString(),
    createdByName: e.createdByName,
    updatedBy: e.updatedBy.toHexString(),
    updatedByName: e.updatedByName,
  }));

  const unifiedIncomes: UnifiedTransaction[] = allIncomes.slice(0, 20).map((i) => ({
    id: i._id.toHexString(),
    type: "income",
    title: i.title,
    amount: i.amount,
    subtitle: i.incomeType === "salary" ? "Monthly Salary" : "Additional Income",
    icon: "wallet",
    color: "#0F704C",
    date: i.date.toISOString(),
    incomeType: i.incomeType,
    description: i.description,
    createdBy: i.createdBy.toHexString(),
    createdByName: i.createdByName,
    updatedBy: i.updatedBy.toHexString(),
    updatedByName: i.updatedByName,
  }));

  const recentTransactions = [...unifiedExpenses, ...unifiedIncomes]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10);

  const categories: CategoryDTO[] = categoryDocs.map((c) => ({
    id: c._id.toHexString(),
    householdId: c.householdId.toHexString(),
    name: c.name,
    icon: c.icon,
    color: c.color,
    isDefault: c.isDefault,
    createdByName: c.createdByName,
  }));

  return {
    user: toUserProfileDTO(user, household),
    totalBalance,
    totalIncomeAllTime,
    totalExpensesAllTime,
    monthlyIncome,
    monthlyExpenses,
    dailyExpenses,
    weeklyExpenses,
    yearlyExpenses,
    lastMonthExpenses,
    monthlyChangePercent,
    budget: buildBudgetSummary(monthKey, monthlyLimit, monthlyExpenses),
    recentTransactions,
    categories,
    categoryBreakdown,
    analytics: {
      week: weekSeries,
      month: monthSeries,
      year: yearSeries,
    },
    partnerSummary: {
      isShared: members.length > 1,
      members,
      incomingInvitationsCount,
    },
  };
}
