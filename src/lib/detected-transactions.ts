import { ObjectId } from "mongodb";
import { Collections, DetectedTransactionDoc } from "./db";
import {
  buildTransactionFingerprint,
  parseTransactionAlert,
  suggestCategoryName,
} from "./transaction-parser";
import {
  DetectedTransactionDTO,
  DetectedTransactionSource,
  PaymentMethod,
} from "@/types";

export function toDetectedTransactionDTO(
  doc: DetectedTransactionDoc
): DetectedTransactionDTO {
  return {
    id: doc._id.toHexString(),
    amount: doc.amount,
    date: doc.date.toISOString(),
    merchantOrPayee: doc.merchantOrPayee,
    paymentMethod: doc.paymentMethod,
    sourceType: doc.sourceType,
    sourceLabel: doc.sourceLabel,
    referenceId: doc.referenceId,
    rawText: doc.rawText,
    suggestedCategoryName: doc.suggestedCategoryName,
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
  };
}

export interface RecordDetectedInput {
  userId: ObjectId;
  householdId: ObjectId;
  rawText?: string;
  amount?: number;
  merchantOrPayee?: string;
  paymentMethod?: PaymentMethod;
  date?: string | number;
  referenceId?: string;
  sourceType: DetectedTransactionSource;
  sourceLabel: string;
}

export interface RecordDetectedResult {
  status: "created" | "duplicate" | "ignored";
  transaction?: DetectedTransactionDTO;
}

export async function recordDetectedTransaction(
  collections: Collections,
  input: RecordDetectedInput
): Promise<RecordDetectedResult> {
  let amount = input.amount;
  let merchantOrPayee = input.merchantOrPayee?.trim() || "";
  let paymentMethod: PaymentMethod = input.paymentMethod || "UPI";
  let referenceId = input.referenceId?.trim() || "";
  let rawText = (input.rawText || "").replace(/\s+/g, " ").trim().slice(0, 500);
  let dateObj = input.date ? new Date(input.date) : new Date();
  if (Number.isNaN(dateObj.getTime())) dateObj = new Date();
  let suggestedCategoryName = "Other";

  if (rawText) {
    const parsed = parseTransactionAlert(rawText, input.date);
    if (!parsed && (!amount || amount <= 0)) {
      return { status: "ignored" };
    }
    if (parsed) {
      amount = amount && amount > 0 ? amount : parsed.amount;
      merchantOrPayee = merchantOrPayee || parsed.merchantOrPayee;
      paymentMethod = input.paymentMethod || parsed.paymentMethod;
      referenceId = referenceId || parsed.referenceId;
      dateObj = input.date ? dateObj : parsed.date;
      suggestedCategoryName = parsed.suggestedCategoryName;
      rawText = parsed.rawText;
    }
  }

  if (!amount || !Number.isFinite(amount) || amount <= 0) {
    return { status: "ignored" };
  }

  const normalizedAmount = Math.round(amount * 100) / 100;
  if (!merchantOrPayee) {
    merchantOrPayee =
      paymentMethod === "UPI" ? "UPI Payment" : `${paymentMethod} Payment`;
  }
  if (suggestedCategoryName === "Other") {
    suggestedCategoryName = suggestCategoryName(merchantOrPayee, rawText);
  }
  if (!rawText) {
    rawText = `Paid ₹${normalizedAmount} to ${merchantOrPayee} via ${paymentMethod}`;
  }

  const fingerprint = buildTransactionFingerprint({
    userId: input.userId.toHexString(),
    amount: normalizedAmount,
    date: dateObj,
    merchantOrPayee,
    referenceId,
  });

  const existing = await collections.detectedTransactions.findOne({
    userId: input.userId,
    fingerprint,
  });
  if (existing) {
    return {
      status: "duplicate",
      transaction: toDetectedTransactionDTO(existing),
    };
  }

  const now = new Date();
  const doc: DetectedTransactionDoc = {
    _id: new ObjectId(),
    userId: input.userId,
    householdId: input.householdId,
    fingerprint,
    amount: normalizedAmount,
    date: dateObj,
    merchantOrPayee,
    paymentMethod,
    sourceType: input.sourceType,
    sourceLabel: input.sourceLabel.slice(0, 60),
    referenceId,
    rawText,
    suggestedCategoryName,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };

  try {
    await collections.detectedTransactions.insertOne(doc);
    return {
      status: "created",
      transaction: toDetectedTransactionDTO(doc),
    };
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      const dup = await collections.detectedTransactions.findOne({
        userId: input.userId,
        fingerprint,
      });
      return {
        status: "duplicate",
        transaction: dup ? toDetectedTransactionDTO(dup) : undefined,
      };
    }
    throw err;
  }
}
