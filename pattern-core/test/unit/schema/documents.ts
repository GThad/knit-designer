import type { Pattern } from "../../../src/index.ts";

// Parts of a pattern document for the schema tests. The schema is checked
// through read: each test writes a document with one part of interest and
// checks whether read accepts it.

/** A segment with no rows. */
export const BODY = { type: "pattern", slug: "body", label: "", rows: [] };

/** A gauge knit on a US 8 needle. */
export const GAUGE = {
	slug: "main",
	label: "",
	needle: { us: "8" },
	stitches: 20,
	width: { value: 10, unit: "cm" },
	rows: 28,
	height: { value: 10, unit: "cm" },
};

/** A piece with no segments. */
export const PANEL = { slug: "panel", label: "", firstRow: "rs", segments: [] };

/** A mattress-stitched seam, one stitch in, from the back's left edge to the front's right. */
export const SEAM = {
	seam: [
		{ piece: "back", edge: "left", from: null, to: null, reversed: false },
		{ piece: "front", edge: "right", from: null, to: null, reversed: false },
	],
	yarn: "mc",
	method: "mattress-stitch",
	inset: 1,
};

/** The arithmetic operations. */
export const ARITHMETIC = ["add", "subtract", "multiply", "divide"] as const;

export type Rows = Pattern["pieces"][number]["segments"][number]["rows"];
