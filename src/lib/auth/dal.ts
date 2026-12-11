import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { readSessionCookie } from "@/lib/auth/session";
import { roleHas, type Permission } from "@/lib/auth/roles";
import { AppError } from "@/lib/errors";
import type { SessionUser } from "@/types/models";

/**
 * The single place that turns a request's cookie into a trusted user.
 *  1. Verifies the Firebase session cookie, including revocation/disabled checks
 *     (so deactivation and password resets take effect immediately).
 *  2. Loads the user profile from Firestore — the source of truth for role/status.
 * Memoized per request render with React.cache.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const cookie = await readSessionCookie();
  if (!cookie) return null;

  let uid: string;
  try {
    uid = (await adminAuth().verifySessionCookie(cookie, true)).uid;
  } catch {
    return null;
  }

  const snap = await adminDb().collection("users").doc(uid).get();
  if (!snap.exists) return null;
  const d = snap.data()!;
  if (d.status !== "active" || d.familyId !== env.familyId) return null;

  return {
    uid,
    familyId: d.familyId,
    fullName: d.fullName,
    username: d.username,
    email: d.email,
    role: d.role,
    mustChangePassword: Boolean(d.mustChangePassword),
    familyMemberId: d.familyMemberId ?? null,
  };
});

type RequireOptions = {
  /** Only the change-password screen/action may be used while a temp password is active. */
  allowPasswordChange?: boolean;
};

/** Page/action guard: redirects to /login when signed out, /change-password when forced. */
export async function requireUser(opts: RequireOptions = {}): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !opts.allowPasswordChange) redirect("/change-password");
  return user;
}

/** Same as requireUser, plus a server-side permission check. */
export async function requirePermission(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!roleHas(user.role, permission)) redirect("/dashboard");
  return user;
}

/**
 * For server actions: throws a user-facing error instead of redirecting when the
 * caller lacks the permission, so the UI can show a message.
 */
export async function authorizeAction(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!roleHas(user.role, permission)) {
    throw new AppError("You do not have permission to do that.");
  }
  return user;
}
