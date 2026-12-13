import { describe, expect, it } from "vitest";
import { buildBillRequestNotifications } from "@/lib/finance/bill-requests";
import { needsAttention } from "@/lib/finance/notifications";
import { roleHas } from "@/lib/auth/roles";
import type { BillRequestRecord } from "@/types/models";

const today = "2026-12-13";
const req = (over: Partial<BillRequestRecord> = {}): BillRequestRecord => ({
  id: "b1",
  familyId: "f",
  name: "Internet",
  category: "internet",
  expectedAmount: 150000,
  recurrence: "monthly",
  dueDate: "2026-12-20",
  assignedMemberId: null,
  description: "",
  status: "pending",
  requestedBy: "u-jeanie",
  requestedByName: "Jeanie",
  decisionNote: "",
  decidedByName: "",
  decidedAt: null,
  billId: null,
  createdAt: "2026-12-12T01:00:00.000Z",
  ...over,
});
const admin = { uid: "u-admin", isAdmin: true };
const jeanie = { uid: "u-jeanie", isAdmin: false };

describe("member-added bills", () => {
  it("everyone may add a bill, only the administrator manages bills", () => {
    expect(roleHas("member", "bills:request")).toBe(true);
    expect(roleHas("member", "bills:manage")).toBe(false);
    expect(roleHas("admin", "bills:manage")).toBe(true);
  });
  it("asks the administrator to approve a waiting bill, and it needs attention", () => {
    const [n] = buildBillRequestNotifications([req()], admin, today);
    expect(n.kind).toBe("bill-approval");
    expect(n.title).toContain("Jeanie");
    expect(needsAttention(n)).toBe(true);
    expect(buildBillRequestNotifications([req()], jeanie, today)).toEqual([]);
  });
  it("tells the submitter the answer for a week", () => {
    const decided = req({ status: "rejected", decisionNote: "Duplicate", decidedAt: "2026-12-12T02:00:00.000Z" });
    const [n] = buildBillRequestNotifications([decided], jeanie, today);
    expect(n.kind).toBe("bill-result");
    expect(n.detail).toBe("Duplicate");
    const old = req({ status: "approved", decidedAt: "2026-11-01T02:00:00.000Z" });
    expect(buildBillRequestNotifications([old], jeanie, today)).toEqual([]);
  });
});
