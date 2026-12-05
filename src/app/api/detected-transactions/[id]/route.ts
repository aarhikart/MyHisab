import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections, toObjectId } from "@/lib/db";

const updateStatusSchema = z.object({
  status: z.enum(["added", "dismissed"]),
  linkedExpenseId: z.string().trim().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const detectedId = toObjectId(id);
    if (!detectedId) {
      return NextResponse.json({ error: "Invalid transaction ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const linkedObjId = parsed.data.linkedExpenseId
      ? toObjectId(parsed.data.linkedExpenseId)
      : null;

    const collections = await getCollections();
    const updated = await collections.detectedTransactions.findOneAndUpdate(
      { _id: detectedId, userId: auth.user._id },
      {
        $set: {
          status: parsed.data.status,
          ...(linkedObjId ? { linkedExpenseId: linkedObjId } : {}),
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return NextResponse.json(
        { error: "Suggested transaction not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message:
        parsed.data.status === "added"
          ? "Suggested expense marked as added"
          : "Suggested expense dismissed",
    });
  } catch (err) {
    console.error("PATCH /api/detected-transactions/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update suggested expense" },
      { status: 500 }
    );
  }
}
