import { FORMAT_VERSION, type Pattern } from "../../../src/index.ts";

// Test data of the domain: hardcoded patterns and parts of patterns, for tests
// to build givens from.

type Piece = Pattern["pieces"][number];
type Segment = Piece["segments"][number];
type RowEntry = Segment["rows"][number];
type Operation = Extract<
	RowEntry,
	{ operations: unknown }
>["operations"][number];

/** A pattern with nothing in it. */
export const EMPTY: Pattern = {
	version: FORMAT_VERSION,
	slug: "test",
	label: "",
	description: "",
	sizes: [],
	gauges: [],
	measurements: [],
	formulas: [],
	construction: "flat",
	yarns: [],
	pieces: [],
	finishing: [],
};

/** The main color, the only yarn the patterns here use. */
export const MC = { slug: "mc", label: "", color: "" };

/** A knit stitch in the main color. */
export const K: Operation = { stitch: "k", yarn: "mc" };

/** A purl stitch in the main color. */
export const P: Operation = { stitch: "p", yarn: "mc" };

/** Knits every loop left on the left needle. */
export const KNIT_ACROSS: Operation = {
	repeat: [K],
	times: { untilRemaining: 0 },
};

/** Purls every loop left on the left needle. */
export const PURL_ACROSS: Operation = {
	repeat: [P],
	times: { untilRemaining: 0 },
};

/** Casts on 4 stitches: a slip knot, then 3 long-tail cast ons. */
export const CAST_ON: Segment = {
	type: "castOn",
	slug: "cast-on",
	label: "",
	rows: [
		{
			operations: [
				{ stitch: "slip-knot", yarn: "mc" },
				{
					repeat: [{ stitch: "long-tail-cast-on", yarn: "mc" }],
					times: 3,
				},
			],
			short: false,
		},
	],
};

/** Two rows of stockinette: a knit row, then a purl row. */
export const STOCKINETTE: Segment = {
	type: "pattern",
	slug: "pattern",
	label: "",
	rows: [
		{ operations: [KNIT_ACROSS], short: false },
		{ operations: [PURL_ACROSS], short: false },
	],
};

/** Knits one, binds off every other loop knitwise, then fastens off. */
export const BIND_OFF: Segment = {
	type: "bindOff",
	slug: "bind-off",
	label: "",
	rows: [
		{
			operations: [
				K,
				{
					repeat: [{ stitch: "bo-kwise", yarn: "mc" }],
					times: { untilRemaining: 0 },
				},
				{ stitch: "fasten-off", yarn: "mc" },
			],
			short: false,
		},
	],
};

/** A 4-stitch swatch: cast on, two rows of stockinette from the right side, bind off. */
export const SWATCH: Pattern = {
	...EMPTY,
	yarns: [MC],
	pieces: [
		{
			slug: "swatch",
			label: "",
			firstRow: "rs",
			segments: [CAST_ON, STOCKINETTE, BIND_OFF],
		},
	],
};
