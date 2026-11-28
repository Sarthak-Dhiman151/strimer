export type ValidatedPlacementReport = {
  branch: string;
  year: number;
  median_lpa: number;
  offers_count: number | null;
};

export const PLACEMENT_MIN_YEAR = 1990;
/** numeric(6,2) caps at 9999.99; realistic package medians stay far below. */
export const PLACEMENT_MAX_LPA = 500;

/**
 * Validates the placement report form. Returns either the DB-shaped row or
 * the first user-facing error message. The DB re-enforces year range
 * (1990–2100) and numeric precision — this gives friendly errors first and
 * keeps the reported year to the current one or earlier.
 */
export function validatePlacementReportInput(
  formData: FormData,
  currentYear = new Date().getFullYear(),
):
  { ok: true; value: ValidatedPlacementReport } | { ok: false; error: string } {
  const branch = String(formData.get("branch") ?? "").trim();
  if (branch.length < 2 || branch.length > 60) {
    return { ok: false, error: "Branch needs 2–60 characters." };
  }

  const yearRaw = Number(formData.get("year"));
  const year = Math.round(yearRaw);
  if (!Number.isFinite(yearRaw) || year !== yearRaw) {
    return { ok: false, error: "Enter the placement year as a whole number." };
  }
  if (
    year < PLACEMENT_MIN_YEAR ||
    year > Math.max(currentYear, PLACEMENT_MIN_YEAR)
  ) {
    return {
      ok: false,
      error: `Year must be between ${PLACEMENT_MIN_YEAR} and ${currentYear}.`,
    };
  }

  const lpaRaw = String(formData.get("medianLpa") ?? "").trim();
  const lpa = Number(lpaRaw);
  if (!lpaRaw || !Number.isFinite(lpa) || lpa <= 0) {
    return { ok: false, error: "Enter the median package in ₹ LPA." };
  }
  if (lpa > PLACEMENT_MAX_LPA) {
    return {
      ok: false,
      error: `Median package must be under ₹${PLACEMENT_MAX_LPA} LPA.`,
    };
  }
  if (Math.round(lpa * 100) !== lpa * 100) {
    return {
      ok: false,
      error: "Use at most two decimal places for the package.",
    };
  }

  const offersRaw = String(formData.get("offersCount") ?? "").trim();
  let offers: number | null = null;
  if (offersRaw) {
    const n = Number(offersRaw);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > 100000) {
      return {
        ok: false,
        error: "Offers count must be a whole number between 0 and 100000.",
      };
    }
    offers = n;
  }

  return {
    ok: true,
    value: {
      branch,
      year,
      median_lpa: Math.round(lpa * 100) / 100,
      offers_count: offers,
    },
  };
}

/**
 * Median of the reported medians (for the summary card). Empty input → null.
 * Counts are small so sorting is fine; rounds to 2 decimals like the column.
 */
export function medianOfMedians(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(median * 100) / 100;
}
