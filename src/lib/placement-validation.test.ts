import { describe, expect, it } from "vitest";

import {
  medianOfMedians,
  validatePlacementReportInput,
} from "./placement-validation";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const GOOD = { branch: "CSE", year: "2025", medianLpa: "19.5" };

describe("validatePlacementReportInput", () => {
  it("accepts a complete report without offers", () => {
    const r = validatePlacementReportInput(form(GOOD), 2026);
    expect(r).toEqual({
      ok: true,
      value: {
        branch: "CSE",
        year: 2025,
        median_lpa: 19.5,
        offers_count: null,
      },
    });
  });

  it("accepts an offers count", () => {
    const r = validatePlacementReportInput(
      form({ ...GOOD, offersCount: "120" }),
      2026,
    );
    expect(r.ok && r.value.offers_count).toBe(120);
  });

  it("rejects a short branch", () => {
    expect(
      validatePlacementReportInput(form({ ...GOOD, branch: "C" }), 2026).ok,
    ).toBe(false);
  });

  it("rejects out-of-range years", () => {
    expect(
      validatePlacementReportInput(form({ ...GOOD, year: "1989" }), 2026).ok,
    ).toBe(false);
    expect(
      validatePlacementReportInput(form({ ...GOOD, year: "2027" }), 2026).ok,
    ).toBe(false);
  });

  it("rejects non-integer years", () => {
    expect(
      validatePlacementReportInput(form({ ...GOOD, year: "2025.5" }), 2026).ok,
    ).toBe(false);
  });

  it("rejects missing or non-positive packages", () => {
    expect(
      validatePlacementReportInput(form({ ...GOOD, medianLpa: "" }), 2026).ok,
    ).toBe(false);
    expect(
      validatePlacementReportInput(form({ ...GOOD, medianLpa: "0" }), 2026).ok,
    ).toBe(false);
    expect(
      validatePlacementReportInput(form({ ...GOOD, medianLpa: "-4" }), 2026).ok,
    ).toBe(false);
  });

  it("rejects packages above the cap and over-precise values", () => {
    expect(
      validatePlacementReportInput(form({ ...GOOD, medianLpa: "501" }), 2026)
        .ok,
    ).toBe(false);
    expect(
      validatePlacementReportInput(form({ ...GOOD, medianLpa: "19.555" }), 2026)
        .ok,
    ).toBe(false);
  });

  it("rejects bad offers counts", () => {
    expect(
      validatePlacementReportInput(form({ ...GOOD, offersCount: "-1" }), 2026)
        .ok,
    ).toBe(false);
    expect(
      validatePlacementReportInput(form({ ...GOOD, offersCount: "12.5" }), 2026)
        .ok,
    ).toBe(false);
    expect(
      validatePlacementReportInput(
        form({ ...GOOD, offersCount: "100001" }),
        2026,
      ).ok,
    ).toBe(false);
  });

  it("allows the current year and trims nothing silently", () => {
    expect(
      validatePlacementReportInput(form({ ...GOOD, year: "2026" }), 2026).ok,
    ).toBe(true);
    expect(
      validatePlacementReportInput(
        form({ ...GOOD, branch: "  Mechanical Engineering  " }),
        2026,
      ),
    ).toMatchObject({ ok: true, value: { branch: "Mechanical Engineering" } });
  });
});

describe("medianOfMedians", () => {
  it("returns null for no data", () => {
    expect(medianOfMedians([])).toBeNull();
  });

  it("picks the middle value for odd counts", () => {
    expect(medianOfMedians([12, 30, 5])).toBe(12);
  });

  it("averages the middle two for even counts", () => {
    expect(medianOfMedians([10, 20, 30, 40])).toBe(25);
  });

  it("rounds to two decimals", () => {
    expect(medianOfMedians([1, 2])).toBe(1.5);
    expect(medianOfMedians([1, 2, 2.05])).toBe(2);
  });
});
