import { NextRequest, NextResponse } from "next/server";
import { Filter, ObjectId } from "mongodb";
import { getAuthenticatedContext } from "@/lib/auth";
import { ExpenseDoc, getCollections, toObjectId } from "@/lib/db";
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

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = req.nextUrl.searchParams;
    const search = params.get("search")?.trim();
    const categoryId = params.get("categoryId")?.trim();
    const dateParam = params.get("date")?.trim();
    const monthParam = params.get("month")?.trim(); // YYYY-MM
    const yearParam = params.get("year")?.trim(); // YYYY

    const filter: Filter<ExpenseDoc> = {
      householdId: auth.household._id,
    };

    if (search) {
      filter.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }

    if (categoryId) {
      const catObjId = toObjectId(categoryId);
      if (catObjId) {
        filter.categoryId = catObjId;
      }
    }

    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const [y, m, d] = dateParam.split("-").map(Number);
      filter.date = {
        $gte: new Date(y, m - 1, d, 0, 0, 0, 0),
        $lte: new Date(y, m - 1, d, 23, 59, 59, 999),
      };
    } else if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
      const [y, m] = monthParam.split("-").map(Number);
      filter.date = {
        $gte: new Date(y, m - 1, 1, 0, 0, 0, 0),
        $lte: new Date(y, m, 0, 23, 59, 59, 999),
      };
    } else if (yearParam && /^\d{4}$/.test(yearParam)) {
      const y = Number(yearParam);
      filter.date = {
        $gte: new Date(y, 0, 1, 0, 0, 0, 0),
        $lte: new Date(y, 11, 31, 23, 59, 59, 999),
      };
    }

    const collections = await getCollections();
    const docs = await collections.expenses
      .find(filter)
      .sort({ date: -1, createdAt: -1 })
      .toArray();

    return NextResponse.json({
      expenses: docs.map((e) => ({
        id: e._id.toHexString(),
        householdId: e.householdId.toHexString(),
        title: e.title,
        amount: e.amount,
        categoryId: e.categoryId.toHexString(),
        categoryName: e.categoryName,
        categoryIcon: e.categoryIcon,
        categoryColor: e.categoryColor,
        date: e.date.toISOString(),
        paymentMethod: e.paymentMethod,
        description: e.description,
        createdBy: e.createdBy.toHexString(),
        createdByName: e.createdByName,
        updatedBy: e.updatedBy.toHexString(),
        updatedByName: e.updatedByName,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("GET /api/expenses error:", err);
    return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    const doc: ExpenseDoc = {
      _id: new ObjectId(),
      householdId: auth.household._id,
      title: parsed.data.title,
      amount: Math.round(parsed.data.amount * 100) / 100,
      categoryId: category._id,
      categoryName: category.name,
      categoryIcon: category.icon,
      categoryColor: category.color,
      date: parseInputDate(parsed.data.date),
      paymentMethod: parsed.data.paymentMethod,
      description: parsed.data.description || "",
      createdBy: auth.user._id,
      createdByName: auth.user.name,
      updatedBy: auth.user._id,
      updatedByName: auth.user.name,
      createdAt: now,
      updatedAt: now,
    };

    await collections.expenses.insertOne(doc);

    return NextResponse.json(
      {
        message: "Expense added successfully",
        expense: {
          id: doc._id.toHexString(),
          householdId: doc.householdId.toHexString(),
          title: doc.title,
          amount: doc.amount,
          categoryId: doc.categoryId.toHexString(),
          categoryName: doc.categoryName,
          categoryIcon: doc.categoryIcon,
          categoryColor: doc.categoryColor,
          date: doc.date.toISOString(),
          paymentMethod: doc.paymentMethod,
          description: doc.description,
          createdBy: doc.createdBy.toHexString(),
          createdByName: doc.createdByName,
          updatedBy: doc.updatedBy.toHexString(),
          updatedByName: doc.updatedByName,
          createdAt: doc.createdAt.toISOString(),
          updatedAt: doc.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/expenses error:", err);
    return NextResponse.json({ error: "Failed to add expense" }, { status: 500 });
  }
}
