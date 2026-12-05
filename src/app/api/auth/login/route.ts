import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  createSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { normalizeEmail, normalizePhone } from "@/lib/format";
import { toUserProfileDTO } from "@/lib/household";
import { loginSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;
    const isEmail = identifier.includes("@");
    const query = isEmail
      ? { email: normalizeEmail(identifier) }
      : { phone: normalizePhone(identifier) };

    const collections = await getCollections();
    const user = await collections.users.findOne(query);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email/phone or password." },
        { status: 401 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid email/phone or password." },
        { status: 401 }
      );
    }

    let household = await collections.households.findOne({
      _id: user.activeHouseholdId,
      "members.userId": user._id,
    });
    if (!household) {
      household = await collections.households.findOne({
        _id: user.personalHouseholdId,
      });
    }
    if (!household) {
      return NextResponse.json(
        { error: "Account household configuration missing." },
        { status: 500 }
      );
    }

    const token = await createSessionToken({
      userId: user._id.toHexString(),
      email: user.email,
    });

    const response = NextResponse.json({
      message: "Signed in successfully",
      user: toUserProfileDTO(user, household),
    });
    attachSessionCookie(response, token);
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
