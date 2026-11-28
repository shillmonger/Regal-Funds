import clientPromise from "@/lib/mongodb";
import crypto from "crypto";

const RESET_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;

export function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hashResetCode(code: string) {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export async function findUserByEmail(email: string) {
  const client = await clientPromise;
  const db = client.db("crypto-investment");
  return db.collection("users").findOne({
    email: { $regex: `^${escapeRegExp(email.trim())}$`, $options: "i" },
  });
}

export async function issueResetCode(user: any, code: string) {
  const client = await clientPromise;
  const db = client.db("crypto-investment");
  await db.collection("users").updateOne(
    { _id: user._id },
    {
      $set: {
        passwordResetCodeHash: hashResetCode(code),
        passwordResetExpiresAt: new Date(Date.now() + RESET_CODE_TTL_MS),
        passwordResetAttempts: 0,
      },
    }
  );
}

// Returns the user doc when the code is valid, otherwise an error message.
export async function verifyResetCode(email: string, code: string) {
  const user = await findUserByEmail(email);
  if (!user) return { error: "No account found with this email" } as const;

  const dbUser = user as any;
  const attempts = Number(dbUser.passwordResetAttempts) || 0;
  if (attempts >= MAX_ATTEMPTS) {
    return { error: "Too many attempts. Please request a new code." } as const;
  }

  const expiresAt = dbUser.passwordResetExpiresAt
    ? new Date(dbUser.passwordResetExpiresAt)
    : null;
  if (!expiresAt || expiresAt.getTime() < Date.now()) {
    return { error: "Code expired. Please request a new one." } as const;
  }

  const valid =
    dbUser.passwordResetCodeHash &&
    dbUser.passwordResetCodeHash === hashResetCode(code);

  if (!valid) {
    const client = await clientPromise;
    const db = client.db("crypto-investment");
    await db.collection("users").updateOne(
      { _id: user._id },
      { $inc: { passwordResetAttempts: 1 } }
    );
    return { error: "Invalid code. Try again." } as const;
  }

  return { user } as const;
}
