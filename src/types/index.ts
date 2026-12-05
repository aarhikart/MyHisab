export type TransactionType = "expense" | "income";

export type PaymentMethod =
  | "UPI"
  | "Cash"
  | "Debit Card"
  | "Credit Card"
  | "Net Banking"
  | "Other";

export type IncomeCategory = "salary" | "additional";

export interface CategoryDTO {
  id: string;
  householdId: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  createdByName?: string;
}

export interface ExpenseDTO {
  id: string;
  householdId: string;
  title: string;
  amount: number;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  date: string; // ISO string
  paymentMethod: PaymentMethod;
  description: string;
  createdBy: string;
  createdByName: string;
  updatedBy: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncomeDTO {
  id: string;
  householdId: string;
  title: string;
  amount: number;
  incomeType: IncomeCategory;
  date: string; // ISO string
  description: string;
  createdBy: string;
  createdByName: string;
  updatedBy: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface UnifiedTransaction {
  id: string;
  type: TransactionType;
  title: string;
  amount: number;
  subtitle: string;
  icon: string;
  color: string;
  date: string;
  paymentMethod?: PaymentMethod;
  incomeType?: IncomeCategory;
  categoryId?: string;
  categoryName?: string;
  description: string;
  createdBy: string;
  createdByName: string;
  updatedBy: string;
  updatedByName: string;
}

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  activeHouseholdId: string;
  personalHouseholdId: string;
  role: "owner" | "partner";
  isSharedAccount: boolean;
  createdAt: string;
}

export interface PartnerMemberDTO {
  userId: string;
  name: string;
  email: string;
  phone: string;
  role: "owner" | "partner";
  joinedAt: string;
}

export interface PartnerInvitationDTO {
  id: string;
  householdId: string;
  householdName: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  inviteeId: string;
  inviteeName: string;
  inviteeEmail: string;
  inviteePhone: string;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  createdAt: string;
}

export interface BudgetSummaryDTO {
  monthKey: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: "none" | "healthy" | "warning" | "exceeded";
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  icon: string;
  color: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface AnalyticsBarPoint {
  label: string;
  amount: number;
  isCurrent: boolean;
}

export interface DashboardDataDTO {
  user: UserProfileDTO;
  totalBalance: number;
  totalIncomeAllTime: number;
  totalExpensesAllTime: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  dailyExpenses: number;
  weeklyExpenses: number;
  yearlyExpenses: number;
  lastMonthExpenses: number;
  monthlyChangePercent: number;
  budget: BudgetSummaryDTO;
  recentTransactions: UnifiedTransaction[];
  categories: CategoryDTO[];
  categoryBreakdown: CategoryBreakdownItem[];
  analytics: {
    week: AnalyticsBarPoint[];
    month: AnalyticsBarPoint[];
    year: AnalyticsBarPoint[];
  };
  partnerSummary: {
    isShared: boolean;
    members: PartnerMemberDTO[];
    incomingInvitationsCount: number;
  };
}

export type DetectedTransactionSource =
  | "android_notification"
  | "ios_shortcut"
  | "share_target"
  | "manual_parse";

export type DetectedTransactionStatus = "pending" | "added" | "dismissed";

export interface DetectedTransactionDTO {
  id: string;
  amount: number;
  date: string; // ISO string
  merchantOrPayee: string;
  paymentMethod: PaymentMethod;
  sourceType: DetectedTransactionSource;
  sourceLabel: string;
  referenceId: string;
  rawText: string;
  suggestedCategoryName: string;
  status: DetectedTransactionStatus;
  createdAt: string;
}

