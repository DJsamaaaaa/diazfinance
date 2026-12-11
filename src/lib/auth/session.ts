import "server-only";
import { cookies, headers } from "next/headers";
import { adminAuth } from "@/lib/firebase/admin";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "ffm_session";

/**
 * The cookie is Secure only when the request really arrived over HTTPS (hosts such as
 * Vercel set x-forwarded-proto). A blanket "Secure in production" breaks plain-http use
 * such as opening a locally built app from a phone on the home network: the browser
 * silently discards the cookie and every page bounces back to /login.
 */
async function isHttps(): Promise<boolean> {
  const proto = (await headers()).get("x-forwarded-proto");
  return proto?.split(",")[0].trim() === "https";
}

/** Exchanges a freshly verified ID token for a server-managed session cookie. */
export async function createSessionCookie(idToken: string): Promise<void> {
  const expiresIn = env.sessionDays * 24 * 60 * 60 * 1000;
  const value = await adminAuth().createSessionCookie(idToken, { expiresIn });
  (await cookies()).set(SESSION_COOKIE, value, {
    httpOnly: true,
    secure: await isHttps(),
    sameSite: "lax",
    path: "/",
    maxAge: expiresIn / 1000,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function readSessionCookie(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}
