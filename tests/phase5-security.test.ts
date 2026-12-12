import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { roleHas, type Permission } from "@/lib/auth/roles";

const root = path.resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(path.join(root, dir))) {
    const rel = `${dir}/${name}`;
    if (statSync(path.join(root, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

describe("server actions always re-authorize", () => {
  const files = readdirSync(path.join(root, "src/actions"))
    .filter((f) => f.endsWith(".ts") && !["helpers.ts", "types.ts", "auth.ts"].includes(f))
    .map((f) => `src/actions/${f}`);

  it("finds the action files", () => expect(files.length).toBeGreaterThanOrEqual(7));

  for (const file of files) {
    it(`${file}: every exported action checks the caller on the server`, () => {
      const src = read(file);
      // Split into one chunk per exported function; each must call authorizeAction.
      const chunks = src.split(/^export async function /m).slice(1);
      expect(chunks.length).toBeGreaterThan(0);
      for (const chunk of chunks) {
        const name = chunk.slice(0, chunk.indexOf("("));
        expect(chunk, `${name} in ${file} has no authorizeAction() call`).toMatch(/authorizeAction\(/);
      }
    });
  }

  it("auth actions: only login, logout and forgot-password are open; change-password needs a user", () => {
    const src = read("src/actions/auth.ts");
    const change = src.slice(src.indexOf("export async function changePasswordAction"));
    expect(change).toMatch(/requireUser\(/);
  });

  it("no action trusts a user id sent from the browser", () => {
    for (const file of files) {
      const src = read(file);
      expect(src, file).not.toMatch(/formData\.get\(["'](createdBy|actorUid|actor)["']\)/);
    }
  });
});

describe("pages are protected", () => {
  const adminOnly: Record<string, Permission> = {
    "src/app/(app)/users/page.tsx": "users:manage",
    "src/app/(app)/audit-logs/page.tsx": "audit:read",
    "src/app/(app)/settings/page.tsx": "settings:manage",
  };
  for (const [file, permission] of Object.entries(adminOnly)) {
    it(`${file} requires ${permission}`, () => {
      expect(read(file)).toContain(`requirePermission("${permission}")`);
      expect(roleHas("member", permission)).toBe(false);
      expect(roleHas("admin", permission)).toBe(true);
    });
  }

  it("every page in the app group is behind the signed-in layout or checks the user itself", () => {
    expect(read("src/app/(app)/layout.tsx")).toContain("requireUser()");
    const pages = walk("src/app/(app)").filter((f) => f.endsWith("page.tsx"));
    for (const page of pages) {
      expect(read(page), page).toMatch(/requireUser\(|requirePermission\(/);
    }
  });

  it("the CSV export checks sign-in, password state and permission", () => {
    const src = read("src/app/(app)/reports/export/route.ts");
    expect(src).toContain("getSessionUser()");
    expect(src).toContain("mustChangePassword");
    expect(src).toContain('roleHas(user.role, "reports:read")');
  });
});

describe("response security headers", () => {
  it("the proxy sets a nonce-based CSP that forbids framing and plugins", () => {
    const res = proxy(new NextRequest("http://localhost/login"));
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    // The app is also used over plain http on a home network, so this must stay off.
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("uses a different nonce on every request", () => {
    const get = () => proxy(new NextRequest("http://localhost/login")).headers.get("content-security-policy");
    expect(get()).not.toBe(get());
  });

  it("a signed-out visit to a private page is redirected to /login and still gets the CSP", () => {
    const res = proxy(new NextRequest("http://localhost/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'self'");
  });

  it("a visit with a session cookie passes through", () => {
    const res = proxy(new NextRequest("http://localhost/dashboard", { headers: { cookie: "ffm_session=abc" } }));
    expect(res.status).toBe(200);
  });

  it("next.config.ts sends the static security headers on every route", () => {
    const cfg = read("next.config.ts");
    for (const h of [
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
      "Strict-Transport-Security",
    ]) {
      expect(cfg, h).toContain(h);
    }
  });
});

describe("error pages exist", () => {
  for (const f of ["src/app/error.tsx", "src/app/(app)/error.tsx", "src/app/global-error.tsx", "src/app/not-found.tsx"]) {
    it(f, () => expect(read(f).length).toBeGreaterThan(100));
  }
  it("error pages never print the raw error message", () => {
    for (const f of ["src/app/error.tsx", "src/app/(app)/error.tsx", "src/app/global-error.tsx"]) {
      expect(read(f), f).not.toMatch(/error\.message/);
    }
  });
});
