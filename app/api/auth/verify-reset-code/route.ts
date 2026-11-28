import { NextResponse } from "next/server";
import { verifyResetCode } from "@/lib/password-reset";

export const dynamic = "force-dynamic";

// POST /api/auth/verify-reset-code
export async function POST(req: Request) {
  try {
    const { email, code } = await req.json();

    if (!email || !code) {
      return NextResponse.json({ error: "Email and code are required" }, { status: 400 });
    }

    const result = await verifyResetCode(String(email), String(code));
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Verify reset code error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
