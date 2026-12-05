import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { buildDashboardData } from "@/lib/household";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const month = req.nextUrl.searchParams.get("month") || undefined;
    if (month && !/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: "Invalid month parameter" }, { status: 400 });
    }

    const collections = await getCollections();
    const dashboard = await buildDashboardData(
      collections,
      auth.user,
      auth.household,
      month
    );

    return NextResponse.json(dashboard);
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: "Failed to load dashboard data" },
      { status: 500 }
    );
  }
}
