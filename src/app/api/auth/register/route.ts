import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import {
  attachSessionCookie,
  createSessionToken,
  hashPassword,
} from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { seedDefaultCategoriesForHousehold, toUserProfileDTO } from "@/lib/household";
import { registerSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, phone, email, password } = parsed.data;
    const collections = await getCollections();

    const existing = await collections.users.findOne({
      $or: [{ email }, { phone }],
    });
    if (existing) {
      if (existing.email === email) {
        return NextResponse.json(
          { error: "An account with this email address already exists." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "An account with this phone number already exists." },
        { status: 409 }
      );
    }

    const now = new Date();
    const userId = new ObjectId();
    const householdId = new ObjectId();
    const passwordHash = await hashPassword(password);

    const householdDoc = {
      _id: householdId,
      name: `${name.split(" ")[0]}'s Household`,
      ownerId: userId,
      defaultMonthlyBudget: 0,
      members: [{ userId, role: "owner" as const, joinedAt: now }],
      createdAt: now,
      updatedAt: now,
    };

    const userDoc = {
      _id: userId,
      name,
      email,
      phone,
      passwordHash,
      personalHouseholdId: householdId,
      activeHouseholdId: householdId,
      createdAt: now,
      updatedAt: now,
    };

    await collections.households.insertOne(householdDoc);
    await collections.users.insertOne(userDoc);
    await seedDefaultCategoriesForHousehold(collections, householdId, userId, name);

    const token = await createSessionToken({
      userId: userId.toHexString(),
      email,
    });

    const response = NextResponse.json(
      {
        message: "Account created successfully",
        user: toUserProfileDTO(userDoc, householdDoc),
      },
      { status: 201 }
    );
    attachSessionCookie(response, token);
    return response;
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      return NextResponse.json(
        { error: "Email address or phone number is already registered." },
        { status: 409 }
      );
    }
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Unable to create account right now. Please try again." },
      { status: 500 }
    );
  }
}
