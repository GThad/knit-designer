import type { Formula } from "../../../src/index.ts";

// Fixed values: hardcoded parts of a pattern that tests build givens from,
// around the one value a test is about, which the test writes itself.

/** A formula's slug and label, for a test to give the expression it's about. */
export const FORMULA: Omit<Formula, "expression"> = {
	slug: "cast-on",
	label: "Cast on",
};
