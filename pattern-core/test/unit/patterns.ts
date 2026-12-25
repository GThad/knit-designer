import {
	FORMAT_VERSION,
	type Pattern,
	type ResolvedPattern,
	resolve,
} from "../../src/index.ts";

// Small patterns for tests: a yarn, the basic operations, and one piece built
// from a cast on, the given pattern rows and a bind off.

type Segment = Pattern["pieces"][number]["segments"][number];
type RowEntry = Segment["rows"][number];
type StitchEntry = Extract<RowEntry, { stitches: unknown }>["stitches"][number];

const knit: StitchEntry = { operation: "k", yarn: "mc" };

const operations: Pattern["operations"] = [
	{ slug: "k", motions: [{ do: "knit", loops: 1, through: "front" }] },
	{ slug: "p", motions: [{ do: "purl", loops: 1, through: "front" }] },
	{ slug: "k2tog", motions: [{ do: "knit", loops: 2, through: "front" }] },
	{
		slug: "m1l",
		motions: [
			{ do: "liftStrand", from: "front" },
			{ do: "knit", loops: 1, through: "back" },
		],
	},
	{ slug: "slip-knot", motions: [{ do: "slipKnot" }] },
	{
		slug: "long-tail",
		motions: [
			{ do: "formLoop", yarn: "tail", on: "thumb" },
			{ do: "knitHeld", yarn: "working" },
		],
	},
	{ slug: "pso", motions: [{ do: "passOver" }] },
	{
		slug: "fasten-off",
		motions: [{ do: "cutYarn" }, { do: "pullThrough" }],
	},
];

const castOn = (stitches: number): Segment => ({
	type: "castOn",
	rows: [
		{ join: "mc" },
		{
			stitches: [
				{ operation: "slip-knot", yarn: "mc" },
				{
					repeat: [{ operation: "long-tail", yarn: "mc" }],
					times: stitches - 1,
				},
			],
		},
	],
});

/** The standard bind off, after a wrong-side row, then the yarn cut. */
const bindOff = (): Segment => ({
	type: "bindOff",
	rows: [
		{
			stitches: [
				knit,
				{
					repeat: [knit, { operation: "pso" }],
					times: { untilRemaining: 0 },
				},
				{ operation: "fasten-off", yarn: "mc" },
			],
		},
	],
});

export const k = knit;
export const p: StitchEntry = { operation: "p", yarn: "mc" };

/** Repeats a stitch until the left needle holds `remaining` loops. */
export const across = (stitch: StitchEntry, remaining = 0): StitchEntry => ({
	repeat: [stitch],
	times: { untilRemaining: remaining },
});

/** A one-piece pattern; segments default to a cast on, `rows`, a bind off. */
export const swatch = (
	rows: readonly RowEntry[],
	options: { readonly stitches?: number; readonly firstRow?: "rs" | "ws" } = {},
): Pattern => ({
	version: FORMAT_VERSION,
	construction: "flat",
	firstRow: options.firstRow ?? "rs",
	yarns: [{ slug: "mc" }],
	operations,
	pieces: [
		{
			slug: "swatch",
			segments: [
				castOn(options.stitches ?? 4),
				{ type: "pattern", rows },
				bindOff(),
			],
		},
	],
});

/** Resolves a pattern without sizes. */
export const resolveOnly = (pattern: Pattern): ResolvedPattern =>
	resolve(pattern, undefined);
