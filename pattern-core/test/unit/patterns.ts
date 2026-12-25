import {
	FORMAT_VERSION,
	type Pattern,
	type ResolvedPattern,
	resolve,
} from "../../src/index.ts";

// Small patterns for tests: a yarn and one piece built
// from a cast on, the given pattern rows and a bind off.

type Segment = Pattern["pieces"][number]["segments"][number];
type RowEntry = Segment["rows"][number];
type StitchEntry = Extract<RowEntry, { stitches: unknown }>["stitches"][number];

const knit: StitchEntry = { operation: "k", yarn: "mc" };

const castOn = (stitches: number): Segment => ({
	type: "castOn",
	slug: "cast-on",
	label: "",
	gauge: null,
	rows: [
		{ join: "mc" },
		{
			stitches: [
				{ operation: "slip-knot", yarn: "mc" },
				{
					repeat: [{ operation: "long-tail-cast-on", yarn: "mc" }],
					times: stitches - 1,
				},
			],
			short: false,
		},
	],
});

/** The standard bind off, after a wrong-side row, then the yarn cut. */
const bindOff = (): Segment => ({
	type: "bindOff",
	slug: "bind-off",
	label: "",
	gauge: null,
	rows: [
		{
			stitches: [
				knit,
				{
					repeat: [knit, { operation: "pass-over", yarn: null }],
					times: { untilRemaining: 0 },
				},
				{ operation: "fasten-off", yarn: "mc" },
			],
			short: false,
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

/** A pattern with nothing in it, for tests to build on. */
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
	seamMethods: [],
	finishing: [],
};

/** A one-piece pattern; segments default to a cast on, `rows`, a bind off. */
export const swatch = (
	rows: readonly RowEntry[],
	options: { readonly stitches?: number; readonly firstRow?: "rs" | "ws" } = {},
): Pattern => ({
	...EMPTY,
	yarns: [{ slug: "mc", label: "", color: "" }],
	pieces: [
		{
			slug: "swatch",
			label: "",
			firstRow: options.firstRow ?? "rs",
			segments: [
				castOn(options.stitches ?? 4),
				{ type: "pattern", slug: "pattern", label: "", rows, gauge: null },
				bindOff(),
			],
		},
	],
});

/** Resolves a pattern without sizes. */
export const resolveOnly = (pattern: Pattern): ResolvedPattern =>
	resolve(pattern, undefined);
