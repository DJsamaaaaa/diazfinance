import { beforeAll, describe, expect, it } from "vitest";
import { fundTestFamily } from "./fund";
import { AppError } from "@/lib/errors";
import {
  approveBillRequest,
  approvePaymentRequest,
  cancelBillRequest,
  cancelPaymentRequest,
  listBillRequests,
  listPaymentRequests,
  rejectBillRequest,
  rejectPaymentRequest,
  submitBillRequest,
  submitPaymentRequest,
} from "@/lib/data/bill-requests";
import { createBill, listBills, listUnsettledInstances } from "@/lib/data/bills";
import { balanceThrough } from "@/lib/data/balance";
import type { Actor } from "@/lib/finance/access";
import { todayLocal } from "@/lib/finance/dates";
import { billCreateSchema, billPaymentSchema } from "@/lib/validation/schemas";

// Own family, so nothing here sees data from the other test files (env is read lazily).
process.env.FAMILY_ID = `billreq-${Date.now()}`;

const admin: Actor = { uid: "u-admin", fullName: "Admin", role: "admin", familyMemberId: null };
const jeanie: Actor = { uid: "u-jeanie", fullName: "Jeanie", role: "member", familyMemberId: null };
const derrick: Actor = { uid: "u-derrick", fullName: "Derrick", role: "member", familyMemberId: null };

const input = (name: string) =>
  billCreateSchema.parse({
    name, category: "internet", expectedAmount: "1500", recurrence: "monthly",
    dueDate: todayLocal(), assignedMemberId: "", description: "",
  });
const names = async () => (await listBills()).map((b) => b.name);
const refused = (p: Promise<unknown>) => expect(p).rejects.toBeInstanceOf(AppError);

describe("bills added by members", () => {
  it("a submitted bill is not a bill until it is approved", async () => {
    const id = await submitBillRequest(jeanie, input("Internet"));
    expect(await names()).not.toContain("Internet");
    expect(await listUnsettledInstances()).toHaveLength(0);

    await approveBillRequest(admin, id);
    expect(await names()).toContain("Internet");
    expect((await listUnsettledInstances()).map((i) => i.name)).toEqual(["Internet"]);
    expect((await listBillRequests(admin))[0]).toMatchObject({ status: "approved", decidedByName: "Admin" });
  });
  it("only the administrator can approve or reject", async () => {
    const id = await submitBillRequest(jeanie, input("Water"));
    await refused(approveBillRequest(jeanie, id));
    await refused(rejectBillRequest(derrick, id, ""));
    expect(await names()).not.toContain("Water");
  });
  it("approving twice at the same moment creates only one bill", async () => {
    const id = await submitBillRequest(jeanie, input("Cable"));
    const results = await Promise.allSettled([approveBillRequest(admin, id), approveBillRequest(admin, id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await names()).filter((n) => n === "Cable")).toHaveLength(1);
  });
  it("a rejected bill never appears, keeps the reason and cannot be approved later", async () => {
    const id = await submitBillRequest(jeanie, input("Gym"));
    await rejectBillRequest(admin, id, "Not a household bill");
    await refused(approveBillRequest(admin, id));
    expect(await names()).not.toContain("Gym");
    expect((await listBillRequests(jeanie)).find((r) => r.id === id)?.decisionNote).toBe("Not a household bill");
  });
  it("only the submitter can withdraw, and members see only their own", async () => {
    const id = await submitBillRequest(jeanie, input("Netflix"));
    await refused(cancelBillRequest(derrick, id));
    expect(await listBillRequests(derrick)).toEqual([]);
    await cancelBillRequest(jeanie, id);
    await refused(approveBillRequest(admin, id));
  });
});

describe("payments made by members", () => {
  beforeAll(() => fundTestFamily());
  async function newBill(name: string) {
    const billId = await createBill(admin, input(name));
    return (await listUnsettledInstances()).find((i) => i.billId === billId)!;
  }
  const pay = (instanceId: string, amount: string) =>
    billPaymentSchema.parse({ instanceId, amount, paymentDate: todayLocal(), method: "cash", referenceNumber: "", notes: "" });
  const paidOn = async (id: string) => (await listUnsettledInstances()).find((i) => i.id === id)?.paidAmount;

  it("changes nothing until approved, then counts exactly once", async () => {
    const bill = await newBill("Electric");
    const before = await balanceThrough(todayLocal());
    const id = await submitPaymentRequest(jeanie, pay(bill.id, "500"));
    expect(await paidOn(bill.id)).toBe(0);
    expect(await balanceThrough(todayLocal())).toBe(before);

    await refused(approvePaymentRequest(jeanie, id));
    const results = await Promise.allSettled([approvePaymentRequest(admin, id), approvePaymentRequest(admin, id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await paidOn(bill.id)).toBe(50000);
    expect(await balanceThrough(todayLocal())).toBe(before - 50000);
  });
  it("waiting payments cannot add up to more than is owed", async () => {
    const bill = await newBill("Rent");
    await submitPaymentRequest(jeanie, pay(bill.id, "1000"));
    await refused(submitPaymentRequest(derrick, pay(bill.id, "600")));
    await submitPaymentRequest(derrick, pay(bill.id, "500"));
    await refused(submitPaymentRequest(derrick, pay(bill.id, "1")));
  });
  it("rejected and withdrawn payments never count, and members see only their own", async () => {
    const bill = await newBill("Phone");
    const rejected = await submitPaymentRequest(jeanie, pay(bill.id, "100"));
    await rejectPaymentRequest(admin, rejected, "No receipt");
    await refused(approvePaymentRequest(admin, rejected));
    const withdrawn = await submitPaymentRequest(jeanie, pay(bill.id, "100"));
    await refused(cancelPaymentRequest(derrick, withdrawn));
    await cancelPaymentRequest(jeanie, withdrawn);
    expect(await paidOn(bill.id)).toBe(0);
    expect((await listPaymentRequests(derrick)).some((r) => r.id === rejected)).toBe(false);
    expect((await listPaymentRequests(admin)).find((r) => r.id === rejected)?.decisionNote).toBe("No receipt");
  });
});
