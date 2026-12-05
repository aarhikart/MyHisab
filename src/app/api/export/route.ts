import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { formatMonthLabel } from "@/lib/format";

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = req.nextUrl.searchParams;
    const format = params.get("format") === "xlsx" ? "xlsx" : "csv";
    const monthParam = params.get("month")?.trim(); // YYYY-MM or "all"
    const typeParam = params.get("type")?.trim() || "all"; // all | expenses | income

    const dateFilter: Record<string, Date> | undefined =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? (() => {
            const [y, m] = monthParam.split("-").map(Number);
            return {
              $gte: new Date(y, m - 1, 1, 0, 0, 0, 0),
              $lte: new Date(y, m, 0, 23, 59, 59, 999),
            };
          })()
        : undefined;

    const collections = await getCollections();
    const [expenses, incomes] = await Promise.all([
      typeParam === "income"
        ? Promise.resolve([])
        : collections.expenses
            .find({
              householdId: auth.household._id,
              ...(dateFilter ? { date: dateFilter } : {}),
            })
            .sort({ date: -1 })
            .toArray(),
      typeParam === "expenses"
        ? Promise.resolve([])
        : collections.incomes
            .find({
              householdId: auth.household._id,
              ...(dateFilter ? { date: dateFilter } : {}),
            })
            .sort({ date: -1 })
            .toArray(),
    ]);

    const rows = [
      ...expenses.map((e) => ({
        date: e.date.toISOString().slice(0, 10),
        type: "Expense",
        title: e.title,
        category: e.categoryName,
        paymentMethod: e.paymentMethod,
        amount: e.amount,
        description: e.description || "",
        addedBy: e.createdByName,
      })),
      ...incomes.map((i) => ({
        date: i.date.toISOString().slice(0, 10),
        type: "Income",
        title: i.title,
        category: i.incomeType === "salary" ? "Monthly Salary" : "Additional Income",
        paymentMethod: "-",
        amount: i.amount,
        description: i.description || "",
        addedBy: i.createdByName,
      })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    const periodSlug =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : "all-time";
    const filenameBase = `myhisab-report-${periodSlug}`;

    if (format === "csv") {
      const headers = [
        "Date",
        "Type",
        "Title",
        "Category",
        "Payment Method",
        "Amount (INR)",
        "Description",
        "Added By",
      ];
      const csvLines = [
        headers.map(escapeCsvCell).join(","),
        ...rows.map((r) =>
          [
            r.date,
            r.type,
            r.title,
            r.category,
            r.paymentMethod,
            r.amount,
            r.description,
            r.addedBy,
          ]
            .map(escapeCsvCell)
            .join(",")
        ),
      ];
      const bom = "\uFEFF";
      return new NextResponse(bom + csvLines.join("\r\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
        },
      });
    }

    // Excel (.xlsx) workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MyHisab";
    workbook.created = new Date();

    const summarySheet = workbook.addWorksheet("Monthly Summary");
    const totalIncome = incomes.reduce((s, i) => s + i.amount, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

    summarySheet.columns = [
      { header: "Metric", key: "metric", width: 28 },
      { header: "Value", key: "value", width: 24 },
    ];
    summarySheet.getRow(1).font = { bold: true };
    summarySheet.addRows([
      {
        metric: "Report Period",
        value:
          monthParam && /^\d{4}-\d{2}$/.test(monthParam)
            ? formatMonthLabel(monthParam)
            : "All Time",
      },
      { metric: "Account / Household", value: auth.household.name },
      { metric: "Total Income (INR)", value: totalIncome },
      { metric: "Total Expenses (INR)", value: totalExpenses },
      { metric: "Net Balance (INR)", value: totalIncome - totalExpenses },
      { metric: "Total Transactions", value: rows.length },
    ]);

    const txSheet = workbook.addWorksheet("Transactions");
    txSheet.columns = [
      { header: "Date", key: "date", width: 14 },
      { header: "Type", key: "type", width: 12 },
      { header: "Title", key: "title", width: 28 },
      { header: "Category", key: "category", width: 22 },
      { header: "Payment Method", key: "paymentMethod", width: 16 },
      { header: "Amount (INR)", key: "amount", width: 16 },
      { header: "Description", key: "description", width: 32 },
      { header: "Added By", key: "addedBy", width: 18 },
    ];
    txSheet.getRow(1).font = { bold: true };
    txSheet.addRows(rows);

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filenameBase}.xlsx"`,
      },
    });
  } catch (err) {
    console.error("GET /api/export error:", err);
    return NextResponse.json(
      { error: "Failed to export report" },
      { status: 500 }
    );
  }
}
