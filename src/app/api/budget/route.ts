import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { getMonthKey } from "@/lib/format";
import { buildBudgetSummary, resolveMonthlyBudgetLimit } from "@/lib/household";
import { budgetSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const monthKey = req.nextUrl.searchParams.get("month") || getMonthKey();
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return NextResponse.json({ error: "Invalid month parameter" }, { status: 400 });
    }

    const [y, m] = monthKey.split("-").map(Number);
    const monthStart = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const monthEnd = new Date(y, m, 0, 23, 59, 59, 999);

    const collections = await getCollections();
    const [monthlyLimit, expenses] = await Promise.all([
      resolveMonthlyBudgetLimit(collections, auth.household, monthKey),
      collections.expenses
        .find({
          householdId: auth.household._id,
          date: { $gte: monthStart, $lte: monthEnd },
        })
        .toArray(),
    ]);

    const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
    return NextResponse.json({
      budget: buildBudgetSummary(monthKey, monthlyLimit, spent),
    });
  } catch (err) {
    console.error("GET /api/budget error:", err);
    return NextResponse.json({ error: "Failed to load budget" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = budgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid budget amount" },
        { status: 400 }
      );
    }

    const monthKey = parsed.data.monthKey || getMonthKey();
    const monthlyLimit = Math.round(parsed.data.monthlyLimit * 100) / 100;
    const now = new Date();
    const collections = await getCollections();

    await Promise.all([
      collections.budgets.updateOne(
        { householdId: auth.household._id, monthKey },
        {
          $set: {
            monthlyLimit,
            updatedBy: auth.user._id,
            updatedByName: auth.user.name,
            updatedAt: now,
          },
          $setOnInsert: {
            _id: new ObjectId(),
            householdId: auth.household._id,
            monthKey,
            createdAt: now,
          },
        },
        { upsert: true }
      ),
      collections.households.updateOne(
        { _id: auth.household._id },
        { $set: { defaultMonthlyBudget: monthlyLimit, updatedAt: now } }
      ),
    ]);

    const [y, m] = monthKey.split("-").map(Number);
    const monthStart = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const monthEnd = new Date(y, m, 0, 23, 59, 59, 999);
    const expenses = await collections.expenses
      .find({
        householdId: auth.household._id,
        date: { $gte: monthStart, $lte: monthEnd },
      })
      .toArray();
    const spent = expenses.reduce((sum, e) => sum + e.amount, 0);

    return NextResponse.json({
      message: "Monthly budget updated successfully",
      budget: buildBudgetSummary(monthKey, monthlyLimit, spent),
    });
  } catch (err) {
    console.error("PUT /api/budget error:", err);
    return NextResponse.json({ error: "Failed to update budget" }, { status: 500 });
  }
}
