import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections, toObjectId } from "@/lib/db";
import { formatDateInputValue } from "@/lib/format";
import { incomeSchema } from "@/lib/validators";

function parseInputDate(raw: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const todayStr = formatDateInputValue();
    if (raw === todayStr) {
      return new Date();
    }
    const [y, m, d] = raw.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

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
    const incomeId = toObjectId(id);
    if (!incomeId) {
      return NextResponse.json({ error: "Invalid income ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = incomeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid income data" },
        { status: 400 }
      );
    }

    const collections = await getCollections();
    const now = new Date();
    const result = await collections.incomes.findOneAndUpdate(
      { _id: incomeId, householdId: auth.household._id },
      {
        $set: {
          title: parsed.data.title,
          amount: Math.round(parsed.data.amount * 100) / 100,
          incomeType: parsed.data.incomeType,
          date: parseInputDate(parsed.data.date),
          description: parsed.data.description || "",
          updatedBy: auth.user._id,
          updatedByName: auth.user.name,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!result) {
      return NextResponse.json({ error: "Income record not found" }, { status: 404 });
    }

    return NextResponse.json({
      message: "Income updated successfully",
      income: {
        id: result._id.toHexString(),
        householdId: result.householdId.toHexString(),
        title: result.title,
        amount: result.amount,
        incomeType: result.incomeType,
        date: result.date.toISOString(),
        description: result.description,
        createdBy: result.createdBy.toHexString(),
        createdByName: result.createdByName,
        updatedBy: result.updatedBy.toHexString(),
        updatedByName: result.updatedByName,
        createdAt: result.createdAt.toISOString(),
        updatedAt: result.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("PATCH /api/incomes/[id] error:", err);
    return NextResponse.json({ error: "Failed to update income" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const incomeId = toObjectId(id);
    if (!incomeId) {
      return NextResponse.json({ error: "Invalid income ID" }, { status: 400 });
    }

    const collections = await getCollections();
    const deleted = await collections.incomes.deleteOne({
      _id: incomeId,
      householdId: auth.household._id,
    });

    if (deleted.deletedCount === 0) {
      return NextResponse.json({ error: "Income record not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Income deleted successfully" });
  } catch (err) {
    console.error("DELETE /api/incomes/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete income" }, { status: 500 });
  }
}
