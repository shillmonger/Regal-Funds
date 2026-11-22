import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import clientPromise from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { logAudit, actorFromSession } from "@/lib/audit";

function isAdminSession(session: any) {
  return (
    (session?.user as any)?.role === "admin" ||
    (session?.user?.email && process.env.ADMIN_EMAIL && session.user.email === process.env.ADMIN_EMAIL)
  );
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isAdminSession(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json();
    const { status } = body as { status: "Active" | "Suspended" };
    if (!status || (status !== "Active" && status !== "Suspended")) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db("crypto-investment");

    const dbStatus = status === "Active" ? "active" : "blocked";

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
    }

    const targetUser = await db
      .collection("users")
      .findOne({ _id: new ObjectId(id) });

    await db
      .collection("users")
      .updateOne({ _id: new ObjectId(id) }, { $set: { status: dbStatus } });

    await logAudit(db, {
      ...actorFromSession(session),
      action: `User ${status === "Active" ? "activated" : "suspended"}`,
      category: "user",
      targetType: "user",
      targetId: id,
      targetLabel: targetUser?.name || targetUser?.email || id,
      details: {
        userEmail: targetUser?.email,
        from: targetUser?.status ?? null,
        to: dbStatus,
      },
    });

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("PATCH /api/admin/users/[id] error", e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isAdminSession(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const client = await clientPromise;
    const db = client.db("crypto-investment");

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
    }

    const targetUser = await db
      .collection("users")
      .findOne({ _id: new ObjectId(id) });

    await db.collection("users").deleteOne({ _id: new ObjectId(id) });

    await logAudit(db, {
      ...actorFromSession(session),
      action: "User deleted",
      category: "user",
      targetType: "user",
      targetId: id,
      targetLabel: targetUser?.name || targetUser?.email || id,
      details: {
        userEmail: targetUser?.email,
        userName: targetUser?.name,
        role: targetUser?.role,
      },
    });

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("DELETE /api/admin/users/[id] error", e);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
