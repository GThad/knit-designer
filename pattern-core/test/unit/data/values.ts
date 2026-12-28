import {
	FORMAT_VERSION,
	type Formula,
	type Pattern,
} from "../../../src/index.ts";

// Fixed values: hardcoded parts of a pattern that tests build givens from,
// around the one value a test is about, which the test writes itself, and
// hardcoded inputs for properties to try first.

/** A formula's slug and label, for a test to give the expression it's about. */
export const FORMULA: Omit<Formula, "expression"> = {
	slug: "cast-on",
	label: "Cast on",
};

/**
 * A pattern whose one formula is a negative zero, which PATTERNS generates
 * only now and then, for properties to try first.
 */
export const NEGATIVE_ZERO_PATTERN: Pattern = {
	version: FORMAT_VERSION,
	slug: "zero",
	label: "",
	description: "",
	sizes: [],
	gauges: [],
	measurements: [],
	formulas: [{ ...FORMULA, expression: -0 }],
	construction: "flat",
	yarns: [],
	pieces: [],
	finishing: [],
};
