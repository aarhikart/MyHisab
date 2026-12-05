import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCollections, HouseholdDoc, toObjectId, UserDoc } from "./db";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  SessionPayload,
  verifySessionToken,
} from "./session";

export {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type SessionPayload,
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export interface AuthenticatedContext {
  user: UserDoc;
  household: HouseholdDoc;
  role: "owner" | "partner";
  isSharedAccount: boolean;
}

export async function getAuthenticatedContext(): Promise<AuthenticatedContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const userObjectId = toObjectId(session.userId);
  if (!userObjectId) return null;

  const { users, households } = await getCollections();
  const user = await users.findOne({ _id: userObjectId });
  if (!user) return null;

  let household = await households.findOne({
    _id: user.activeHouseholdId,
    "members.userId": user._id,
  });

  if (!household) {
    household = await households.findOne({
      _id: user.personalHouseholdId,
      "members.userId": user._id,
    });
    if (household) {
      await users.updateOne(
        { _id: user._id },
        { $set: { activeHouseholdId: household._id, updatedAt: new Date() } }
      );
      user.activeHouseholdId = household._id;
    }
  }

  if (!household) return null;

  const member = household.members.find((m) => m.userId.equals(user._id));
  const role: "owner" | "partner" = member?.role === "owner" ? "owner" : "partner";

  return {
    user,
    household,
    role,
    isSharedAccount: household.members.length > 1,
  };
}
