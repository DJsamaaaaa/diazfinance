import { describe, expect, it } from "vitest";
import {
  addMonths,
  currentMonth,
  daysInMonth,
  dueDateIn,
  formatDate,
  formatMonth,
  isValidDate,
  isValidMonth,
  monthRange,
  parseMonthParam,
  todayLocal,
} from "@/lib/finance/dates";
import { billInstanceId, billStatus, outstanding, summarize } from "@/lib/finance/calc";

describe("dates", () => {
  it("validates real calendar dates", () => {
    expect(isValidDate("2026-02-28")).toBe(true);
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2026-13-01")).toBe(false);
    expect(isValidDate("2026-1-1")).toBe(false);
    expect(isValidDate("not a date")).toBe(false);
    expect(isValidMonth("2026-12")).toBe(true);
    expect(isValidMonth("2026-00")).toBe(false);
  });

  it("computes month ranges, including leap years", () => {
    expect(daysInMonth("2026-02")).toBe(28);
    expect(daysInMonth("2028-02")).toBe(29);
    expect(monthRange("2026-04")).toEqual({ from: "2026-04-01", to: "2026-04-30" });
  });

  it("adds months across year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-06", 0)).toBe("2026-06");
    expect(addMonths("2026-01", -13)).toBe("2024-12");
  });

  it("clamps monthly due days to the end of short months", () => {
    expect(dueDateIn("2026-02", 31)).toBe("2026-02-28");
    expect(dueDateIn("2028-02", 30)).toBe("2028-02-29");
    expect(dueDateIn("2026-04", 31)).toBe("2026-04-30");
    expect(dueDateIn("2026-05", 15)).toBe("2026-05-15");
  });

  it("uses the Philippine calendar day, not UTC", () => {
    // 2026-12-31 20:00 UTC is already 2027-01-01 04:00 in Manila.
    expect(todayLocal(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01-01");
    expect(currentMonth(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01");
    expect(todayLocal(new Date("2026-12-31T10:00:00Z"))).toBe("2026-12-31");
  });

  it("falls back to the current month for a bad ?month=", () => {
    const now = new Date("2026-12-11T00:00:00Z");
    expect(parseMonthParam("2026-03", now)).toBe("2026-03");
    expect(parseMonthParam("garbage", now)).toBe("2026-12");
    expect(parseMonthParam(undefined, now)).toBe("2026-12");
    expect(parseMonthParam(["2026-05", "x"], now)).toBe("2026-05");
  });

  it("formats without timezone drift", () => {
    expect(formatDate("2026-12-01")).toBe("Dec 1, 2026");
    expect(formatMonth("2026-12")).toBe("December 2026");
  });
});

describe("summarize (balance rules)", () => {
  it("applies: opening + income - expenses - bill payments - savings", () => {
    const s = summarize({
      openingBalance: 1_000_00,
      income: [50_000_00, 2_500_50],
      expenses: [3_000_00, 1_250_25],
      billPayments: [4_000_00],
      savingsNet: 5_000_00,
    });
    expect(s.totalIncome).toBe(52_500_50);
    expect(s.totalExpenses).toBe(4_250_25);
    expect(s.totalBillPayments).toBe(4_000_00);
    expect(s.netCashFlow).toBe(52_500_50 - 4_250_25 - 4_000_00 - 5_000_00);
    expect(s.availableBalance).toBe(1_000_00 + s.netCashFlow);
  });

  it("is exact in centavos where floats are not (0.1 + 0.2)", () => {
    expect(summarize({ income: [10, 20], expenses: [], billPayments: [] }).totalIncome).toBe(30);
  });

  it("does not deduct unpaid bills: only payments reduce cash", () => {
    // A ₱5,000 bill with ₱1,000 paid: only the ₱1,000 payment leaves the balance.
    const s = summarize({ income: [10_000_00], expenses: [], billPayments: [1_000_00] });
    expect(s.availableBalance).toBe(9_000_00);
  });

  it("can go negative", () => {
    expect(summarize({ income: [], expenses: [100], billPayments: [] }).availableBalance).toBe(-100);
  });
});

describe("bill status", () => {
  const today = "2026-12-11";
  const b = (expectedAmount: number, paidAmount: number, dueDate: string) => ({ expectedAmount, paidAmount, dueDate });

  it("paid when fully settled, regardless of date", () => {
    expect(billStatus(b(1000, 1000, "2026-01-01"), today)).toBe("paid");
  });
  it("unpaid before the due date, partial once part-paid", () => {
    expect(billStatus(b(1000, 0, "2026-12-20"), today)).toBe("unpaid");
    expect(billStatus(b(1000, 400, "2026-12-20"), today)).toBe("partial");
  });
  it("due today is not yet overdue; the day after is", () => {
    expect(billStatus(b(1000, 0, "2026-12-11"), today)).toBe("unpaid");
    expect(billStatus(b(1000, 0, "2026-12-10"), today)).toBe("overdue");
  });
  it("a part-paid bill past due stays overdue, and shows the remainder", () => {
    const x = b(1000, 400, "2026-12-01");
    expect(billStatus(x, today)).toBe("overdue");
    expect(outstanding(x)).toBe(600);
  });
  it("never reports negative outstanding", () => {
    expect(outstanding(b(1000, 1500, "2026-12-01"))).toBe(0);
  });
});

describe("billInstanceId", () => {
  it("is deterministic per bill and month so regenerating cannot duplicate", () => {
    expect(billInstanceId("abc", "2026-12")).toBe("abc_2026-12");
    expect(billInstanceId("abc", null)).toBe("abc_once");
  });
});
