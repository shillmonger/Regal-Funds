import { NextResponse } from "next/server";
import crypto from "crypto";
import { sendPasswordResetEmail } from "@/lib/email";
import { findUserByEmail, issueResetCode } from "@/lib/password-reset";

export const dynamic = "force-dynamic";

// POST /api/auth/forgot-password
export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const user = await findUserByEmail(email);

    // Always return success so we don't reveal which emails are registered
    if (user) {
      const code = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
      await issueResetCode(user, code);
      await sendPasswordResetEmail({
        to: user.email,
        userName: user.name || user.email,
        code,
      });
    }

    return NextResponse.json({
      message: "If an account exists for this email, a reset code has been sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
