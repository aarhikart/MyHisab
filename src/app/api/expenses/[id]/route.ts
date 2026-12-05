import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections, toObjectId } from "@/lib/db";
import { formatDateInputValue } from "@/lib/format";
import { expenseSchema } from "@/lib/validators";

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
    const expenseId = toObjectId(id);
    if (!expenseId) {
      return NextResponse.json({ error: "Invalid expense ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid expense data" },
        { status: 400 }
      );
    }

    const catObjId = toObjectId(parsed.data.categoryId);
    if (!catObjId) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }

    const collections = await getCollections();
    const category = await collections.categories.findOne({
      _id: catObjId,
      householdId: auth.household._id,
    });
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const now = new Date();
    const result = await collections.expenses.findOneAndUpdate(
      { _id: expenseId, householdId: auth.household._id },
      {
        $set: {
          title: parsed.data.title,
          amount: Math.round(parsed.data.amount * 100) / 100,
          categoryId: category._id,
          categoryName: category.name,
          categoryIcon: category.icon,
          categoryColor: category.color,
          date: parseInputDate(parsed.data.date),
          paymentMethod: parsed.data.paymentMethod,
          description: parsed.data.description || "",
          updatedBy: auth.user._id,
          updatedByName: auth.user.name,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!result) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    return NextResponse.json({
      message: "Expense updated successfully",
      expense: {
        id: result._id.toHexString(),
        householdId: result.householdId.toHexString(),
        title: result.title,
        amount: result.amount,
        categoryId: result.categoryId.toHexString(),
        categoryName: result.categoryName,
        categoryIcon: result.categoryIcon,
        categoryColor: result.categoryColor,
        date: result.date.toISOString(),
        paymentMethod: result.paymentMethod,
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
    console.error("PATCH /api/expenses/[id] error:", err);
    return NextResponse.json({ error: "Failed to update expense" }, { status: 500 });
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
    const expenseId = toObjectId(id);
    if (!expenseId) {
      return NextResponse.json({ error: "Invalid expense ID" }, { status: 400 });
    }

    const collections = await getCollections();
    const deleted = await collections.expenses.deleteOne({
      _id: expenseId,
      householdId: auth.household._id,
    });

    if (deleted.deletedCount === 0) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Expense deleted successfully" });
  } catch (err) {
    console.error("DELETE /api/expenses/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
