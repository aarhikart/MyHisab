import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCollections } from "@/lib/db";
import { recordDetectedTransaction } from "@/lib/detected-transactions";

const webhookPayloadSchema = z.object({
  text: z.string().trim().max(1000).optional(),
  message: z.string().trim().max(1000).optional(),
  body: z.string().trim().max(1000).optional(),
  amount: z.coerce.number().positive().max(100000000).optional(),
  merchant: z.string().trim().max(80).optional(),
  merchantOrPayee: z.string().trim().max(80).optional(),
  paymentMethod: z
    .enum(["UPI", "Cash", "Debit Card", "Credit Card", "Net Banking", "Other"])
    .optional(),
  date: z.union([z.string(), z.number()]).optional(),
  timestamp: z.union([z.string(), z.number()]).optional(),
  referenceId: z.string().trim().max(40).optional(),
  sourceType: z
    .enum(["android_notification", "ios_shortcut", "share_target", "manual_parse"])
    .optional(),
  sourceLabel: z.string().trim().max(60).optional(),
});

function extractBearerToken(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  const customHeader = req.headers.get("x-myhisab-token");
  if (customHeader?.trim()) {
    return customHeader.trim();
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const token = extractBearerToken(req);
    if (!token || !token.startsWith("mh_")) {
      return NextResponse.json(
        { error: "Missing or invalid webhook token." },
        { status: 401 }
      );
    }

    const collections = await getCollections();
    const user = await collections.users.findOne({ webhookToken: token });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid webhook token." },
        { status: 401 }
      );
    }

    const rawBody = await req.json();
    const parsed = webhookPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid webhook payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const rawText = d.text || d.message || d.body || "";

    const result = await recordDetectedTransaction(collections, {
      userId: user._id,
      householdId: user.activeHouseholdId,
      rawText,
      amount: d.amount,
      merchantOrPayee: d.merchantOrPayee || d.merchant,
      paymentMethod: d.paymentMethod,
      date: d.date || d.timestamp,
      referenceId: d.referenceId,
      sourceType: d.sourceType || "ios_shortcut",
      sourceLabel: d.sourceLabel || "Auto-Detected Payment",
    });

    if (result.status === "ignored") {
      return NextResponse.json({
        ok: true,
        ignored: true,
        reason: "No valid debit payment amount detected.",
      });
    }

    return NextResponse.json(
      {
        ok: true,
        duplicate: result.status === "duplicate",
        transaction: result.transaction,
      },
      { status: result.status === "duplicate" ? 200 : 201 }
    );
  } catch (err) {
    console.error("POST /api/detected-transactions/webhook error:", err);
    return NextResponse.json(
      { error: "Failed to process webhook transaction" },
      { status: 500 }
    );
  }
}
