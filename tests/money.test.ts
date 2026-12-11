import { describe, expect, it } from "vitest";
import { centavosToInput, formatPeso, parsePesoToCentavos } from "@/lib/money";

describe("parsePesoToCentavos", () => {
  it.each([
    ["0", 0],
    ["1", 100],
    ["1.5", 150],
    ["1.05", 105],
    ["0.07", 7],
    ["1,234.56", 123456],
    ["₱ 99", 9900],
    ["19.99", 1999], // would be 1998.9999… with float math
    ["0.1", 10],
    ["000123.40", 12340],
  ])("parses %s -> %d", (input, expected) => {
    expect(parsePesoToCentavos(input)).toBe(expected);
  });

  it.each(["", "abc", "-5", "1.234", "1.", ".5", "1e3", "1,2,3x", "9999999999999"])(
    "rejects %j",
    (input) => {
      expect(parsePesoToCentavos(input)).toBeNull();
    },
  );
});

describe("formatPeso", () => {
  it("formats with grouping and two decimals", () => {
    expect(formatPeso(0)).toBe("₱0.00");
    expect(formatPeso(5)).toBe("₱0.05");
    expect(formatPeso(123456)).toBe("₱1,234.56");
    expect(formatPeso(100000000)).toBe("₱1,000,000.00");
  });
  it("formats negatives", () => {
    expect(formatPeso(-250)).toBe("-₱2.50");
  });
  it("rejects non-integers", () => {
    expect(() => formatPeso(10.5)).toThrow();
  });
});

describe("centavosToInput", () => {
  it("round-trips with the parser", () => {
    for (const c of [0, 1, 99, 100, 12345, 99999999]) {
      expect(parsePesoToCentavos(centavosToInput(c))).toBe(c);
    }
  });
});
