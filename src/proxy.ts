import { NextResponse, type NextRequest } from "next/server";

// Two jobs, both cheap and neither a security boundary on its own:
//  1. Optimistic gate: redirect visitors with no session cookie to /login. The cookie is NOT
//     trusted here — real verification (signature, revocation, account status, role) happens in
//     the server-side data access layer.
//  2. Sets a per-request Content-Security-Policy with a nonce, so only scripts Next.js itself
//     emits can run. The other security headers are static and live in next.config.ts.
const PUBLIC_PATHS = ["/login", "/forgot-password"];

function contentSecurityPolicy(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes (charts, popovers) need 'unsafe-inline'; scripts stay strict.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Deliberately no `upgrade-insecure-requests`: the app is also used over plain http on a home network.
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const hasCookie = request.cookies.has("ffm_session");

  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);

  if (!isPublic && !hasCookie) {
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    redirect.headers.set("Content-Security-Policy", csp);
    return redirect;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

// Skips framework assets and the public install metadata (manifest + app icons).
// "[.]" is used instead of an escaped dot to keep the pattern unambiguous.
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon[.]ico|manifest[.]webmanifest$|icon$|apple-icon$|.*[.](?:png|jpg|jpeg|svg|ico|webp)$).*)",
  ],
};
