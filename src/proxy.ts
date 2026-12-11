import { NextResponse, type NextRequest } from "next/server";

// Optimistic gate only: redirect visitors with no session cookie to /login.
// The cookie is NOT trusted here — real verification (signature, revocation,
// account status, role) happens in the server-side data access layer.
const PUBLIC_PATHS = ["/login", "/forgot-password"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const hasCookie = request.cookies.has("ffm_session");

  if (!isPublic && !hasCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

// Skips framework assets and the public install metadata (manifest + app icons).
// "[.]" is used instead of an escaped dot to keep the pattern unambiguous.
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon[.]ico|manifest[.]webmanifest$|icon$|apple-icon$|.*[.](?:png|jpg|jpeg|svg|ico|webp)$).*)",
  ],
};
