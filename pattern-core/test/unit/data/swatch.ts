import type {
	Operation,
	Pattern,
	Piece,
	Segment,
	WorkStitch,
} from "../../../src/index.ts";
import { EMPTY_PATTERN, PIECE, SIZED_PATTERN } from "./values.ts";

// Parts of a small swatch, for resolving's tests to build givens from: one
// yarn, 4 stitches cast on, rows of stockinette and a bind off.

/** The main color, the only yarn the swatch uses. */
const MC = { slug: "mc", label: "", color: "" };

/** A knit stitch in the main color. */
export const K: WorkStitch = { stitch: "k", yarn: "mc" };

/** A purl stitch in the main color. */
export const P: WorkStitch = { stitch: "p", yarn: "mc" };

/** A slip knot in the main color: the first loop of a cast on. */
export const SLIP_KNOT: WorkStitch = { stitch: "slip-knot", yarn: "mc" };

/** A long-tail cast on stitch in the main color. */
export const LONG_TAIL_CAST_ON: WorkStitch = {
	stitch: "long-tail-cast-on",
	yarn: "mc",
};

/** A knitwise bind off stitch in the main color. */
export const BO_KWISE: WorkStitch = { stitch: "bo-kwise", yarn: "mc" };

/** Fastening off the last loop, in the main color. */
export const FASTEN_OFF: WorkStitch = { stitch: "fasten-off", yarn: "mc" };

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
			operations: [SLIP_KNOT, { repeat: [LONG_TAIL_CAST_ON], times: 3 }],
			short: false,
		},
	],
};

/** Casts on 6 stitches, enough to work and bind off a few in one row. */
export const CAST_ON_6: Segment = {
	...CAST_ON,
	rows: [
		{
			operations: [SLIP_KNOT, { repeat: [LONG_TAIL_CAST_ON], times: 5 }],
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
				{ repeat: [BO_KWISE], times: { untilRemaining: 0 } },
				FASTEN_OFF,
			],
			short: false,
		},
	],
};

/** The swatch's one piece: cast on, two rows of stockinette from the right side, bind off. */
export const SWATCH_PIECE: Piece = {
	slug: "swatch",
	label: "",
	firstRow: "rs",
	segments: [CAST_ON, STOCKINETTE, BIND_OFF],
};

/** A 4-stitch swatch, in the main color. */
export const SWATCH: Pattern = {
	...EMPTY_PATTERN,
	yarns: [MC],
	pieces: [SWATCH_PIECE],
};

/** The swatch in `SIZED_PATTERN`'s sizes, cast on to its `cast-on` formula. */
export const SIZED_SWATCH: Pattern = {
	...SIZED_PATTERN,
	yarns: [MC],
	pieces: [
		{
			...PIECE,
			segments: [
				{
					...CAST_ON,
					rows: [
						{
							operations: [
								SLIP_KNOT,
								{
									repeat: [LONG_TAIL_CAST_ON],
									times: { subtract: [{ formula: "cast-on" }, 1] },
								},
							],
							short: false,
						},
					],
				},
				STOCKINETTE,
				BIND_OFF,
			],
		},
	],
};
