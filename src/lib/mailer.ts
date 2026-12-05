import nodemailer from "nodemailer";

export interface SendOtpEmailResult {
  deliveredViaSmtp: boolean;
  devOtp?: string;
}

export async function sendPasswordResetOtpEmail(
  toEmail: string,
  userName: string,
  otp: string
): Promise<SendOtpEmailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const secure = process.env.SMTP_SECURE === "true";
  const from = process.env.SMTP_FROM || "MyHisab <no-reply@myhisab.app>";

  if (host && user && pass) {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: toEmail,
      subject: "MyHisab Password Reset Verification Code",
      text: `Hi ${userName},\n\nYour MyHisab password reset verification code is: ${otp}\nThis code will expire in 15 minutes.\n\nIf you did not request this reset, please ignore this email.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px;">
          <h2 style="color: #0B5D3E; margin-top: 0;">MyHisab Password Reset</h2>
          <p style="color: #374151;">Hi ${userName},</p>
          <p style="color: #374151;">Use the 6-digit verification code below to reset your password. It expires in 15 minutes.</p>
          <div style="background: #EEF8F3; color: #0B5D3E; font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; padding: 16px; border-radius: 12px; margin: 20px 0;">
            ${otp}
          </div>
          <p style="color: #6b7280; font-size: 13px;">If you did not request a password reset, you can safely ignore this email.</p>
        </div>
      `,
    });

    return { deliveredViaSmtp: true };
  }

  console.info(`[MyHisab Dev OTP] Password reset OTP for ${toEmail}: ${otp}`);
  return {
    deliveredViaSmtp: false,
    devOtp: process.env.NODE_ENV !== "production" ? otp : undefined,
  };
}
