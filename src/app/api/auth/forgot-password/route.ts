import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { hashPassword } from "@/lib/auth";
import { getCollections } from "@/lib/db";
import { sendPasswordResetOtpEmail } from "@/lib/mailer";
import { forgotPasswordSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid email address" },
        { status: 400 }
      );
    }

    const { email } = parsed.data;
    const collections = await getCollections();
    const user = await collections.users.findOne({ email });

    if (!user) {
      // Return generic success to prevent user enumeration
      return NextResponse.json({
        message:
          "If an account exists with this email, a 6-digit verification code has been sent.",
      });
    }

    // Invalidate previous active OTPs for this email
    await collections.passwordResets.updateMany(
      { email, used: false },
      { $set: { used: true } }
    );

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await hashPassword(otp);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);

    await collections.passwordResets.insertOne({
      _id: new ObjectId(),
      userId: user._id,
      email,
      otpHash,
      attempts: 0,
      expiresAt,
      used: false,
      createdAt: now,
    });

    const mailResult = await sendPasswordResetOtpEmail(email, user.name, otp);

    return NextResponse.json({
      message: mailResult.deliveredViaSmtp
        ? "A 6-digit verification code has been sent to your email."
        : "Verification code generated. Check your email (or server console in dev mode).",
      devOtp: mailResult.devOtp,
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "Unable to send verification code right now." },
      { status: 500 }
    );
  }
}
