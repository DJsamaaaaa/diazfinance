import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, addDoc } from "firebase/firestore";

const FAMILY = "fam-a";
let env: RulesTestEnvironment;

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080").split(":");
  env = await initializeTestEnvironment({
    projectId: "demo-diazfinance-rules",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host, port: Number(port) },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const user = (name: string, role: string, status = "active", familyId = FAMILY) =>
      ({ familyId, fullName: name, username: name, email: `${name}@x.com`, role, status, mustChangePassword: false });
    await setDoc(doc(db, "users/admin1"), user("admin1", "admin"));
    await setDoc(doc(db, "users/member1"), user("member1", "member"));
    await setDoc(doc(db, "users/member2"), user("member2", "member"));
    await setDoc(doc(db, "users/ghost"), user("ghost", "member", "inactive"));
    await setDoc(doc(db, "users/otherAdmin"), user("otherAdmin", "admin", "active", "fam-b"));
    await setDoc(doc(db, "familyMembers/fm1"), { familyId: FAMILY, fullName: "Kid" });
    await setDoc(doc(db, "familyMembers/fmB"), { familyId: "fam-b", fullName: "Stranger" });
    await setDoc(doc(db, "auditLogs/log1"), { familyId: FAMILY, action: "create" });
    await setDoc(doc(db, "usernames/member1"), { uid: "member1" });
    await setDoc(doc(db, `financialSettings/${FAMILY}`), { familyId: FAMILY });
    for (const c of ["incomeTransactions", "expenses", "bills", "billInstances", "billPayments", "savingsTransactions", "savingsGoals", "memberRequests", "memberRepayments", "billRequests", "billPaymentRequests"]) {
      await setDoc(doc(db, c + "/a1"), { familyId: FAMILY, amount: 100 });
      await setDoc(doc(db, c + "/b1"), { familyId: "fam-b", amount: 100 });
    }
    await setDoc(doc(db, "budgets/t1"), { familyId: FAMILY });
  });
});

const as = (uid: string, role: string, familyId = FAMILY) =>
  env.authenticatedContext(uid, { role, familyId }).firestore();

describe("unauthenticated and malformed identities", () => {
  it("cannot read or write anything", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "familyMembers/fm1")));
    await assertFails(getDoc(doc(db, "users/admin1")));
    await assertFails(setDoc(doc(db, "familyMembers/new"), { familyId: FAMILY }));
  });

  it("a signed-in user without role/family claims is denied", async () => {
    const db = env.authenticatedContext("member1").firestore();
    await assertFails(getDoc(doc(db, "familyMembers/fm1")));
  });

  it("an unknown role claim is denied", async () => {
    await assertFails(getDoc(doc(as("member1", "superuser"), "familyMembers/fm1")));
  });
});

describe("family member (active)", () => {
  it("reads family members in their own family only", async () => {
    const db = as("member1", "member");
    await assertSucceeds(getDoc(doc(db, "familyMembers/fm1")));
    await assertFails(getDoc(doc(db, "familyMembers/fmB")));
  });

  it("reads their own user profile but not others'", async () => {
    const db = as("member1", "member");
    await assertSucceeds(getDoc(doc(db, "users/member1")));
    await assertFails(getDoc(doc(db, "users/member2")));
    await assertFails(getDoc(doc(db, "users/admin1")));
  });

  it("cannot list the users collection", async () => {
    await assertFails(getDocs(query(collection(as("member1", "member"), "users"), where("familyId", "==", FAMILY))));
  });

  it("cannot read audit logs or the username index", async () => {
    const db = as("member1", "member");
    await assertFails(getDoc(doc(db, "auditLogs/log1")));
    await assertFails(getDoc(doc(db, "usernames/member1")));
  });

  it("cannot promote themselves or edit any account", async () => {
    const db = as("member1", "member");
    await assertFails(updateDoc(doc(db, "users/member1"), { role: "admin" }));
    await assertFails(updateDoc(doc(db, "users/member1"), { status: "active", mustChangePassword: false }));
    await assertFails(setDoc(doc(db, "users/member1"), { role: "admin", familyId: FAMILY, status: "active" }));
    await assertFails(setDoc(doc(db, "users/brandnew"), { role: "member", familyId: FAMILY, status: "active" }));
    await assertFails(deleteDoc(doc(db, "users/member2")));
  });

  it("cannot write family members, audit logs or settings", async () => {
    const db = as("member1", "member");
    await assertFails(setDoc(doc(db, "familyMembers/x"), { familyId: FAMILY }));
    await assertFails(updateDoc(doc(db, "familyMembers/fm1"), { fullName: "Hacked" }));
    await assertFails(addDoc(collection(db, "auditLogs"), { familyId: FAMILY }));
    await assertFails(updateDoc(doc(db, `financialSettings/${FAMILY}`), { currency: "USD" }));
  });

  it("can read their family's settings document", async () => {
    await assertSucceeds(getDoc(doc(as("member1", "member"), `financialSettings/${FAMILY}`)));
  });
});

describe("administrator", () => {
  it("reads users and audit logs in their own family", async () => {
    const db = as("admin1", "admin");
    await assertSucceeds(getDoc(doc(db, "users/member1")));
    await assertSucceeds(getDoc(doc(db, "auditLogs/log1")));
    await assertSucceeds(getDocs(query(collection(db, "users"), where("familyId", "==", FAMILY))));
  });

  it("still cannot write from the client (all writes go through the server)", async () => {
    const db = as("admin1", "admin");
    await assertFails(updateDoc(doc(db, "users/member1"), { role: "admin" }));
    await assertFails(setDoc(doc(db, "users/new"), { familyId: FAMILY }));
    await assertFails(deleteDoc(doc(db, "auditLogs/log1")));
    await assertFails(updateDoc(doc(db, "auditLogs/log1"), { action: "tampered" }));
    await assertFails(addDoc(collection(db, "auditLogs"), { familyId: FAMILY }));
  });

  it("cannot read another family's data", async () => {
    const db = as("admin1", "admin");
    await assertFails(getDoc(doc(db, "users/otherAdmin")));
    await assertFails(getDoc(doc(db, "familyMembers/fmB")));
  });

  it("cannot read the username index", async () => {
    await assertFails(getDoc(doc(as("admin1", "admin"), "usernames/member1")));
  });
});

describe("deactivated account", () => {
  it("loses read access immediately even with a still-valid token", async () => {
    const db = as("ghost", "member");
    await assertFails(getDoc(doc(db, "familyMembers/fm1")));
    await assertFails(getDoc(doc(db, "users/ghost")));
  });
});

describe("default deny", () => {
  it("collections without explicit rules are closed to everyone", async () => {
    for (const [uid, role] of [["admin1", "admin"], ["member1", "member"]] as const) {
      const db = as(uid, role);
      await assertFails(getDoc(doc(db, "budgets/t1")));
      await assertFails(setDoc(doc(db, "budgets/t2"), { familyId: FAMILY }));
      await assertFails(getDoc(doc(db, "somethingElse/x")));
    }
  });
});

describe("financial records (income, expenses, bills, instances, payments)", () => {
  const COLLECTIONS = ["incomeTransactions", "expenses", "bills", "billInstances", "billPayments", "savingsTransactions", "savingsGoals"];

  it("active family members and admins can read their own family's records", async () => {
    for (const [uid, role] of [["admin1", "admin"], ["member1", "member"]] as const) {
      for (const c of COLLECTIONS) await assertSucceeds(getDoc(doc(as(uid, role), c + "/a1")));
    }
  });

  it("nobody can write from the client, not even an admin", async () => {
    for (const [uid, role] of [["admin1", "admin"], ["member1", "member"]] as const) {
      const db = as(uid, role);
      for (const c of COLLECTIONS) {
        await assertFails(setDoc(doc(db, c + "/new"), { familyId: FAMILY, amount: 1 }));
        await assertFails(updateDoc(doc(db, c + "/a1"), { amount: 999999 }));
        await assertFails(deleteDoc(doc(db, c + "/a1")));
      }
    }
  });

  it("cannot read another family's records", async () => {
    for (const c of COLLECTIONS) await assertFails(getDoc(doc(as("admin1", "admin"), c + "/b1")));
  });

  it("a deactivated account cannot read them", async () => {
    for (const c of COLLECTIONS) await assertFails(getDoc(doc(as("ghost", "member"), c + "/a1")));
  });

  it("unauthenticated users cannot read them", async () => {
    const db = env.unauthenticatedContext().firestore();
    for (const c of COLLECTIONS) await assertFails(getDoc(doc(db, c + "/a1")));
  });
});

describe("member requests are private to the server", () => {
  const collections = ["memberRequests", "memberRepayments", "billRequests", "billPaymentRequests"];
  for (const c of collections) {
    it(`${c}: no client may read or write, whatever their role`, async () => {
      for (const [uid, role] of [["member1", "member"], ["admin1", "admin"]] as const) {
        const db = as(uid, role);
        await assertFails(getDoc(doc(db, `${c}/a1`)));
        await assertFails(getDocs(query(collection(db, c), where("familyId", "==", FAMILY))));
        await assertFails(setDoc(doc(db, `${c}/new`), { familyId: FAMILY, amount: 100 }));
        await assertFails(updateDoc(doc(db, `${c}/a1`), { amount: 1 }));
        await assertFails(deleteDoc(doc(db, `${c}/a1`)));
      }
    });
  }
});
