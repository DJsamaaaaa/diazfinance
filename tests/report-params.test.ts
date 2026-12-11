import { describe, expect, it } from "vitest";
import { MAX_RANGE_DAYS, parseReportParams, presets, reportQuery } from "@/lib/finance/report-params";
import { addDays } from "@/lib/finance/dates";

const TODAY = "2026-12-11";

describe("parseReportParams", () => {
  it("defaults to this year for income vs expenses and this month for others", () => {
    expect(parseReportParams({}, TODAY)).toMatchObject({ report: "income-vs-expenses", from: "2026-01-01", to: "2026-12-31", memberId: null });
    expect(parseReportParams({ report: "income" }, TODAY)).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
  });
  it("ignores unknown reports and malformed dates", () => {
    const p = parseReportParams({ report: "../../etc", from: "nope", to: "2026-13-40" }, TODAY);
    expect(p.report).toBe("income-vs-expenses");
    expect(p.from).toBe("2026-01-01");
  });
  it("swaps a reversed range", () => {
    expect(parseReportParams({ report: "income", from: "2026-05-10", to: "2026-05-01" }, TODAY)).toMatchObject({ from: "2026-05-01", to: "2026-05-10" });
  });
  it("caps absurdly long ranges", () => {
    const p = parseReportParams({ report: "income", from: "2001-01-01", to: "2099-12-31" }, TODAY);
    expect(p.to).toBe(addDays("2001-01-01", MAX_RANGE_DAYS));
  });
  it("annual uses the whole requested year and ignores dates", () => {
    expect(parseReportParams({ report: "annual", year: "2025", from: "2026-02-01" }, TODAY)).toMatchObject({ year: 2025, from: "2025-01-01", to: "2025-12-31" });
    expect(parseReportParams({ report: "annual", year: "abc" }, TODAY).year).toBe(2026);
  });
  it("treats 'all' and blank member as everyone", () => {
    expect(parseReportParams({ member: "all" }, TODAY).memberId).toBeNull();
    expect(parseReportParams({ member: "" }, TODAY).memberId).toBeNull();
    expect(parseReportParams({ member: "abc" }, TODAY).memberId).toBe("abc");
  });
});

describe("reportQuery / presets", () => {
  it("round-trips through the parser", () => {
    const p = parseReportParams({ report: "expenses", from: "2026-03-01", to: "2026-03-31", member: "m1" }, TODAY);
    const q = Object.fromEntries(new URLSearchParams(reportQuery(p)));
    expect(parseReportParams(q, TODAY)).toEqual(p);
  });
  it("offers this/last month and year", () => {
    const [m, lm, y, ly] = presets(TODAY);
    expect(m).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(lm).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
    expect(y).toMatchObject({ from: "2026-01-01", to: "2026-12-31" });
    expect(ly).toMatchObject({ from: "2025-01-01", to: "2025-12-31" });
  });
});
