import { NextRequest, NextResponse } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { resetPasswordSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid reset details" },
        { status: 400 }
      );
    }

    const { email, otp, newPassword } = parsed.data;
    const collections = await getCollections();
    const now = new Date();

    const resetDoc = await collections.passwordResets.findOne(
      {
        email,
        used: false,
        expiresAt: { $gt: now },
      },
      { sort: { createdAt: -1 } }
    );

    if (!resetDoc) {
      return NextResponse.json(
        { error: "Verification code is invalid or expired. Request a new code." },
        { status: 400 }
      );
    }

    if (resetDoc.attempts >= 5) {
      await collections.passwordResets.updateOne(
        { _id: resetDoc._id },
        { $set: { used: true } }
      );
      return NextResponse.json(
        { error: "Too many incorrect attempts. Please request a new code." },
        { status: 429 }
      );
    }

    const isOtpValid = await verifyPassword(otp, resetDoc.otpHash);
    if (!isOtpValid) {
      await collections.passwordResets.updateOne(
        { _id: resetDoc._id },
        { $inc: { attempts: 1 } }
      );
      return NextResponse.json(
        { error: "Incorrect verification code." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(newPassword);
    await Promise.all([
      collections.users.updateOne(
        { _id: resetDoc.userId },
        { $set: { passwordHash: newHash, updatedAt: now } }
      ),
      collections.passwordResets.updateOne(
        { _id: resetDoc._id },
        { $set: { used: true } }
      ),
    ]);

    return NextResponse.json({
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { error: "Unable to reset password right now." },
      { status: 500 }
    );
  }
}
