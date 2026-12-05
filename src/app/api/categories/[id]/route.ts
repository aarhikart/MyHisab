import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections, toObjectId } from "@/lib/db";
import { categorySchema } from "@/lib/validators";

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
    const categoryId = toObjectId(id);
    if (!categoryId) {
      return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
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
      _id: { $ne: categoryId },
      householdId: auth.household._id,
      name: {
        $regex: `^${parsed.data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i",
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "Another category with this name already exists." },
        { status: 409 }
      );
    }

    const now = new Date();
    const updated = await collections.categories.findOneAndUpdate(
      { _id: categoryId, householdId: auth.household._id },
      {
        $set: {
          name: parsed.data.name,
          icon: parsed.data.icon,
          color: parsed.data.color,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    // Propagate updated category display details to existing expenses
    await collections.expenses.updateMany(
      { householdId: auth.household._id, categoryId },
      {
        $set: {
          categoryName: updated.name,
          categoryIcon: updated.icon,
          categoryColor: updated.color,
        },
      }
    );

    return NextResponse.json({
      message: "Category updated successfully",
      category: {
        id: updated._id.toHexString(),
        householdId: updated.householdId.toHexString(),
        name: updated.name,
        icon: updated.icon,
        color: updated.color,
        isDefault: updated.isDefault,
        createdByName: updated.createdByName,
      },
    });
  } catch (err) {
    console.error("PATCH /api/categories/[id] error:", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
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
    const categoryId = toObjectId(id);
    if (!categoryId) {
      return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
    }

    const collections = await getCollections();
    const target = await collections.categories.findOne({
      _id: categoryId,
      householdId: auth.household._id,
    });
    if (!target) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    if (target.isDefault) {
      return NextResponse.json(
        { error: "Default categories cannot be deleted. You can edit them instead." },
        { status: 400 }
      );
    }

    // Reassign any expenses using this custom category to "Other"
    const fallback =
      (await collections.categories.findOne({
        householdId: auth.household._id,
        name: "Other",
      })) ||
      (await collections.categories.findOne({
        householdId: auth.household._id,
        _id: { $ne: categoryId },
      }));

    if (fallback) {
      await collections.expenses.updateMany(
        { householdId: auth.household._id, categoryId },
        {
          $set: {
            categoryId: fallback._id,
            categoryName: fallback.name,
            categoryIcon: fallback.icon,
            categoryColor: fallback.color,
          },
        }
      );
    }

    await collections.categories.deleteOne({
      _id: categoryId,
      householdId: auth.household._id,
    });

    return NextResponse.json({ message: "Category deleted successfully" });
  } catch (err) {
    console.error("DELETE /api/categories/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
