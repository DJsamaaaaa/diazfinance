import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/finance/csv";
import { buildReport, reportCsvRows, type ReportData } from "@/lib/finance/reports";
import { groupTotals, monthlySeries, monthsBetween, monthsOfYear, sharePercent } from "@/lib/finance/series";
import type { BillInstanceRecord, BillPaymentRecord, ExpenseRecord, IncomeRecord } from "@/types/models";

const base = { familyId: "f", createdBy: "u", createdByName: "U", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
const inc = (id: string, date: string, amount: number, member = "m1", category = "salary"): IncomeRecord =>
  ({ ...base, id, date, amount, familyMemberId: member, category, description: "" });
const exp = (id: string, date: string, amount: number, paidBy = "m1", category = "groceries"): ExpenseRecord =>
  ({ ...base, id, date, amount, paidBy, category, name: `E${id}`, description: "" });
const pay = (id: string, date: string, amount: number, voided = false): BillPaymentRecord =>
  ({ id, familyId: "f", billInstanceId: "i1", billId: "b1", amount, paymentDate: date, method: "cash", referenceNumber: "", notes: "", recordedBy: "u", recordedByName: "U", voided, createdAt: "2026-01-01T00:00:00.000Z" });
const inst = (id: string, expected: number, paid: number, due: string): BillInstanceRecord =>
  ({ id, familyId: "f", billId: "b", name: `Bill ${id}`, category: "rent", month: due.slice(0, 7), dueDate: due, expectedAmount: expected, paidAmount: paid, assignedMemberId: null, settled: paid >= expected, createdAt: "", updatedAt: "" });

const data = (over: Partial<ReportData> = {}): ReportData => ({
  range: { from: "2026-01-01", to: "2026-03-31" },
  income: [inc("1", "2026-01-05", 100_000), inc("2", "2026-02-05", 50_000, "m2"), inc("3", "2026-04-05", 999_999)],
  expenses: [exp("1", "2026-01-10", 20_000), exp("2", "2026-02-10", 10_000, "m2", "food")],
  payments: [pay("1", "2026-01-15", 30_000), pay("2", "2026-02-15", 5_000, true)],
  unsettled: [inst("a", 100_000, 40_000, "2026-01-01"), inst("b", 50_000, 0, "2099-01-01")],
  memberNames: new Map([["m1", "Mom"], ["m2", "Dad"]]),
  billNames: new Map([["i1", "Rent"]]),
  today: "2026-06-01",
  ...over,
});

describe("series helpers", () => {
  it("builds a running balance across months, with gaps as zero", () => {
    const pts = monthlySeries(
      ["2026-01", "2026-02", "2026-03"],
      { income: [{ date: "2026-01-02", amount: 1000 }, { date: "2026-03-02", amount: 500 }], expenses: [{ date: "2026-01-09", amount: 300 }], billPayments: [{ date: "2026-02-01", amount: 200 }] },
      10_000,
    );
    expect(pts.map((p) => p.balance)).toEqual([10_700, 10_500, 11_000]);
    expect(pts[1]).toMatchObject({ income: 0, expenses: 0, billPayments: 200, spending: 200, net: -200 });
  });
  it("lists months", () => {
    expect(monthsOfYear(2026)).toHaveLength(12);
    expect(monthsBetween("2026-11-15", "2027-02-01")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(monthsBetween("2000-01-01", "2100-01-01", 5)).toHaveLength(5);
  });
  it("groups and ranks", () => {
    expect(groupTotals([{ k: "a", v: 1 }, { k: "b", v: 5 }, { k: "a", v: 2 }], (x) => x.k, (x) => x.v)).toEqual([{ key: "b", amount: 5 }, { key: "a", amount: 3 }]);
    expect(sharePercent(1, 3)).toBe(33);
    expect(sharePercent(1, 0)).toBe(0);
  });
});

describe("csv", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(toCsv(["a", "b"], [["x,y", 'say "hi"'], ["l1\nl2", null]])).toBe('a,b\r\n"x,y","say ""hi"""\r\n"l1\nl2",\r\n');
  });
  it("writes money as exact decimals and dates as ISO", () => {
    expect(toCsv(["m", "d"], [[{ centavos: 123456 }, { date: "2026-01-05" }], [{ centavos: -5 }, { date: "2026-01-06" }]])).toBe("m,d\r\n1234.56,2026-01-05\r\n-0.05,2026-01-06\r\n");
  });
  it("neutralises spreadsheet formulas in text but leaves numbers alone", () => {
    const out = toCsv(["t"], [["=HYPERLINK(\"x\")"], ["+1"], ["@SUM(A1)"], ["-5 off"], [-3], ["fine"]]);
    expect(out).toContain("'=HYPERLINK");
    expect(out).toContain("'+1");
    expect(out).toContain("'@SUM");
    expect(out).toContain("'-5 off");
    expect(out).toContain("\r\n-3\r\n");
    expect(out).toContain("\r\nfine\r\n");
  });
});

describe("reports", () => {
  it("income report only counts the range and sums exactly", () => {
    const r = buildReport("income", data());
    expect(r.rows).toHaveLength(2); // April's income is outside the range
    expect(r.summary[0]).toMatchObject({ label: "Total income", centavos: 150_000 });
    expect(r.totalRow?.[4]).toEqual({ centavos: 150_000 });
  });

  it("bills paid excludes voided payments", () => {
    const r = buildReport("bills-paid", data());
    expect(r.rows).toHaveLength(1);
    expect(r.summary[0].centavos).toBe(30_000);
    expect(r.rows[0][1]).toBe("Rent");
  });

  it("income vs expenses: net = income - expenses - bill payments, per month and in total", () => {
    const r = buildReport("income-vs-expenses", data());
    expect(r.chart?.kind === "months" && r.chart.points.map((p) => p.net)).toEqual([100_000 - 20_000 - 30_000, 50_000 - 10_000, 0]);
    expect(r.summary.find((s) => s.label === "Net")?.centavos).toBe(50_000 + 40_000);
  });

  it("does not double count: bill payments appear in 'Bills paid', not in 'Expenses'", () => {
    const r = buildReport("income-vs-expenses", data());
    expect(r.summary.find((s) => s.label === "Expenses")?.centavos).toBe(30_000);
    expect(r.summary.find((s) => s.label === "Bills paid")?.centavos).toBe(30_000);
  });

  it("member filter keeps only that member's income/expenses and drops bill payments with a note", () => {
    const r = buildReport("income-vs-expenses", data({ memberId: "m2" }));
    expect(r.summary.find((s) => s.label === "Income")?.centavos).toBe(50_000);
    expect(r.summary.find((s) => s.label === "Bills paid")?.centavos).toBe(0);
    expect(r.notes[0]).toMatch(/Bill payments/);
  });

  it("annual summary covers the whole year and carries a running balance", () => {
    const r = buildReport("annual", data({ range: { from: "2026-01-01", to: "2026-12-31" }, startingBalance: 1_000_000 }));
    expect(r.rows).toHaveLength(12);
    expect(r.columns.at(-1)?.label).toMatch(/Balance/);
    // Jan +50k, Feb +40k, Apr +999,999 => 1,000,000 + 1,089,999
    expect(r.totalRow?.at(-1)).toEqual({ centavos: 1_000_000 + 50_000 + 40_000 + 999_999 });
  });

  it("unpaid report lists only what is still owed and flags overdue", () => {
    const r = buildReport("bills-unpaid", data());
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0][3]).toBe("Overdue");
    expect(r.rows[1][3]).toBe("Unpaid");
    expect(r.summary[0].centavos).toBe(60_000 + 50_000);
    expect(r.summary[1].centavos).toBe(60_000);
  });

  it("contributions report computes shares that add up", () => {
    const r = buildReport("contributions", data());
    expect(r.rows[0]).toEqual(["Mom", { centavos: 100_000 }, "67%", 1, { centavos: 20_000 }]);
    expect(r.rows[1][2]).toBe("33%");
  });

  it("transactions merges the three sources newest first and totals in/out", () => {
    const r = buildReport("transactions", data());
    expect(r.rows).toHaveLength(2 + 2 + 1); // 2 income, 2 expenses, 1 non-voided payment
    const dates = r.rows.map((row) => (row[0] as { date: string }).date);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(r.totalRow).toEqual(["Total", "", "", "", "", { centavos: 150_000 }, { centavos: 60_000 }]);
  });

  it("every report exports consistent CSV (header width = row width)", () => {
    for (const id of ["income", "expenses", "bills-paid", "bills-unpaid", "contributions", "income-vs-expenses", "annual", "transactions"] as const) {
      const r = buildReport(id, data({ startingBalance: 0 }));
      const { headers, rows } = reportCsvRows(r);
      for (const row of rows) expect(row).toHaveLength(headers.length);
      expect(toCsv(headers, rows).split("\r\n")[0]).toBe(headers.join(","));
    }
  });
});
