import crypto from "crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections } from "@/lib/db";

function generateWebhookToken(): string {
  return `mh_${crypto.randomBytes(24).toString("hex")}`;
}

export async function GET() {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let token = auth.user.webhookToken;
    if (!token) {
      token = generateWebhookToken();
      const collections = await getCollections();
      await collections.users.updateOne(
        { _id: auth.user._id },
        { $set: { webhookToken: token, updatedAt: new Date() } }
      );
    }

    return NextResponse.json({ webhookToken: token });
  } catch (err) {
    console.error("GET /api/detected-transactions/token error:", err);
    return NextResponse.json(
      { error: "Failed to load detection token" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = generateWebhookToken();
    const collections = await getCollections();
    await collections.users.updateOne(
      { _id: auth.user._id },
      { $set: { webhookToken: token, updatedAt: new Date() } }
    );

    return NextResponse.json({
      message: "Webhook token regenerated",
      webhookToken: token,
    });
  } catch (err) {
    console.error("POST /api/detected-transactions/token error:", err);
    return NextResponse.json(
      { error: "Failed to regenerate detection token" },
      { status: 500 }
    );
  }
}
