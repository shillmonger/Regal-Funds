import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { ObjectId } from "mongodb";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import clientPromise from "@/lib/mongodb";
import { logAudit, actorFromSession } from "@/lib/audit";

export const dynamic = "force-dynamic";

function isAdminSession(session: any) {
  return (
    (session?.user as any)?.role === "admin" ||
    (session?.user?.email && process.env.ADMIN_EMAIL && session.user.email === process.env.ADMIN_EMAIL)
  );
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;

async function accrueInvestment(db: any, inv: any, now: Date) {
  const amount = Number(inv.amount) || 0;
  const dailyPercent = Number(inv.dailyPercent ?? 0.10);
  const durationDays = Number(inv.durationDays ?? 30);
  const daysAccrued = Number(inv.daysAccrued ?? 0);

  const approvedAt = inv.approvedAt ? new Date(inv.approvedAt) : now;
  const lastAccruedAt = inv.lastAccruedAt ? new Date(inv.lastAccruedAt) : approvedAt;

  const elapsedDays = Math.floor((now.getTime() - lastAccruedAt.getTime()) / MS_PER_DAY);
  const remaining = Math.max(0, durationDays - daysAccrued);
  const days = Math.min(elapsedDays, remaining);

  const hoursSinceApproval = (now.getTime() - approvedAt.getTime()) / MS_PER_HOUR;

  // Nothing to credit — but still unlock withdrawal if eligible (mirrors cron)
  if (days <= 0) {
    const shouldUnlock =
      !inv.canWithdraw &&
      ((daysAccrued === 0 && hoursSinceApproval >= 24) || daysAccrued >= 1);

    if (shouldUnlock) {
      await db.collection("investments").updateOne(
        { _id: inv._id },
        {
          $set: {
            canWithdraw: true,
            firstPayoutDate: inv.firstPayoutDate || now.toISOString(),
          },
        }
      );
      return { investmentId: inv._id.toString(), days: 0, amount: 0, unlocked: true };
    }
    return { investmentId: inv._id.toString(), days: 0, amount: 0, skipped: true };
  }

  const earnings = days * amount * dailyPercent;
  const isFirstPayout = daysAccrued === 0;

  await db.collection("investments").updateOne(
    { _id: inv._id },
    {
      $inc: { earnings, daysAccrued: days },
      $set: {
        lastAccruedAt: now.toISOString(),
        canWithdraw: true,
        ...(isFirstPayout ? { firstPayoutDate: now.toISOString() } : {}),
      },
    }
  );

  await db.collection("earnings_logs").insertOne({
    userId: inv.userId,
    investmentId: inv._id,
    amount: earnings,
    days,
    dailyPercent,
    createdAt: now.toISOString(),
    type: isFirstPayout ? "first_roi" : "roi",
    planName: inv.planName,
  });

  if (earnings > 0) {
    try {
      await db.collection("users").updateOne(
        { _id: new ObjectId(String(inv.userId)) },
        { $inc: { balance: earnings, totalEarnings: earnings } }
      );
    } catch (e) {
      console.error("Failed to credit user balance:", inv.userId, e);
    }
  }

  return { investmentId: inv._id.toString(), days, amount: earnings, type: isFirstPayout ? "first_roi" : "roi" };
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isAdminSession(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const investmentId = body?.investmentId as string | undefined;
    const accrueAll = body?.all === true;

    if (!investmentId && !accrueAll) {
      return NextResponse.json({ error: "Provide investmentId or all: true" }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db("crypto-investment");
    const now = new Date();

    let targets: any[] = [];

    if (investmentId) {
      const inv = await db
        .collection("investments")
        .findOne({ _id: new ObjectId(investmentId) });
      if (!inv) return NextResponse.json({ error: "Investment not found" }, { status: 404 });
      targets = [inv];
    } else {
      targets = await db
        .collection("investments")
        .find({
          status: "Active",
          $expr: { $lt: ["$daysAccrued", "$durationDays"] },
        })
        .toArray();
    }

    const results: any[] = [];
    let totalCredited = 0;

    for (const inv of targets) {
      try {
        const res = await accrueInvestment(db, inv, now);
        results.push(res);
        totalCredited += Number(res.amount) || 0;
      } catch (err) {
        console.error("Error accruing investment:", inv._id, err);
        results.push({ investmentId: inv._id.toString(), error: "Failed to accrue" });
      }
    }

    const processed = results.filter((r) => (r.days ?? 0) > 0).length;

    await logAudit(db, {
      ...actorFromSession(session),
      action: accrueAll ? "Manual ROI accrual (all investments)" : "Manual ROI accrual (single investment)",
      category: "investment",
      targetType: "investment",
      targetId: investmentId ?? null,
      targetLabel: accrueAll ? `${processed} investments` : (targets[0]?.planName ?? investmentId),
      details: {
        scope: accrueAll ? "all" : "single",
        processed,
        totalCredited,
        results: results.slice(0, 100),
      },
    });

    return NextResponse.json({
      success: true,
      processed,
      totalCredited,
      results,
    });
  } catch (e) {
    console.error("POST /api/admin/investments/accrue error", e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
