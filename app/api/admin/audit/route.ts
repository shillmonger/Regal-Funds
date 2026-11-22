import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import clientPromise from "@/lib/mongodb";

function isAdminSession(session: any) {
  return (
    (session?.user as any)?.role === "admin" ||
    (session?.user?.email && process.env.ADMIN_EMAIL && session.user.email === process.env.ADMIN_EMAIL)
  );
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isAdminSession(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const limit = Math.min(Number(searchParams.get("limit")) || 200, 1000);

    const client = await clientPromise;
    const db = client.db("crypto-investment");

    const filter: Record<string, any> = {};
    if (category && category !== "All") filter.category = category;
    if (q) {
      filter.$or = [
        { action: { $regex: q, $options: "i" } },
        { adminEmail: { $regex: q, $options: "i" } },
        { adminName: { $regex: q, $options: "i" } },
        { targetLabel: { $regex: q, $options: "i" } },
      ];
    }

    const logs = await db
      .collection("audit_logs")
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();

    const serialized = logs.map((l: any) => ({
      ...l,
      _id: l._id.toString(),
    }));

    // Categories present in the collection (for filter dropdown)
    const categories = await db
      .collection("audit_logs")
      .distinct("category");

    return NextResponse.json({ logs: serialized, categories });
  } catch (e) {
    console.error("GET /api/admin/audit error", e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
