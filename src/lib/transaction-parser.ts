import crypto from "crypto";
import { PaymentMethod } from "@/types";

export interface ParsedTransactionAlert {
  amount: number;
  date: Date;
  merchantOrPayee: string;
  paymentMethod: PaymentMethod;
  referenceId: string;
  suggestedCategoryName: string;
  rawText: string;
}

const DEBIT_KEYWORDS =
  /\b(debited|debit|paid|sent|spent|purchased|purchase|payment|transferred|withdrawn|charged|deducted|dr)\b/i;

const NON_EXPENSE_KEYWORDS =
  /\b(otp|one time password|verification code|credited|credit alert|received from|refund|cashback|salary credited|deposited)\b/i;

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function cleanMerchant(raw: string): string {
  return raw
    .replace(/\b(on|via|using|from|ref|utr|txn|vpa|info|upi|avl|bal)\b.*$/i, "")
    .replace(/[^a-zA-Z0-9@._\s&-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

function extractAmount(text: string): number | null {
  const patterns = [
    /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /(?:debited\s+by|debited\s+with|paid|sent|spent|amt(?:\s+sent)?|amount)\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|₹)\s*(?:debited|paid|sent|spent)/i,
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      const value = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(value) && value > 0 && value <= 100000000) {
        return Math.round(value * 100) / 100;
      }
    }
  }
  return null;
}

function extractDate(text: string, fallbackDate: Date): Date {
  // DD-MM-YYYY or DD/MM/YYYY or DD-MM-YY
  const numMatch = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (numMatch) {
    const day = Number(numMatch[1]);
    const month = Number(numMatch[2]) - 1;
    let year = Number(numMatch[3]);
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && month >= 0 && month <= 11) {
      const parsed = new Date(year, month, day, 12, 0, 0, 0);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }

  // DD-MMM-YY or DDMMMYY (e.g., 05-Dec-26 or 05Dec26)
  const monMatch = text.match(
    /\b(\d{1,2})[-\s]?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[-\s]?(\d{2,4})\b/i
  );
  if (monMatch) {
    const day = Number(monMatch[1]);
    const month = MONTH_MAP[monMatch[2].slice(0, 3).toLowerCase()];
    let year = Number(monMatch[3]);
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && month !== undefined) {
      const parsed = new Date(year, month, day, 12, 0, 0, 0);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }

  return fallbackDate;
}

function detectPaymentMethod(text: string): PaymentMethod {
  if (
    /\b(upi|vpa|gpay|google\s*pay|phonepe|paytm|bhim|amazon\s*pay)\b|@[a-z]{2,}/i.test(
      text
    )
  ) {
    return "UPI";
  }
  if (/\b(credit\s*card|cc\s*(?:xx|\*|\d)|visa\s*credit|mastercard\s*credit)\b/i.test(text)) {
    return "Credit Card";
  }
  if (/\b(debit\s*card|atm|pos|dc\s*(?:xx|\*|\d))\b/i.test(text)) {
    return "Debit Card";
  }
  if (/\b(net\s*banking|imps|neft|rtgs)\b/i.test(text)) {
    return "Net Banking";
  }
  return "UPI";
}

function extractReferenceId(text: string): string {
  const refPatterns = [
    /(?:upi\s*ref(?:\s*no)?|ref(?:\s*no)?|utr|txn\s*id|rrn)\s*[:#.-]?\s*([a-zA-Z0-9]{8,24})/i,
    /upi\/(\d{10,16})/i,
  ];
  for (const regex of refPatterns) {
    const m = text.match(regex);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

function extractMerchant(text: string): string {
  const merchantPatterns = [
    /(?:paid|sent|transferred)\s+(?:rs\.?|inr|₹)?\s*[0-9,]+(?:\.\d{1,2})?\s+to\s+([a-zA-Z0-9@._\s&-]{2,45})/i,
    /(?:trf\s+to|to\s+vpa|to|at)\s+([a-zA-Z0-9@._\s&-]{2,45})/i,
    /upi\/\d{8,16}\/([a-zA-Z0-9@._\s&-]{2,45})/i,
  ];
  for (const regex of merchantPatterns) {
    const m = text.match(regex);
    if (m?.[1]) {
      const cleaned = cleanMerchant(m[1]);
      if (cleaned && !/^(a\/c|ac|account|bank|card|xx\d+)/i.test(cleaned)) {
        return cleaned;
      }
    }
  }
  return "";
}

export function suggestCategoryName(merchant: string, rawText: string): string {
  const haystack = `${merchant} ${rawText}`.toLowerCase();
  if (
    /(swiggy|zomato|bigbasket|blinkit|zepto|instamart|dmart|grocer|supermarket|restaurant|cafe|coffee|tea|bakery|milk|dairy|food|eat|dominos|kfc|mcdonald|starbucks)/.test(
      haystack
    )
  ) {
    return "Food and groceries";
  }
  if (
    /(uber|ola|rapido|metro|petrol|diesel|fuel|hpcl|bpcl|iocl|shell|irctc|rail|bus|auto|cab|toll|fastag|parking)/.test(
      haystack
    )
  ) {
    return "Transportation";
  }
  if (
    /(amazon|flipkart|myntra|ajio|meesho|nykaa|zudio|westside|reliance|croma|mall|shop|store|decathlon)/.test(
      haystack
    )
  ) {
    return "Shopping";
  }
  if (
    /(jio|airtel|vodafone|vi|bsnl|electricity|bescom|msedcl|tata\s*power|adani|broadband|wifi|fiber|gas|indane|bharatgas|water\s*bill|recharge|bill|dth)/.test(
      haystack
    )
  ) {
    return "Electricity and bills";
  }
  if (
    /(apollo|medplus|pharmeasy|1mg|netmeds|pharmacy|chemist|hospital|clinic|doctor|diagnostic|lab|health|dental)/.test(
      haystack
    )
  ) {
    return "Medical expenses";
  }
  if (
    /(netflix|hotstar|prime|spotify|youtube|bookmyshow|pvr|inox|cinema|movie|game|playstation|steam)/.test(
      haystack
    )
  ) {
    return "Entertainment";
  }
  if (
    /(makemytrip|goibibo|indigo|air\s*india|vistara|spicejet|akasa|oyo|airbnb|hotel|flight|resort)/.test(
      haystack
    )
  ) {
    return "Travel";
  }
  if (/(rent|landlord|nobroker|society|maintenance|housing)/.test(haystack)) {
    return "Rent and housing";
  }
  if (/(salon|haircut|gym|fitness|personal)/.test(haystack)) {
    return "Personal expenses";
  }
  return "Other";
}

export function parseTransactionAlert(
  rawTextInput: string,
  fallbackTimestamp?: string | number
): ParsedTransactionAlert | null {
  const rawText = rawTextInput.replace(/\s+/g, " ").trim().slice(0, 500);
  if (rawText.length < 4) return null;

  // Reject incoming credits, refunds, and OTPs unless explicitly a debit alert
  if (NON_EXPENSE_KEYWORDS.test(rawText) && !/\bdebited\b/i.test(rawText)) {
    return null;
  }

  // Require either a debit keyword OR currency symbol + payment context
  const hasDebitCue = DEBIT_KEYWORDS.test(rawText);
  const hasCurrencyCue = /(?:rs\.?|inr|₹)/i.test(rawText);
  if (!hasDebitCue && !hasCurrencyCue) {
    return null;
  }

  const amount = extractAmount(rawText);
  if (!amount || amount <= 0) return null;

  const fallbackDate = fallbackTimestamp ? new Date(fallbackTimestamp) : new Date();
  const safeFallback = Number.isNaN(fallbackDate.getTime()) ? new Date() : fallbackDate;
  const date = extractDate(rawText, safeFallback);
  const paymentMethod = detectPaymentMethod(rawText);
  const referenceId = extractReferenceId(rawText);
  const merchantOrPayee =
    extractMerchant(rawText) ||
    (paymentMethod === "UPI" ? "UPI Payment" : `${paymentMethod} Payment`);
  const suggestedCategoryName = suggestCategoryName(merchantOrPayee, rawText);

  return {
    amount,
    date,
    merchantOrPayee,
    paymentMethod,
    referenceId,
    suggestedCategoryName,
    rawText,
  };
}

export function buildTransactionFingerprint(params: {
  userId: string;
  amount: number;
  date: Date;
  merchantOrPayee: string;
  referenceId?: string;
}): string {
  const dayKey = params.date.toISOString().slice(0, 10);
  const normalizedAmount = params.amount.toFixed(2);
  const base = params.referenceId
    ? `${params.userId}|ref:${params.referenceId.toLowerCase()}|${normalizedAmount}`
    : `${params.userId}|day:${dayKey}|${normalizedAmount}|${params.merchantOrPayee
        .toLowerCase()
        .replace(/\s+/g, "")}`;

  return crypto.createHash("sha256").update(base).digest("hex");
}
