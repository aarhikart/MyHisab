import { z } from "zod";
import { normalizeEmail, normalizePhone } from "./format";

export const phoneSchema = z
  .string()
  .trim()
  .transform((val) => normalizePhone(val))
  .refine((val) => /^[6-9]\d{9}$|^\d{10,15}$/.test(val), {
    message: "Please enter a valid 10-digit mobile number",
  });

export const emailSchema = z
  .string()
  .trim()
  .transform((val) => normalizeEmail(val))
  .refine((val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
    message: "Please enter a valid email address",
  });

export const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .max(72, "Password must be at most 72 characters");

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name is too long"),
  phone: phoneSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter your registered email or phone number"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code"),
  newPassword: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  phone: phoneSchema,
  email: emailSchema,
});

export const expenseSchema = z.object({
  title: z.string().trim().min(1, "Expense title is required").max(80),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than ₹0")
    .max(100000000, "Amount is too large"),
  categoryId: z.string().trim().min(1, "Category is required"),
  date: z.string().trim().min(1, "Date is required"),
  paymentMethod: z.enum([
    "UPI",
    "Cash",
    "Debit Card",
    "Credit Card",
    "Net Banking",
    "Other",
  ]),
  description: z.string().trim().max(300).optional().default(""),
});

export const incomeSchema = z.object({
  title: z.string().trim().min(1, "Income title is required").max(80),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than ₹0")
    .max(100000000, "Amount is too large"),
  incomeType: z.enum(["salary", "additional"]),
  date: z.string().trim().min(1, "Date is required"),
  description: z.string().trim().max(300).optional().default(""),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(40),
  icon: z.string().trim().min(1).max(30).default("circle-ellipsis"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color")
    .default("#0F704C"),
});

export const budgetSchema = z.object({
  monthlyLimit: z.coerce
    .number()
    .min(0, "Budget cannot be negative")
    .max(100000000, "Budget amount is too large"),
  monthKey: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Invalid month format")
    .optional(),
});

export const partnerInviteSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter partner's registered email or phone number"),
});

export const partnerRespondSchema = z.object({
  invitationId: z.string().trim().min(1),
  action: z.enum(["accept", "reject"]),
});
