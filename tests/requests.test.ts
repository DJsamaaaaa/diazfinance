import { describe, expect, it } from "vitest";
import { buildRequestNotifications, loanSummary, owed, requestState } from "@/lib/finance/requests";
import { needsAttention, sortNotifications } from "@/lib/finance/notifications";
import { repaymentSchema, requestCreateSchema, requestRespondSchema } from "@/lib/validation/schemas";
import { roleHas } from "@/lib/auth/roles";
import { addDays, todayLocal } from "@/lib/finance/dates";
import type { MemberRequestRecord } from "@/types/models";

const today = "2026-12-12";
const DERRICK = "m-derrick";
const JEANIE = "m-jeanie";
const MOM = "m-mom";

let n = 0;
const req = (over: Partial<MemberRequestRecord> = {}): MemberRequestRecord => ({
  id: `r${++n}`,
  familyId: "f",
  requesterMemberId: DERRICK,
  requesterName: "Derrick",
  receiverMemberId: JEANIE,
  receiverName: "Jeanie",
  amount: 100000,
  kind: "loan",
  reason: "Tuition",
  status: "pending",
  repaymentDueDate: null,
  repaidAmount: 0,
  decisionNote: "",
  decidedAt: null,
  createdBy: "u",
  createdAt: "2026-12-10T01:00:00.000Z",
  updatedAt: "2026-12-10T01:00:00.000Z",
  ...over,
});
const accepted = (over: Partial<MemberRequestRecord> = {}) =>
  req({ status: "accepted", repaymentDueDate: "2027-01-15", decidedAt: "2026-12-11T01:00:00.000Z", ...over });

describe("requestState", () => {
  it("follows the life of a request", () => {
    expect(requestState(req(), today)).toBe("pending");
    expect(requestState(req({ status: "denied" }), today)).toBe("denied");
    expect(requestState(req({ status: "cancelled" }), today)).toBe("cancelled");
  });
  it("an accepted important need is a gift, never owed", () => {
    expect(requestState(accepted({ kind: "need", repaymentDueDate: null }), today)).toBe("given");
  });
  it("an accepted loan is owing, overdue after its date, repaid when nothing is left", () => {
    expect(requestState(accepted(), today)).toBe("owing");
    expect(requestState(accepted({ repaymentDueDate: "2026-12-11" }), today)).toBe("overdue");
    expect(requestState(accepted({ repaymentDueDate: "2026-12-12" }), today)).toBe("owing"); // due today is not late yet
    expect(requestState(accepted({ repaidAmount: 100000, repaymentDueDate: "2026-12-01" }), today)).toBe("repaid");
  });
  it("owed never goes below zero", () => {
    expect(owed({ amount: 500, repaidAmount: 200 })).toBe(300);
    expect(owed({ amount: 500, repaidAmount: 900 })).toBe(0);
  });
});

describe("loanSummary (the dashboard figures for one person)", () => {
  const all = [
    accepted({ amount: 100000, repaidAmount: 40000, repaymentDueDate: "2027-01-15" }), // Derrick borrowed from Jeanie
    accepted({ kind: "need", amount: 30000, repaymentDueDate: null }), // Jeanie gave Derrick a gift
    accepted({ requesterMemberId: MOM, requesterName: "Mom", receiverMemberId: DERRICK, receiverName: "Derrick", amount: 50000, repaidAmount: 10000, repaymentDueDate: "2026-12-01" }), // Derrick lent Mom
    req({ requesterMemberId: MOM, requesterName: "Mom", receiverMemberId: DERRICK, receiverName: "Derrick" }), // waiting for Derrick
    req(), // Derrick's, waiting for Jeanie
    req({ status: "denied" }),
  ];

  it("the borrower sees what they owe, were given and have repaid", () => {
    const s = loanSummary(all, DERRICK, today);
    expect(s.youOwe).toBe(60000);
    expect(s.borrowed).toBe(100000);
    expect(s.repaid).toBe(40000);
    expect(s.received).toBe(30000);
    expect(s.owedToYou).toBe(40000);
    expect(s.nextDue).toEqual({ date: "2027-01-15", overdue: false });
    expect(s.waitingForYou).toBe(1);
    expect(s.waitingOnOthers).toBe(1);
    expect(s.hasAny).toBe(true);
  });
  it("the lender sees the same loans from the other side", () => {
    const s = loanSummary(all, JEANIE, today);
    expect(s.owedToYou).toBe(60000);
    expect(s.given).toBe(30000);
    expect(s.youOwe).toBe(0);
    expect(s.received).toBe(0);
  });
  it("flags an overdue pay-back date for the borrower", () => {
    const s = loanSummary([accepted({ repaymentDueDate: "2026-12-01" })], DERRICK, today);
    expect(s.nextDue).toEqual({ date: "2026-12-01", overdue: true });
  });
  it("picks the earliest date when several loans are open", () => {
    const s = loanSummary(
      [accepted({ repaymentDueDate: "2027-03-01" }), accepted({ repaymentDueDate: "2027-02-01" })],
      DERRICK,
      today,
    );
    expect(s.nextDue?.date).toBe("2027-02-01");
  });
  it("a stranger sees nothing, and fully repaid loans owe nothing", () => {
    expect(loanSummary(all, "someone-else", today).hasAny).toBe(false);
    expect(loanSummary([accepted({ repaidAmount: 100000 })], DERRICK, today).youOwe).toBe(0);
  });
  it("denied, cancelled and pending requests never count as money", () => {
    const s = loanSummary([req({ status: "denied" }), req({ status: "cancelled" }), req()], DERRICK, today);
    expect([s.youOwe, s.received, s.borrowed, s.owedToYou]).toEqual([0, 0, 0, 0]);
  });
});

describe("request notifications", () => {
  it("the person asked is told, and it needs attention", () => {
    const [n1] = buildRequestNotifications([req()], JEANIE, today);
    expect(n1.kind).toBe("request-in");
    expect(n1.title).toContain("Derrick");
    expect(needsAttention(n1)).toBe(true);
    expect(buildRequestNotifications([req()], DERRICK, today)).toEqual([]); // the asker is not nagged about their own pending request
  });
  it("the asker hears the answer, with the pay-back date", () => {
    const list = buildRequestNotifications([accepted({ decidedAt: "2026-12-11T01:00:00.000Z" })], DERRICK, today);
    const result = list.find((x) => x.kind === "request-result");
    expect(result?.title).toContain("accepted");
    expect(result?.detail).toContain("pay it back");
  });
  it("old answers drop off after a week", () => {
    const old = accepted({ decidedAt: "2026-11-01T01:00:00.000Z", repaymentDueDate: "2027-06-01" });
    expect(buildRequestNotifications([old], DERRICK, today)).toEqual([]);
  });
  it("warns the borrower and the lender when a repayment is due soon or late", () => {
    const soon = accepted({ repaymentDueDate: addDays(today, 3), decidedAt: "2026-10-01T00:00:00.000Z" });
    expect(buildRequestNotifications([soon], DERRICK, today)[0].kind).toBe("loan-due-soon");
    expect(buildRequestNotifications([soon], JEANIE, today)[0].kind).toBe("loan-due-soon");
    const late = accepted({ repaymentDueDate: "2026-12-01", decidedAt: "2026-10-01T00:00:00.000Z" });
    expect(buildRequestNotifications([late], DERRICK, today)[0].kind).toBe("loan-overdue");
  });
  it("says nothing about a loan that is fully repaid or has no date", () => {
    const old = { decidedAt: "2026-10-01T00:00:00.000Z" };
    expect(buildRequestNotifications([accepted({ ...old, repaidAmount: 100000, repaymentDueDate: "2026-12-01" })], DERRICK, today)).toEqual([]);
    expect(buildRequestNotifications([accepted({ ...old, kind: "need", repaymentDueDate: null })], DERRICK, today)).toEqual([]);
  });
  it("ignores other people's requests", () => {
    expect(buildRequestNotifications([req()], "stranger", today)).toEqual([]);
  });
  it("sorts the most urgent first when mixed with bill news", () => {
    const mixed = sortNotifications([
      { id: "b", kind: "payment", title: "", detail: "", href: "", date: "2026-12-11" },
      { id: "a", kind: "overdue", title: "", detail: "", href: "", date: "2026-12-01" },
      ...buildRequestNotifications([req()], JEANIE, today),
    ]);
    expect(mixed.map((x) => x.kind)).toEqual(["request-in", "overdue", "payment"]);
  });
});

describe("validation", () => {
  const base = { receiverMemberId: JEANIE, kind: "loan", amount: "1,500.50", reason: "Tuition" };
  it("accepts a good request and turns pesos into centavos", () => {
    const r = requestCreateSchema.parse(base);
    expect(r.amount).toBe(150050);
    expect(r.kind).toBe("loan");
  });
  it("needs a reason, a positive amount and one of the two kinds", () => {
    expect(requestCreateSchema.safeParse({ ...base, reason: "  " }).success).toBe(false);
    expect(requestCreateSchema.safeParse({ ...base, amount: "0" }).success).toBe(false);
    expect(requestCreateSchema.safeParse({ ...base, amount: "-5" }).success).toBe(false);
    expect(requestCreateSchema.safeParse({ ...base, kind: "gift" }).success).toBe(false);
    expect(requestCreateSchema.safeParse({ ...base, receiverMemberId: "" }).success).toBe(false);
  });
  it("a repayment date cannot be in the past", () => {
    const ok = requestRespondSchema.safeParse({ id: "r1", decision: "accept", repaymentDate: addDays(todayLocal(), 10), note: "" });
    expect(ok.success).toBe(true);
    const past = requestRespondSchema.safeParse({ id: "r1", decision: "accept", repaymentDate: "2020-01-01", note: "" });
    expect(past.success).toBe(false);
    expect(requestRespondSchema.safeParse({ id: "r1", decision: "accept", repaymentDate: "", note: "" }).success).toBe(true); // checked per kind in the data layer
    expect(requestRespondSchema.safeParse({ id: "r1", decision: "maybe", repaymentDate: "", note: "" }).success).toBe(false);
  });
  it("a repayment must be positive and not dated in the future", () => {
    expect(repaymentSchema.safeParse({ requestId: "r1", amount: "250", date: "2020-01-01", note: "" }).success).toBe(true);
    expect(repaymentSchema.safeParse({ requestId: "r1", amount: "0", date: "2020-01-01", note: "" }).success).toBe(false);
    expect(repaymentSchema.safeParse({ requestId: "r1", amount: "250", date: addDays(todayLocal(), 2), note: "" }).success).toBe(false);
  });
});

describe("permissions", () => {
  it("every signed-in person can use requests, but only the administrator reads everyone's", () => {
    expect(roleHas("member", "requests:use")).toBe(true);
    expect(roleHas("admin", "requests:use")).toBe(true);
    expect(roleHas("member", "requests:readAll")).toBe(false);
    expect(roleHas("admin", "requests:readAll")).toBe(true);
  });
});
