import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext, hashPassword, verifyPassword } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { changePasswordSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password input" },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword } = parsed.data;
    const validCurrent = await verifyPassword(currentPassword, auth.user.passwordHash);
    if (!validCurrent) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(newPassword);
    const collections = await getCollections();
    await collections.users.updateOne(
      { _id: auth.user._id },
      { $set: { passwordHash: newHash, updatedAt: new Date() } }
    );

    return NextResponse.json({ message: "Password updated successfully" });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 }
    );
  }
}
