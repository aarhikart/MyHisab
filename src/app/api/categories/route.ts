import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { categorySchema } from "@/lib/validators";

export async function GET() {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const collections = await getCollections();
    const docs = await collections.categories
      .find({ householdId: auth.household._id })
      .sort({ isDefault: -1, name: 1 })
      .toArray();

    return NextResponse.json({
      categories: docs.map((c) => ({
        id: c._id.toHexString(),
        householdId: c.householdId.toHexString(),
        name: c.name,
        icon: c.icon,
        color: c.color,
        isDefault: c.isDefault,
        createdByName: c.createdByName,
      })),
    });
  } catch (err) {
    console.error("GET /api/categories error:", err);
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category data" },
        { status: 400 }
      );
    }

    const collections = await getCollections();
    const duplicate = await collections.categories.findOne({
      householdId: auth.household._id,
      name: { $regex: `^${parsed.data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A category with this name already exists." },
        { status: 409 }
      );
    }

    const now = new Date();
    const doc = {
      _id: new ObjectId(),
      householdId: auth.household._id,
      name: parsed.data.name,
      icon: parsed.data.icon,
      color: parsed.data.color,
      isDefault: false,
      createdBy: auth.user._id,
      createdByName: auth.user.name,
      createdAt: now,
      updatedAt: now,
    };

    await collections.categories.insertOne(doc);

    return NextResponse.json(
      {
        message: "Category created successfully",
        category: {
          id: doc._id.toHexString(),
          householdId: doc.householdId.toHexString(),
          name: doc.name,
          icon: doc.icon,
          color: doc.color,
          isDefault: doc.isDefault,
          createdByName: doc.createdByName,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/categories error:", err);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
