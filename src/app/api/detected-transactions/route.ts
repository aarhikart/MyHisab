import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import {
  recordDetectedTransaction,
  toDetectedTransactionDTO,
} from "@/lib/detected-transactions";

const createDetectedSchema = z.object({
  text: z.string().trim().min(4, "Paste a valid UPI or bank payment alert").max(1000),
  sourceType: z
    .enum(["android_notification", "ios_shortcut", "share_target", "manual_parse"])
    .optional()
    .default("manual_parse"),
  sourceLabel: z.string().trim().max(60).optional().default("Payment Alert"),
  timestamp: z.union([z.string(), z.number()]).optional(),
});

export async function GET() {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const collections = await getCollections();
    const docs = await collections.detectedTransactions
      .find({
        userId: auth.user._id,
        status: "pending",
      })
      .sort({ date: -1, createdAt: -1 })
      .limit(25)
      .toArray();

    return NextResponse.json({
      detectedTransactions: docs.map(toDetectedTransactionDTO),
    });
  } catch (err) {
    console.error("GET /api/detected-transactions error:", err);
    return NextResponse.json(
      { error: "Failed to load suggested expenses" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createDetectedSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment alert text" },
        { status: 400 }
      );
    }

    const collections = await getCollections();
    const result = await recordDetectedTransaction(collections, {
      userId: auth.user._id,
      householdId: auth.household._id,
      rawText: parsed.data.text,
      date: parsed.data.timestamp,
      sourceType: parsed.data.sourceType,
      sourceLabel: parsed.data.sourceLabel,
    });

    if (result.status === "ignored") {
      return NextResponse.json(
        {
          error:
            "No debit payment amount could be detected in this message. Incoming credits and OTPs are ignored.",
        },
        { status: 422 }
      );
    }

    if (result.status === "duplicate") {
      return NextResponse.json(
        {
          message: "This transaction was already detected.",
          duplicate: true,
          transaction: result.transaction,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        message: "Payment detected and added to Suggested Expenses.",
        duplicate: false,
        transaction: result.transaction,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/detected-transactions error:", err);
    return NextResponse.json(
      { error: "Failed to process payment alert" },
      { status: 500 }
    );
  }
}
