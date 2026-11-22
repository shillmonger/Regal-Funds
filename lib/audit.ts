import type { Db } from "mongodb";

export interface AuditEntry {
  adminId?: string | null;
  adminName?: string | null;
  adminEmail?: string | null;
  adminRole?: string | null;
  action: string;
  category:
    | "payment"
    | "withdrawal"
    | "user"
    | "role"
    | "seedphrase"
    | "email"
    | "investment"
    | "system"
    | string;
  targetType?: string;
  targetId?: string | null;
  targetLabel?: string | null;
  details?: Record<string, any>;
  ip?: string | null;
}

/**
 * Writes an entry to the `audit_logs` collection.
 * Never throws — auditing must not break the main action.
 */
export async function logAudit(db: Db, entry: AuditEntry): Promise<void> {
  try {
    await db.collection("audit_logs").insertOne({
      adminId: entry.adminId ?? null,
      adminName: entry.adminName ?? null,
      adminEmail: entry.adminEmail ?? null,
      adminRole: entry.adminRole ?? null,
      action: entry.action,
      category: entry.category,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      targetLabel: entry.targetLabel ?? null,
      details: entry.details ?? {},
      ip: entry.ip ?? null,
      createdAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error("audit_logs insert failed:", e);
  }
}

export function actorFromSession(session: any) {
  return {
    adminId: session?.user?.id ?? null,
    adminName: session?.user?.name ?? null,
    adminEmail: session?.user?.email ?? null,
    adminRole: (session?.user as any)?.role ?? null,
  };
}
