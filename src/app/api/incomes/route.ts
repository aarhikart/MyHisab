import { NextRequest, NextResponse } from "next/server";
import { Filter, ObjectId } from "mongodb";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections, IncomeDoc } from "@/lib/db";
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

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = req.nextUrl.searchParams;
    const search = params.get("search")?.trim();
    const incomeType = params.get("incomeType")?.trim();
    const dateParam = params.get("date")?.trim();
    const monthParam = params.get("month")?.trim();
    const yearParam = params.get("year")?.trim();

    const filter: Filter<IncomeDoc> = {
      householdId: auth.household._id,
    };

    if (search) {
      filter.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }
    if (incomeType === "salary" || incomeType === "additional") {
      filter.incomeType = incomeType;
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
    const docs = await collections.incomes
      .find(filter)
      .sort({ date: -1, createdAt: -1 })
      .toArray();

    return NextResponse.json({
      incomes: docs.map((i) => ({
        id: i._id.toHexString(),
        householdId: i.householdId.toHexString(),
        title: i.title,
        amount: i.amount,
        incomeType: i.incomeType,
        date: i.date.toISOString(),
        description: i.description,
        createdBy: i.createdBy.toHexString(),
        createdByName: i.createdByName,
        updatedBy: i.updatedBy.toHexString(),
        updatedByName: i.updatedByName,
        createdAt: i.createdAt.toISOString(),
        updatedAt: i.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("GET /api/incomes error:", err);
    return NextResponse.json({ error: "Failed to load income records" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = incomeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid income data" },
        { status: 400 }
      );
    }

    const now = new Date();
    const doc: IncomeDoc = {
      _id: new ObjectId(),
      householdId: auth.household._id,
      title: parsed.data.title,
      amount: Math.round(parsed.data.amount * 100) / 100,
      incomeType: parsed.data.incomeType,
      date: parseInputDate(parsed.data.date),
      description: parsed.data.description || "",
      createdBy: auth.user._id,
      createdByName: auth.user.name,
      updatedBy: auth.user._id,
      updatedByName: auth.user.name,
      createdAt: now,
      updatedAt: now,
    };

    const collections = await getCollections();
    await collections.incomes.insertOne(doc);

    return NextResponse.json(
      {
        message: "Income added successfully",
        income: {
          id: doc._id.toHexString(),
          householdId: doc.householdId.toHexString(),
          title: doc.title,
          amount: doc.amount,
          incomeType: doc.incomeType,
          date: doc.date.toISOString(),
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
    console.error("POST /api/incomes error:", err);
    return NextResponse.json({ error: "Failed to add income" }, { status: 500 });
  }
}
