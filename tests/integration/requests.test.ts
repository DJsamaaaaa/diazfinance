import { beforeAll, describe, expect, it } from "vitest";
import { adminDb } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors";
import { listAudit } from "@/lib/data/audit";
import { balanceThrough } from "@/lib/data/balance";
import { createIncome } from "@/lib/data/income";
import { createFamilyMember } from "@/lib/data/family-members";
import { getNotificationsFor } from "@/lib/data/notifications";
import {
  cancelRequest,
  createRequest,
  getLoanSummary,
  getRequest,
  listAskableMembers,
  listRepayments,
  listRequestsFor,
  recordRepayment,
  respondToRequest,
  voidRepayment,
} from "@/lib/data/requests";
import type { Actor } from "@/lib/finance/access";
import { addDays, todayLocal } from "@/lib/finance/dates";
import { incomeSchema, repaymentSchema, requestCreateSchema, requestRespondSchema } from "@/lib/validation/schemas";

// Own family, so nothing here sees data from the other test files (env is read lazily).
process.env.FAMILY_ID = `requests-${Date.now()}`;

const today = todayLocal();
const sys = { uid: "sys", fullName: "System" };
let derrick: Actor, jeanie: Actor, mom: Actor, unlinked: Actor, admin: Actor;
let derrickId: string, jeanieId: string, momId: string, noLoginId: string;

const member = (name: string) =>
  createFamilyMember(sys, { fullName: name, relationship: "Family", phone: "", email: "", status: "active" });
const link = (id: string, uid: string) => adminDb().collection("familyMembers").doc(id).update({ userId: uid });

const ask = (actor: Actor, to: string, kind: "need" | "loan", amount = "1000") =>
  createRequest(actor, requestCreateSchema.parse({ receiverMemberId: to, kind, amount, reason: "Because" }));
const answer = (actor: Actor, id: string, decision: "accept" | "deny", repaymentDate = "", note = "") =>
  respondToRequest(actor, requestRespondSchema.parse({ id, decision, repaymentDate, note }));
const repay = (actor: Actor, requestId: string, amount: string, date = today) =>
  recordRepayment(actor, repaymentSchema.parse({ requestId, amount, date, note: "" }));
const refused = (p: Promise<unknown>, text?: RegExp) =>
  expect(p).rejects.toSatisfy((e: unknown) => e instanceof AppError && (!text || text.test(e.message)));

beforeAll(async () => {
  derrickId = await member("Derrick");
  jeanieId = await member("Jeanie");
  momId = await member("Mom");
  noLoginId = await member("No Login");
  await Promise.all([link(derrickId, "u-derrick"), link(jeanieId, "u-jeanie"), link(momId, "u-mom")]);
  derrick = { uid: "u-derrick", fullName: "Derrick", role: "member", familyMemberId: derrickId };
  jeanie = { uid: "u-jeanie", fullName: "Jeanie", role: "member", familyMemberId: jeanieId };
  mom = { uid: "u-mom", fullName: "Mom", role: "member", familyMemberId: momId };
  unlinked = { uid: "u-x", fullName: "Unlinked", role: "member", familyMemberId: null };
  admin = { uid: "u-admin", fullName: "Admin", role: "admin", familyMemberId: null };
});

describe("sending a request", () => {
  it("creates a pending request with both names and the kind chosen by the asker", async () => {
    const id = await ask(derrick, jeanieId, "loan", "2,500.00");
    const r = (await getRequest(id))!;
    expect(r).toMatchObject({
      requesterMemberId: derrickId, requesterName: "Derrick",
      receiverMemberId: jeanieId, receiverName: "Jeanie",
      amount: 250000, kind: "loan", status: "pending", repaidAmount: 0, repaymentDueDate: null,
    });
  });
  it("cannot ask yourself, someone with no login, or from an unlinked login", async () => {
    await refused(ask(derrick, derrickId, "need"), /yourself/);
    await refused(ask(derrick, noLoginId, "need"), /no login/);
    await refused(ask(unlinked, jeanieId, "need"), /not linked/);
    await refused(ask(derrick, "ghost", "need"), /not available/);
  });
  it("only people who can answer are offered as someone to ask", async () => {
    const names = (await listAskableMembers(derrick)).map((m) => m.fullName).sort();
    expect(names).toEqual(["Jeanie", "Mom"]);
  });
});

describe("answering", () => {
  it("accepting a loan needs a repayment date, and the date is stored", async () => {
    const id = await ask(derrick, jeanieId, "loan");
    await refused(answer(jeanie, id, "accept"), /date/i);
    const date = addDays(today, 30);
    await answer(jeanie, id, "accept", date);
    expect(await getRequest(id)).toMatchObject({ status: "accepted", repaymentDueDate: date });
  });
  it("accepting an important need is a gift: no date, nothing owed", async () => {
    const id = await ask(derrick, jeanieId, "need", "500");
    await answer(jeanie, id, "accept");
    expect(await getRequest(id)).toMatchObject({ status: "accepted", kind: "need", repaymentDueDate: null });
    await refused(repay(jeanie, id, "100"), /accepted loan/);
  });
  it("denying records the reason", async () => {
    const id = await ask(derrick, jeanieId, "loan");
    await answer(jeanie, id, "deny", "", "Not this month");
    expect(await getRequest(id)).toMatchObject({ status: "denied", decisionNote: "Not this month", repaymentDueDate: null });
  });
  it("only the person who was asked can answer: not the asker, a third person, or even the administrator", async () => {
    const id = await ask(derrick, jeanieId, "loan");
    const date = addDays(today, 5);
    await refused(answer(derrick, id, "accept", date), /Only the person who was asked/);
    await refused(answer(mom, id, "accept", date), /Only the person who was asked/);
    await refused(answer(admin, id, "accept", date), /not linked/);
    expect((await getRequest(id))!.status).toBe("pending");
  });
  it("cannot be answered twice, even at the same moment", async () => {
    const id = await ask(derrick, jeanieId, "loan");
    const date = addDays(today, 5);
    const results = await Promise.allSettled([answer(jeanie, id, "accept", date), answer(jeanie, id, "deny")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await refused(answer(jeanie, id, "deny"), /already answered/);
  });
});

describe("cancelling", () => {
  it("the asker can cancel while it is pending, and then nobody can answer it", async () => {
    const id = await ask(derrick, jeanieId, "need");
    await refused(cancelRequest(jeanie, id), /Only the person who sent/);
    await cancelRequest(derrick, id);
    expect((await getRequest(id))!.status).toBe("cancelled");
    await refused(answer(jeanie, id, "accept"), /already answered/);
  });
  it("cannot cancel once it has been answered", async () => {
    const id = await ask(derrick, jeanieId, "need");
    await answer(jeanie, id, "accept");
    await refused(cancelRequest(derrick, id), /already answered/);
  });
});

describe("repayments", () => {
  async function acceptedLoan(amount = "1000") {
    const id = await ask(derrick, jeanieId, "loan", amount);
    await answer(jeanie, id, "accept", addDays(today, 30));
    return id;
  }

  it("can be paid back in parts, until nothing is owed", async () => {
    const id = await acceptedLoan("1000");
    await repay(jeanie, id, "400");
    expect((await getRequest(id))!.repaidAmount).toBe(40000);
    await repay(jeanie, id, "350.50");
    expect((await getRequest(id))!.repaidAmount).toBe(75050);
    await repay(jeanie, id, "249.50");
    expect((await getRequest(id))!.repaidAmount).toBe(100000);
    await refused(repay(jeanie, id, "1"), /fully repaid/);
  });
  it("never accepts more than is still owed", async () => {
    const id = await acceptedLoan("1000");
    await repay(jeanie, id, "900");
    await refused(repay(jeanie, id, "100.01"), /Only .*100\.00 is still owed/);
    expect((await getRequest(id))!.repaidAmount).toBe(90000);
  });
  it("two repayments at the same moment cannot overpay", async () => {
    const id = await acceptedLoan("1000");
    const results = await Promise.allSettled([repay(jeanie, id, "700"), repay(jeanie, id, "700")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await getRequest(id))!.repaidAmount).toBe(70000);
  });
  it("only the lender or the administrator records them: not the borrower, not a bystander", async () => {
    const id = await acceptedLoan("1000");
    await refused(repay(derrick, id, "100"), /Only the person who lent/);
    await refused(repay(mom, id, "100"), /Only the person who lent/);
    await repay(admin, id, "100");
    expect((await getRequest(id))!.repaidAmount).toBe(10000);
  });
  it("a pending or denied request cannot be repaid", async () => {
    const id = await ask(derrick, jeanieId, "loan");
    await refused(repay(jeanie, id, "100"), /accepted loan/);
  });
  it("voiding gives the amount back to what is owed, once", async () => {
    const id = await acceptedLoan("1000");
    const payId = await repay(jeanie, id, "600");
    await refused(voidRepayment(derrick, payId), /Only the person who lent/);
    await voidRepayment(jeanie, payId);
    expect((await getRequest(id))!.repaidAmount).toBe(0);
    await refused(voidRepayment(jeanie, payId), /already voided/);
    const rows = await listRepayments(derrick, id);
    expect(rows).toHaveLength(1);
    expect(rows[0].voided).toBe(true);
  });
});

describe("who can see what", () => {
  it("members see only requests they sent or received; the administrator sees all", async () => {
    const id = await ask(mom, jeanieId, "need", "300");
    const ids = (a: Actor) => listRequestsFor(a).then((l) => l.map((r) => r.id));
    expect(await ids(mom)).toContain(id);
    expect(await ids(jeanie)).toContain(id);
    expect(await ids(derrick)).not.toContain(id);
    expect(await ids(unlinked)).toEqual([]);
    expect(await ids(admin)).toContain(id);
    expect((await ids(admin)).length).toBeGreaterThan((await ids(derrick)).length);
  });
  it("repayment history is private to the two people and the administrator", async () => {
    const id = await ask(mom, jeanieId, "loan", "300");
    await answer(jeanie, id, "accept", addDays(today, 9));
    await repay(jeanie, id, "100");
    expect(await listRepayments(mom, id)).toHaveLength(1);
    expect(await listRepayments(admin, id)).toHaveLength(1);
    await refused(listRepayments(derrick, id), /not found/);
  });
});

describe("dashboard, notifications and the household balance", () => {
  it("the borrower's dashboard shows what they owe and the date; the lender's shows what is owed to them", async () => {
    const d = (await getLoanSummary(derrick, today))!;
    const j = (await getLoanSummary(jeanie, today))!;
    expect(d.youOwe).toBeGreaterThan(0);
    expect(d.nextDue).not.toBeNull();
    expect(d.received).toBeGreaterThan(0); // the gifts Jeanie accepted above
    expect(j.owedToYou).toBeGreaterThan(0);
    expect(j.given).toBe(d.received);
    expect(await getLoanSummary(unlinked, today)).toBeNull();
  });
  it("the person asked gets a notification that needs attention; unrelated people do not", async () => {
    const id = await ask(derrick, momId, "need", "250");
    const forMom = await getNotificationsFor(mom);
    expect(forMom.some((n) => n.id === `req-in-${id}`)).toBe(true);
    const forJeanie = await getNotificationsFor(jeanie);
    expect(forJeanie.some((n) => n.id === `req-in-${id}`)).toBe(false);
  });
  it("moving money between two members never changes the household's available balance", async () => {
    await createIncome(admin, incomeSchema.parse({ familyMemberId: jeanieId, category: "salary", amount: "10000", date: today, description: "" }));
    const before = await balanceThrough(today);
    const id = await ask(derrick, jeanieId, "loan", "5000");
    await answer(jeanie, id, "accept", addDays(today, 14));
    await repay(jeanie, id, "2000");
    expect(await balanceThrough(today)).toBe(before);
  });
});

describe("audit trail", () => {
  it("records every step with who did it", async () => {
    const { entries } = await listAudit({ module: "requests" });
    const actions = new Set(entries.map((e) => e.action));
    for (const a of ["request-sent", "request-accepted", "request-denied", "request-cancelled", "repayment", "repayment-voided"]) {
      expect(actions.has(a), a).toBe(true);
    }
    expect(entries.every((e) => e.userName.length > 0)).toBe(true);
  });
});
