import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The emulator does NOT enforce Firestore indexes, so a missing one only shows up on the real
// project ("The query requires an index"). Every composite query shape the app runs is listed
// here; add a line when you add a query, and the test fails until firestore.indexes.json has it.
// Sum aggregations need the summed field (amount) inside the index as well.

type Field = string;
const NEEDED: { why: string; collection: string; fields: Field[] }[] = [
  { why: "income list by date range", collection: "incomeTransactions", fields: ["familyId", "date"] },
  { why: "income sum (balance)", collection: "incomeTransactions", fields: ["familyId", "date", "amount"] },
  { why: "expense list by date range", collection: "expenses", fields: ["familyId", "date"] },
  { why: "expense sum (balance)", collection: "expenses", fields: ["familyId", "date", "amount"] },
  { why: "bill payments by date range", collection: "billPayments", fields: ["familyId", "paymentDate"] },
  { why: "bill payments sum (balance)", collection: "billPayments", fields: ["familyId", "voided", "paymentDate", "amount"] },
  { why: "savings moves by date range", collection: "savingsTransactions", fields: ["familyId", "date"] },
  { why: "savings sum (balance)", collection: "savingsTransactions", fields: ["familyId", "type", "date", "amount"] },
  { why: "audit newest first", collection: "auditLogs", fields: ["familyId", "createdAt"] },
  { why: "audit by person", collection: "auditLogs", fields: ["familyId", "userId", "createdAt"] },
  { why: "audit by area", collection: "auditLogs", fields: ["familyId", "module", "createdAt"] },
  { why: "audit by person and area", collection: "auditLogs", fields: ["familyId", "userId", "module", "createdAt"] },
];

type IndexFile = { indexes: { collectionGroup: string; queryScope: string; fields: { fieldPath: string; order?: string }[] }[] };
const file = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../firestore.indexes.json"), "utf8")) as IndexFile;

describe("firestore.indexes.json covers every composite query", () => {
  for (const need of NEEDED) {
    it(`${need.collection}: ${need.why}`, () => {
      const hit = file.indexes.some(
        (i) => i.collectionGroup === need.collection && i.fields.map((f) => f.fieldPath).join(",") === need.fields.join(","),
      );
      expect(hit, `missing index ${need.collection}(${need.fields.join(", ")})`).toBe(true);
    });
  }

  it("has no duplicate indexes", () => {
    const keys = file.indexes.map((i) => `${i.collectionGroup}|${i.fields.map((f) => `${f.fieldPath}:${f.order}`).join(",")}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
