import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import clientPromise from "@/lib/mongodb";

function isAdminSession(session: any) {
  return (
    (session?.user as any)?.role === "admin" ||
    (session?.user?.email && process.env.ADMIN_EMAIL && session.user.email === process.env.ADMIN_EMAIL)
  );
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isAdminSession(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const client = await clientPromise;
    const db = client.db("crypto-investment");

    const investments = await db
      .collection("investments")
      .find({})
      .sort({ approvedAt: -1 })
      .toArray();

    const now = new Date();

    const serialized = investments.map((inv: any) => {
      const amount = Number(inv.amount) || 0;
      const dailyPercent = Number(inv.dailyPercent ?? 0.10);
      const durationDays = Number(inv.durationDays ?? 30);
      const daysAccrued = Number(inv.daysAccrued ?? 0);
      const approvedAt = inv.approvedAt ? new Date(inv.approvedAt) : now;
      const lastAccruedAt = inv.lastAccruedAt ? new Date(inv.lastAccruedAt) : approvedAt;

      const elapsedDays = Math.floor((now.getTime() - lastAccruedAt.getTime()) / MS_PER_DAY);
      const remaining = Math.max(0, durationDays - daysAccrued);
      const missedDays = inv.status === "Active" ? Math.max(0, Math.min(elapsedDays, remaining)) : 0;
      const nextAccrualAmount = missedDays * amount * dailyPercent;

      return {
        ...inv,
        _id: inv._id.toString(),
        amount,
        dailyPercent,
        durationDays,
        daysAccrued,
        earnings: Number(inv.earnings) || 0,
        missedDays,
        nextAccrualAmount,
        hoursSinceLastAccrual: Math.floor((now.getTime() - lastAccruedAt.getTime()) / 36e5),
        approvedAt: approvedAt.toISOString(),
        lastAccruedAt: lastAccruedAt.toISOString(),
      };
    });

    return NextResponse.json({ investments: serialized });
  } catch (e) {
    console.error("GET /api/admin/investments error", e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
