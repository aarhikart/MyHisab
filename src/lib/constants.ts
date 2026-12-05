import { PaymentMethod } from "@/types";

export interface DefaultCategorySeed {
  name: string;
  icon: string;
  color: string;
}

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategorySeed[] = [
  { name: "Food and groceries", icon: "utensils", color: "#EA580C" },
  { name: "Shopping", icon: "shopping-bag", color: "#D97706" },
  { name: "Rent and housing", icon: "home", color: "#0D9488" },
  { name: "Electricity and bills", icon: "zap", color: "#2563EB" },
  { name: "Transportation", icon: "car", color: "#4F46E5" },
  { name: "Medical expenses", icon: "heart-pulse", color: "#E11D48" },
  { name: "Entertainment", icon: "film", color: "#9333EA" },
  { name: "Travel", icon: "plane", color: "#0284C7" },
  { name: "Personal expenses", icon: "user", color: "#059669" },
  { name: "Other", icon: "circle-ellipsis", color: "#64748B" },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "UPI",
  "Cash",
  "Debit Card",
  "Credit Card",
  "Net Banking",
  "Other",
];

export const CATEGORY_ICON_OPTIONS = [
  { id: "utensils", label: "Food" },
  { id: "shopping-bag", label: "Shopping" },
  { id: "home", label: "Home" },
  { id: "zap", label: "Bills" },
  { id: "car", label: "Transport" },
  { id: "heart-pulse", label: "Medical" },
  { id: "film", label: "Entertainment" },
  { id: "plane", label: "Travel" },
  { id: "user", label: "Personal" },
  { id: "graduation-cap", label: "Education" },
  { id: "gift", label: "Gifts" },
  { id: "dumbbell", label: "Fitness" },
  { id: "smartphone", label: "Mobile/WiFi" },
  { id: "circle-ellipsis", label: "Other" },
];

export const CATEGORY_COLOR_OPTIONS = [
  "#0F704C",
  "#EA580C",
  "#D97706",
  "#0D9488",
  "#2563EB",
  "#4F46E5",
  "#E11D48",
  "#9333EA",
  "#0284C7",
  "#64748B",
];
