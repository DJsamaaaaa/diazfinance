import "server-only";
import { env } from "@/lib/env";

// Password verification and reset emails use the Firebase Auth REST API so the
// browser never needs the Firebase client SDK. The Web API key stays on the server.

function endpoint(method: string): string {
  const key = encodeURIComponent(env.webApiKey);
  if (env.authEmulatorHost) {
    return `http://${env.authEmulatorHost}/identitytoolkit.googleapis.com/v1/accounts:${method}?key=${key}`;
  }
  return `https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${key}`;
}

export type SignInResult =
  | { ok: true; idToken: string; uid: string }
  | { ok: false; reason: "invalid" | "disabled" | "throttled" | "error" };

export async function signInWithPassword(email: string, password: string): Promise<SignInResult> {
  try {
    const res = await fetch(endpoint("signInWithPassword"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
      cache: "no-store",
    });
    const data = (await res.json()) as {
      idToken?: string;
      localId?: string;
      error?: { message?: string };
    };
    if (res.ok && data.idToken && data.localId) {
      return { ok: true, idToken: data.idToken, uid: data.localId };
    }
    const msg = data.error?.message ?? "";
    if (msg.startsWith("USER_DISABLED")) return { ok: false, reason: "disabled" };
    if (msg.startsWith("TOO_MANY_ATTEMPTS")) return { ok: false, reason: "throttled" };
    if (
      msg.startsWith("INVALID_PASSWORD") ||
      msg.startsWith("EMAIL_NOT_FOUND") ||
      msg.startsWith("INVALID_LOGIN_CREDENTIALS")
    ) {
      return { ok: false, reason: "invalid" };
    }
    return { ok: false, reason: "error" };
  } catch {
    return { ok: false, reason: "error" };
  }
}

/** Asks Firebase to email a password-reset link. Always resolves; callers must not reveal whether the email exists. */
export async function sendPasswordResetEmail(email: string): Promise<void> {
  try {
    await fetch(endpoint("sendOobCode"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType: "PASSWORD_RESET", email }),
      cache: "no-store",
    });
  } catch {
    // Swallow: the response to the user is identical either way.
  }
}
