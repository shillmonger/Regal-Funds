import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { hash } from "bcrypt";
import { verifyResetCode } from "@/lib/password-reset";

export const dynamic = "force-dynamic";

// POST /api/auth/reset-password
export async function POST(req: Request) {
  try {
    const { email, code, password } = await req.json();

    if (!email || !code || !password) {
      return NextResponse.json(
        { error: "Email, code and password are required" },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long" },
        { status: 400 }
      );
    }

    const result = await verifyResetCode(String(email), String(code));
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db("crypto-investment");
    const passwordHash = await hash(String(password), 10);

    await db.collection("users").updateOne(
      { _id: result.user._id },
      {
        $set: { passwordHash },
        $unset: {
          passwordResetCodeHash: "",
          passwordResetExpiresAt: "",
          passwordResetAttempts: "",
        },
      }
    );

    return NextResponse.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
