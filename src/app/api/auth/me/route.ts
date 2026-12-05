import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { toUserProfileDTO } from "@/lib/household";
import { profileUpdateSchema } from "@/lib/validators";

export async function GET() {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({
      user: toUserProfileDTO(auth.user, auth.household),
    });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile details" },
        { status: 400 }
      );
    }

    const { name, phone, email } = parsed.data;
    const collections = await getCollections();

    const duplicate = await collections.users.findOne({
      _id: { $ne: auth.user._id },
      $or: [{ email }, { phone }],
    });
    if (duplicate) {
      return NextResponse.json(
        {
          error:
            duplicate.email === email
              ? "Email address is already in use by another account."
              : "Phone number is already in use by another account.",
        },
        { status: 409 }
      );
    }

    const now = new Date();
    await collections.users.updateOne(
      { _id: auth.user._id },
      { $set: { name, phone, email, updatedAt: now } }
    );

    const updatedUser = {
      ...auth.user,
      name,
      phone,
      email,
      updatedAt: now,
    };

    return NextResponse.json({
      message: "Profile updated successfully",
      user: toUserProfileDTO(updatedUser, auth.household),
    });
  } catch (err) {
    console.error("PATCH /api/auth/me error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
