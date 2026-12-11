import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { generateTempPassword } from "@/lib/auth/password";
import { signInWithPassword } from "@/lib/firebase/identity";
import { writeAudit, type AuditActor } from "@/lib/data/audit";
import type { CreateAccountInput, UpdateAccountInput } from "@/lib/validation/schemas";
import type { UserRecord } from "@/types/models";

const users = () => adminDb().collection("users");
const usernames = () => adminDb().collection("usernames");
const familyMembers = () => adminDb().collection("familyMembers");

export function toUser(uid: string, d: DocumentData): UserRecord {
  return {
    uid,
    familyId: d.familyId,
    fullName: d.fullName,
    username: d.username,
    email: d.email,
    role: d.role,
    status: d.status,
    mustChangePassword: Boolean(d.mustChangePassword),
    familyMemberId: d.familyMemberId ?? null,
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
    createdBy: d.createdBy ?? null,
  };
}

export async function getUser(uid: string): Promise<UserRecord | null> {
  const snap = await users().doc(uid).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  if (data.familyId !== env.familyId) return null;
  return toUser(snap.id, data);
}

export async function listUsers(): Promise<UserRecord[]> {
  const snap = await users().where("familyId", "==", env.familyId).get();
  return snap.docs
    .map((d) => toUser(d.id, d.data()))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

async function requireUser(uid: string): Promise<UserRecord> {
  const u = await getUser(uid);
  if (!u) throw new AppError("User not found.");
  return u;
}

/** Throws unless at least one active administrator other than `exceptUid` exists. */
async function assertAnotherActiveAdmin(exceptUid: string): Promise<void> {
  const snap = await users()
    .where("familyId", "==", env.familyId)
    .where("role", "==", "admin")
    .get();
  const others = snap.docs.filter((d) => d.id !== exceptUid && d.data().status === "active");
  if (others.length === 0) {
    throw new AppError("There must always be at least one active administrator.");
  }
}

function authErrorCode(err: unknown): string {
  return (err as { code?: string })?.code ?? "";
}

/** Resolves a login identifier (username or email) to the email Firebase Auth knows. */
export async function resolveLoginEmail(identifier: string): Promise<string | null> {
  if (identifier.includes("@")) return identifier;
  const nameSnap = await usernames().doc(identifier).get();
  if (!nameSnap.exists) return null;
  const user = await getUser(nameSnap.data()!.uid as string);
  return user?.email ?? null;
}

export async function createAccount(
  actor: AuditActor,
  input: CreateAccountInput,
  opts: { mustChangePassword?: boolean } = {},
): Promise<{ uid: string; generatedPassword?: string }> {
  const mustChangePassword = opts.mustChangePassword ?? true;
  const generated = input.password ? undefined : generateTempPassword();
  const password = input.password ?? generated!;

  // Friendly pre-checks (the transaction below is the real guard against races).
  if ((await usernames().doc(input.username).get()).exists) {
    throw new AppError("That username is already taken.");
  }
  if (input.familyMemberId) {
    const fm = await familyMembers().doc(input.familyMemberId).get();
    if (!fm.exists || fm.data()!.familyId !== env.familyId) {
      throw new AppError("The selected family member profile does not exist.");
    }
    if (fm.data()!.userId) {
      throw new AppError("That family member already has a login account.");
    }
  }

  let uid: string;
  try {
    const created = await adminAuth().createUser({
      email: input.email,
      password,
      displayName: input.fullName,
      disabled: input.status === "inactive",
    });
    uid = created.uid;
  } catch (err) {
    if (authErrorCode(err) === "auth/email-already-exists") {
      throw new AppError("An account with that email already exists.");
    }
    throw err;
  }

  try {
    await adminDb().runTransaction(async (tx) => {
      const nameRef = usernames().doc(input.username);
      const fmRef = input.familyMemberId ? familyMembers().doc(input.familyMemberId) : null;
      const [nameSnap, fmSnap] = await Promise.all([tx.get(nameRef), fmRef ? tx.get(fmRef) : null]);
      if (nameSnap.exists) throw new AppError("That username is already taken.");
      if (fmSnap && fmSnap.data()?.userId) {
        throw new AppError("That family member already has a login account.");
      }
      tx.set(users().doc(uid), {
        familyId: env.familyId,
        fullName: input.fullName,
        username: input.username,
        email: input.email,
        role: input.role,
        status: input.status,
        mustChangePassword,
        familyMemberId: input.familyMemberId,
        createdBy: actor.uid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(nameRef, { uid });
      if (fmRef) tx.update(fmRef, { userId: uid, updatedAt: FieldValue.serverTimestamp() });
    });
    await adminAuth().setCustomUserClaims(uid, { role: input.role, familyId: env.familyId });
  } catch (err) {
    // Roll back the Auth user so we never leave an orphaned login behind.
    await adminAuth().deleteUser(uid).catch(() => undefined);
    throw err;
  }

  await writeAudit(actor, {
    action: "create",
    module: "users",
    description: `Created ${input.role} account "${input.username}" for ${input.fullName}`,
    targetId: uid,
  });
  return { uid, generatedPassword: generated };
}

export async function updateAccount(actor: AuditActor, input: UpdateAccountInput): Promise<void> {
  const current = await requireUser(input.uid);
  const roleChanged = current.role !== input.role;
  const emailChanged = current.email !== input.email;

  if (roleChanged && current.role === "admin") {
    if (input.uid === actor.uid) throw new AppError("You cannot change your own role.");
    await assertAnotherActiveAdmin(input.uid);
  }
  if (roleChanged && input.uid === actor.uid) {
    throw new AppError("You cannot change your own role.");
  }

  const newLink = input.familyMemberId;
  const oldLink = current.familyMemberId;
  if (newLink && newLink !== oldLink) {
    const fm = await familyMembers().doc(newLink).get();
    if (!fm.exists || fm.data()!.familyId !== env.familyId) {
      throw new AppError("The selected family member profile does not exist.");
    }
    if (fm.data()!.userId && fm.data()!.userId !== input.uid) {
      throw new AppError("That family member already has a login account.");
    }
  }

  try {
    await adminAuth().updateUser(input.uid, {
      displayName: input.fullName,
      ...(emailChanged ? { email: input.email } : {}),
    });
  } catch (err) {
    if (authErrorCode(err) === "auth/email-already-exists") {
      throw new AppError("An account with that email already exists.");
    }
    throw err;
  }

  const batch = adminDb().batch();
  batch.update(users().doc(input.uid), {
    fullName: input.fullName,
    email: input.email,
    role: input.role,
    familyMemberId: newLink,
    updatedAt: FieldValue.serverTimestamp(),
  });
  if (oldLink && oldLink !== newLink) {
    batch.update(familyMembers().doc(oldLink), {
      userId: null,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  if (newLink && newLink !== oldLink) {
    batch.update(familyMembers().doc(newLink), {
      userId: input.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();

  if (roleChanged) {
    await adminAuth().setCustomUserClaims(input.uid, { role: input.role, familyId: env.familyId });
    await adminAuth().revokeRefreshTokens(input.uid); // pick up new claims on next sign-in
  }

  const changed = [
    current.fullName !== input.fullName && "name",
    emailChanged && "email",
    roleChanged && `role (${current.role} → ${input.role})`,
    oldLink !== newLink && "family member link",
  ].filter(Boolean);
  await writeAudit(actor, {
    action: "update",
    module: "users",
    description: `Updated account "${current.username}": ${changed.join(", ") || "no changes"}`,
    targetId: input.uid,
  });
}

export async function setAccountActive(
  actor: AuditActor,
  uid: string,
  active: boolean,
): Promise<void> {
  const target = await requireUser(uid);
  if (uid === actor.uid) throw new AppError("You cannot change your own account status.");
  if (!active && target.role === "admin") await assertAnotherActiveAdmin(uid);

  await adminAuth().updateUser(uid, { disabled: !active });
  if (!active) await adminAuth().revokeRefreshTokens(uid); // kills existing sessions immediately
  await users()
    .doc(uid)
    .update({ status: active ? "active" : "inactive", updatedAt: FieldValue.serverTimestamp() });

  await writeAudit(actor, {
    action: active ? "activate" : "deactivate",
    module: "users",
    description: `${active ? "Activated" : "Deactivated"} account "${target.username}"`,
    targetId: uid,
  });
}

export async function resetAccountPassword(
  actor: AuditActor,
  uid: string,
  password?: string,
): Promise<{ generatedPassword?: string }> {
  const target = await requireUser(uid);
  if (uid === actor.uid) {
    throw new AppError("Use My Account to change your own password.");
  }
  const generated = password ? undefined : generateTempPassword();
  await adminAuth().updateUser(uid, { password: password ?? generated! });
  await adminAuth().revokeRefreshTokens(uid);
  await users()
    .doc(uid)
    .update({ mustChangePassword: true, updatedAt: FieldValue.serverTimestamp() });

  // Never log or store the password itself.
  await writeAudit(actor, {
    action: "reset-password",
    module: "users",
    description: `Reset password for "${target.username}" (must change at next login)`,
    targetId: uid,
  });
  return { generatedPassword: generated };
}

export async function deleteAccount(actor: AuditActor, uid: string): Promise<void> {
  const target = await requireUser(uid);
  if (uid === actor.uid) throw new AppError("You cannot delete your own account.");
  if (target.role === "admin") {
    throw new AppError("Change this administrator to a family member before deleting the account.");
  }

  await adminAuth()
    .deleteUser(uid)
    .catch((err) => {
      if (authErrorCode(err) !== "auth/user-not-found") throw err;
    });

  const batch = adminDb().batch();
  batch.delete(users().doc(uid));
  batch.delete(usernames().doc(target.username));
  if (target.familyMemberId) {
    batch.update(familyMembers().doc(target.familyMemberId), {
      userId: null,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();

  await writeAudit(actor, {
    action: "delete",
    module: "users",
    description: `Deleted account "${target.username}" (${target.fullName})`,
    targetId: uid,
  });
}

/**
 * Verifies the current password, sets the new one, clears the forced-change flag and
 * returns a fresh ID token so the caller can start a new session.
 */
export async function changeOwnPassword(
  user: { uid: string; email: string; fullName: string },
  currentPassword: string,
  newPassword: string,
): Promise<{ idToken: string }> {
  const check = await signInWithPassword(user.email, currentPassword);
  if (!check.ok) {
    throw new AppError(
      check.reason === "throttled"
        ? "Too many attempts. Please wait a few minutes and try again."
        : "Your current password is incorrect.",
    );
  }
  await adminAuth().updateUser(user.uid, { password: newPassword });
  await adminAuth().revokeRefreshTokens(user.uid);
  await users()
    .doc(user.uid)
    .update({ mustChangePassword: false, updatedAt: FieldValue.serverTimestamp() });

  const fresh = await signInWithPassword(user.email, newPassword);
  if (!fresh.ok) throw new AppError("Password changed. Please sign in again.");

  await writeAudit(
    { uid: user.uid, fullName: user.fullName },
    {
      action: "change-password",
      module: "auth",
      description: "Changed own password",
      targetId: user.uid,
    },
  );
  return { idToken: fresh.idToken };
}
