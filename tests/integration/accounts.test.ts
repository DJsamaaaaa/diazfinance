import { beforeAll, describe, expect, it } from "vitest";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { signInWithPassword } from "@/lib/firebase/identity";
import {
  changeOwnPassword,
  createAccount,
  deleteAccount,
  getUser,
  resetAccountPassword,
  resolveLoginEmail,
  setAccountActive,
  updateAccount,
} from "@/lib/data/accounts";
import { createFamilyMember, getFamilyMember } from "@/lib/data/family-members";
import { AppError } from "@/lib/errors";
import { createAccountSchema } from "@/lib/validation/schemas";

const run = Date.now().toString(36);
const PW = "Sturdy-pass-123";
let admin: { uid: string; fullName: string };

function input(over: Record<string, unknown> = {}) {
  return createAccountSchema.parse({
    fullName: "Test Person",
    username: `user${Math.random().toString(36).slice(2, 8)}`,
    email: `u${Math.random().toString(36).slice(2, 8)}.${run}@example.com`,
    role: "member",
    status: "active",
    password: PW,
    ...over,
  });
}

async function expectApp(promise: Promise<unknown>, pattern: RegExp) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AppError);
  expect((err as AppError).message).toMatch(pattern);
}

beforeAll(async () => {
  const a = await createAccount(
    { uid: "system", fullName: "System" },
    input({ fullName: "The Admin", role: "admin", username: `theadmin${run}` }),
    { mustChangePassword: false },
  );
  admin = { uid: a.uid, fullName: "The Admin" };
});

describe("createAccount", () => {
  it("creates an Auth user, profile, username index and claims; never stores the password", async () => {
    const i = input();
    const { uid, generatedPassword } = await createAccount(admin, i);
    expect(generatedPassword).toBeUndefined(); // admin supplied it

    const user = await getUser(uid);
    expect(user).toMatchObject({ username: i.username, role: "member", status: "active", mustChangePassword: true });
    expect(JSON.stringify(user)).not.toContain(PW);

    const doc = (await adminDb().collection("users").doc(uid).get()).data()!;
    expect(Object.values(doc)).not.toContain(PW);

    const authUser = await adminAuth().getUser(uid);
    expect(authUser.customClaims).toMatchObject({ role: "member" });
    expect(await resolveLoginEmail(i.username)).toBe(i.email);
  });

  it("generates a strong temporary password when none is given", async () => {
    const { uid, generatedPassword } = await createAccount(admin, input({ password: "" }));
    expect(generatedPassword).toMatch(/^.{14}$/);
    const email = (await getUser(uid))!.email;
    expect((await signInWithPassword(email, generatedPassword!)).ok).toBe(true);
  });

  it("rejects a duplicate username and leaves no orphan Auth user", async () => {
    const first = input();
    await createAccount(admin, first);
    const dup = input({ username: first.username });
    await expectApp(createAccount(admin, dup), /username is already taken/i);
    await expect(adminAuth().getUserByEmail(dup.email)).rejects.toBeTruthy();
  });

  it("rejects a duplicate email", async () => {
    const first = input();
    await createAccount(admin, first);
    await expectApp(createAccount(admin, input({ email: first.email })), /email already exists/i);
  });

  it("links a family member profile once, and not twice", async () => {
    const fmId = await createFamilyMember(admin, {
      fullName: "Linked Kid",
      relationship: "Son",
      phone: "",
      email: "",
      status: "active",
    });
    const { uid } = await createAccount(admin, input({ familyMemberId: fmId }));
    expect((await getFamilyMember(fmId))!.userId).toBe(uid);
    await expectApp(createAccount(admin, input({ familyMemberId: fmId })), /already has a login/i);
  });
});

describe("login & session prerequisites", () => {
  it("verifies passwords through Firebase Auth", async () => {
    const i = input();
    await createAccount(admin, i);
    expect((await signInWithPassword(i.email, PW)).ok).toBe(true);
    expect(await signInWithPassword(i.email, "wrong-password-1")).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("returns null for unknown usernames", async () => {
    expect(await resolveLoginEmail("nobody-here")).toBeNull();
  });
});

describe("deactivation", () => {
  it("blocks sign-in immediately and revokes existing sessions; reactivation restores it", async () => {
    const i = input();
    const { uid } = await createAccount(admin, i);
    const before = await signInWithPassword(i.email, PW);
    expect(before.ok).toBe(true);
    if (!before.ok) return;
    const cookie = await adminAuth().createSessionCookie(before.idToken, { expiresIn: 3600_000 });
    await expect(adminAuth().verifySessionCookie(cookie, true)).resolves.toBeTruthy();

    await setAccountActive(admin, uid, false);
    expect((await getUser(uid))!.status).toBe("inactive");
    expect(await signInWithPassword(i.email, PW)).toMatchObject({ ok: false, reason: "disabled" });
    await expect(adminAuth().verifySessionCookie(cookie, true)).rejects.toBeTruthy();

    await setAccountActive(admin, uid, true);
    expect((await signInWithPassword(i.email, PW)).ok).toBe(true);
  });

  it("cannot deactivate yourself or the last active administrator", async () => {
    await expectApp(setAccountActive(admin, admin.uid, false), /your own account status/i);
    const { uid: other } = await createAccount(admin, input({ role: "admin" }));
    await setAccountActive({ uid: other, fullName: "Other" }, admin.uid, false); // another admin remains → allowed
    await expectApp(setAccountActive({ uid: "someone", fullName: "x" }, other, false), /at least one active administrator/i);
    await setAccountActive({ uid: other, fullName: "Other" }, admin.uid, true); // restore
  });
});

describe("role changes", () => {
  it("cannot change your own role; changes claims for others", async () => {
    await expectApp(
      updateAccount(admin, { uid: admin.uid, fullName: "The Admin", email: (await getUser(admin.uid))!.email, role: "member", familyMemberId: null }),
      /own role/i,
    );
    const i = input();
    const { uid } = await createAccount(admin, i);
    await updateAccount(admin, { uid, fullName: "Promoted", email: i.email, role: "admin", familyMemberId: null });
    expect((await getUser(uid))!.role).toBe("admin");
    expect((await adminAuth().getUser(uid)).customClaims).toMatchObject({ role: "admin" });
  });

  it("moves a family-member link atomically", async () => {
    const mk = (n: string) =>
      createFamilyMember(admin, { fullName: n, relationship: "Other", phone: "", email: "", status: "active" });
    const [a, b] = [await mk("A"), await mk("B")];
    const i = input({ familyMemberId: a });
    const { uid } = await createAccount(admin, i);
    await updateAccount(admin, { uid, fullName: "Test Person", email: i.email, role: "member", familyMemberId: b });
    expect((await getFamilyMember(a))!.userId).toBeNull();
    expect((await getFamilyMember(b))!.userId).toBe(uid);
  });
});

describe("password management", () => {
  it("admin reset forces a change and invalidates old sessions", async () => {
    const i = input();
    const { uid } = await createAccount(admin, i);
    await changeOwnPassword({ uid, email: i.email, fullName: i.fullName }, PW, "Brand-new-pass-9"); // clears first-login flag
    expect((await getUser(uid))!.mustChangePassword).toBe(false);

    const old = await signInWithPassword(i.email, "Brand-new-pass-9");
    if (!old.ok) throw new Error("sign-in failed");
    const cookie = await adminAuth().createSessionCookie(old.idToken, { expiresIn: 3600_000 });

    // Firebase records revocation with 1-second precision (valid iff auth_time >= revokedAt),
    // so a session minted in the same second as the reset is not distinguishable. Wait it out.
    await new Promise((r) => setTimeout(r, 1500));
    const { generatedPassword } = await resetAccountPassword(admin, uid);
    expect((await getUser(uid))!.mustChangePassword).toBe(true);
    expect((await signInWithPassword(i.email, generatedPassword!)).ok).toBe(true);
    expect((await signInWithPassword(i.email, "Brand-new-pass-9")).ok).toBe(false);
    await expect(adminAuth().verifySessionCookie(cookie, true)).rejects.toBeTruthy();
  });

  it("changeOwnPassword requires the correct current password", async () => {
    const i = input();
    const { uid } = await createAccount(admin, i);
    await expectApp(
      changeOwnPassword({ uid, email: i.email, fullName: i.fullName }, "not-my-password-1", "Another-pass-77"),
      /current password is incorrect/i,
    );
    const { idToken } = await changeOwnPassword({ uid, email: i.email, fullName: i.fullName }, PW, "Another-pass-77");
    expect(idToken).toBeTruthy();
    expect((await getUser(uid))!.mustChangePassword).toBe(false);
  });

  it("an admin cannot reset their own password via the admin path", async () => {
    await expectApp(resetAccountPassword(admin, admin.uid), /my account/i);
  });
});

describe("audit logging", () => {
  it("records account actions without any secret", async () => {
    const i = input();
    const { uid } = await createAccount(admin, i);
    await resetAccountPassword(admin, uid, "Super-secret-pw-42");
    const snap = await adminDb().collection("auditLogs").where("targetId", "==", uid).get();
    const entries = snap.docs.map((d) => d.data());
    expect(entries.map((e) => e.action).sort()).toEqual(["create", "reset-password"]);
    expect(JSON.stringify(entries)).not.toContain("Super-secret-pw-42");
    expect(JSON.stringify(entries)).not.toContain(PW);
    expect(entries.every((e) => e.userId === admin.uid && e.userName === "The Admin")).toBe(true);
  });
});

describe("deleteAccount", () => {
  it("removes login, profile and username index, and unlinks the family member", async () => {
    const fmId = await createFamilyMember(admin, { fullName: "Gone", relationship: "Other", phone: "", email: "", status: "active" });
    const i = input({ familyMemberId: fmId });
    const { uid } = await createAccount(admin, i);
    await deleteAccount(admin, uid);
    expect(await getUser(uid)).toBeNull();
    expect(await resolveLoginEmail(i.username)).toBeNull();
    expect((await getFamilyMember(fmId))!.userId).toBeNull();
    await expect(adminAuth().getUser(uid)).rejects.toBeTruthy();
  });

  it("refuses to delete yourself or an administrator", async () => {
    await expectApp(deleteAccount(admin, admin.uid), /your own account/i);
    const { uid } = await createAccount(admin, input({ role: "admin" }));
    await expectApp(deleteAccount(admin, uid), /before deleting/i);
  });
});
