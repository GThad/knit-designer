import {
	FORMAT_VERSION,
	type Formula,
	type Operation,
	type Pattern,
	type Piece,
	type RowEntry,
	type Segment,
	type WorkStitch,
} from "../../../src/index.ts";

// Fixed values: hardcoded parts of a pattern that tests build givens from,
// around the one value a test is about, which the test writes itself, and
// hardcoded inputs for properties to try first. Among those are patterns at
// the format's bounds: generated patterns come near the bounds but aren't
// sure to reach them, so these state them exactly, written out rather than
// imported from the schema so that a reader can check them.

/** The longest slug: 500 characters. */
const LONGEST_SLUG = "a".repeat(500);

/**
 * The longest label: 2,000 characters, each of two UTF-16 code units, so
 * that a label counted in code units would be too long.
 */
const LONGEST_LABEL = "😀".repeat(2000);

/** The longest description: 300,000 characters of two code units each. */
const LONGEST_DESCRIPTION = "😀".repeat(300_000);

/** A list of `count` items: `items`, then `filler` for every other item. */
function filledTo<Item>(
	count: number,
	items: readonly Item[],
	filler: Item,
): Item[] {
	return [
		...items,
		...Array.from({ length: count - items.length }, () => filler),
	];
}

/**
 * A record of `count` entries, each `value`: the first under the longest
 * slug, the rest under `m1`, `m2` and so on.
 */
function recordOf<Value>(count: number, value: Value): Record<string, Value> {
	return Object.fromEntries([
		[LONGEST_SLUG, value],
		...Array.from({ length: count - 1 }, (_, index) => [
			`m${index + 1}`,
			value,
		]),
	]);
}

/** The work-stitch operation the longest lists of operations are filled with. */
const KNIT: Operation = { stitch: "k", yarn: "a" };

/** The row the longest lists of row entries are filled with. */
const EMPTY_ROW: RowEntry = { operations: [], short: false };

/** A pattern with every list empty: sizes, gauges, pieces and all the rest. */
const EMPTY_PATTERN: Pattern = {
	version: FORMAT_VERSION,
	slug: "a",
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

/**
 * A pattern with one of every object, each value in it at its least: slugs
 * of one character, empty text, empty records and lists inside them, amounts
 * of 0.01, an inset of 1 and an expression number of -1,000,000.
 */
const LEAST_PATTERN: Pattern = {
	version: FORMAT_VERSION,
	slug: "a",
	label: "",
	description: "",
	sizes: [{ slug: "a", label: "", measurements: {} }],
	gauges: [
		{
			slug: "a",
			label: "",
			needle: { us: "0000" },
			stitches: 0.01,
			width: { value: 0.01, unit: "mm" },
			rows: 0.01,
			height: { value: 0.01, unit: "mm" },
		},
	],
	measurements: [{ slug: "a", label: "" }],
	formulas: [
		{
			slug: "a",
			label: "",
			expression: {
				round: { perSize: {} },
				to: 0.01,
				direction: "down",
			},
		},
		{ slug: "b", label: "", expression: -1_000_000 },
	],
	construction: "flat",
	yarns: [{ slug: "a", label: "", color: "" }],
	pieces: [
		{
			slug: "a",
			label: "",
			firstRow: "rs",
			segments: [
				{
					type: "castOn",
					slug: "a",
					label: "",
					rows: [
						{ operations: [], short: false },
						{ operations: [{ repeat: [], times: 1 }], short: false },
						{ repeat: [], times: 1 },
					],
				},
			],
		},
	],
	finishing: [
		{
			seam: [
				{ piece: "a", edge: "left", from: null, to: null, reversed: false },
				{ piece: "a", edge: "right", from: null, to: null, reversed: false },
			],
			yarn: "a",
			method: "mattress-stitch",
			inset: 1,
		},
	],
};

/**
 * A pattern with every value at its most: slugs, labels and the description
 * as long as they can be, amounts of 100,000, an inset of 1,000 and
 * expression numbers of 1,000,000, and every list and record as long as it
 * can be. Each list's first item holds the longest lists and text inside
 * it; the rest are as small as they can be, to keep the pattern small enough
 * to read quickly.
 */
const MOST_PATTERN: Pattern = {
	version: FORMAT_VERSION,
	slug: LONGEST_SLUG,
	label: LONGEST_LABEL,
	description: LONGEST_DESCRIPTION,
	sizes: filledTo(
		1000,
		[
			{
				slug: LONGEST_SLUG,
				label: LONGEST_LABEL,
				measurements: recordOf(1000, { value: 100_000, unit: "in" }),
			},
		],
		{ slug: "a", label: "", measurements: {} },
	),
	gauges: filledTo(
		1000,
		[
			{
				slug: LONGEST_SLUG,
				label: LONGEST_LABEL,
				needle: { metric: "25mm" },
				stitches: 100_000,
				width: { value: 100_000, unit: "in" },
				rows: 100_000,
				height: { value: 100_000, unit: "in" },
			},
		],
		{
			slug: "a",
			label: "",
			needle: { us: "50" },
			stitches: 1,
			width: { value: 1, unit: "cm" },
			rows: 1,
			height: { value: 1, unit: "cm" },
		},
	),
	measurements: filledTo(1000, [{ slug: LONGEST_SLUG, label: LONGEST_LABEL }], {
		slug: "a",
		label: "",
	}),
	formulas: filledTo(
		1000,
		[
			{
				slug: LONGEST_SLUG,
				label: LONGEST_LABEL,
				expression: {
					round: { perSize: recordOf(1000, 1_000_000) },
					to: 100_000,
					direction: "up",
				},
			},
		],
		{ slug: "a", label: "", expression: 1_000_000 },
	),
	construction: "flat",
	yarns: filledTo(
		1000,
		[{ slug: LONGEST_SLUG, label: LONGEST_LABEL, color: LONGEST_LABEL }],
		{ slug: "a", label: "", color: "" },
	),
	pieces: filledTo(
		1000,
		[
			{
				slug: LONGEST_SLUG,
				label: LONGEST_LABEL,
				firstRow: "ws",
				segments: filledTo(
					1000,
					[
						{
							type: "pattern",
							slug: LONGEST_SLUG,
							label: LONGEST_LABEL,
							rows: filledTo<RowEntry>(
								10_000,
								[
									{
										operations: filledTo<Operation>(
											10_000,
											[{ repeat: filledTo(10_000, [], KNIT), times: 1 }],
											KNIT,
										),
										short: false,
									},
									{ repeat: filledTo(10_000, [], EMPTY_ROW), times: 1 },
								],
								EMPTY_ROW,
							),
						},
					],
					{ type: "bindOff", slug: "a", label: "", rows: [] },
				),
			},
		],
		{ slug: "a", label: "", firstRow: "rs", segments: [] },
	),
	finishing: filledTo(
		1000,
		[
			{
				seam: [
					{
						piece: LONGEST_SLUG,
						edge: "top",
						from: LONGEST_SLUG,
						to: LONGEST_SLUG,
						reversed: true,
					},
					{
						piece: LONGEST_SLUG,
						edge: "bottom",
						from: LONGEST_SLUG,
						to: LONGEST_SLUG,
						reversed: true,
					},
				],
				yarn: LONGEST_SLUG,
				method: "mattress-stitch",
				inset: 1000,
			},
		],
		{
			seam: [
				{ piece: "a", edge: "left", from: null, to: null, reversed: false },
				{ piece: "a", edge: "right", from: null, to: null, reversed: false },
			],
			yarn: "a",
			method: "mattress-stitch",
			inset: 1,
		},
	),
};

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

/**
 * A pattern with nothing in it but one formula, whose expression is `1`
 * rounded again and again, so that the pattern nests `depth` levels deep:
 * the pattern, its formulas and the formula are the first 3, and each round
 * is one more.
 */
export function patternNestedTo(depth: number): Pattern {
	let expression: Formula["expression"] = 1;
	for (let level = 4; level <= depth; level += 1) {
		expression = { round: expression, to: 1, direction: "nearest" };
	}
	return {
		version: FORMAT_VERSION,
		slug: "nested",
		label: "",
		description: "",
		sizes: [],
		gauges: [],
		measurements: [],
		formulas: [{ ...FORMULA, expression }],
		construction: "flat",
		yarns: [],
		pieces: [],
		finishing: [],
	};
}

/**
 * The patterns at the format's bounds, for properties to try first: every
 * list empty, every value at its least, every value at its most, and nested
 * as deeply as the format allows, 50 levels.
 */
export const BOUNDARY_PATTERNS: readonly Pattern[] = [
	EMPTY_PATTERN,
	LEAST_PATTERN,
	MOST_PATTERN,
	patternNestedTo(50),
];

/**
 * A pattern in two sizes, for evaluating counts: a width of 18 cm in size `s`
 * and 8 in in size `m`, a stockinette gauge of 22 stitches to 4 in, and two
 * formulas. `width-stitches` is the width's stitches at the gauge;
 * `cast-on` rounds that to the nearest multiple of 4 and adds 2.
 */
export const SIZED_PATTERN: Pattern = {
	...EMPTY_PATTERN,
	sizes: [
		{
			slug: "s",
			label: "",
			measurements: { width: { value: 18, unit: "cm" } },
		},
		{
			slug: "m",
			label: "",
			measurements: { width: { value: 8, unit: "in" } },
		},
	],
	gauges: [
		{
			slug: "stockinette",
			label: "",
			needle: { us: "6" },
			stitches: 22,
			width: { value: 4, unit: "in" },
			rows: 30,
			height: { value: 4, unit: "in" },
		},
	],
	measurements: [{ slug: "width", label: "" }],
	formulas: [
		{
			slug: "width-stitches",
			label: "",
			expression: {
				divide: [
					{
						multiply: [
							{ measurement: "width" },
							{ gauge: "stockinette", of: "stitches" },
						],
					},
					{ gauge: "stockinette", of: "width" },
				],
			},
		},
		{
			slug: "cast-on",
			label: "",
			expression: {
				add: [
					{
						round: { formula: "width-stitches" },
						to: 4,
						direction: "nearest",
					},
					2,
				],
			},
		},
	],
};

/** A knit stitch in the main color. */
export const K: WorkStitch = { stitch: "k", yarn: "mc" };

/** A piece worked from the right side, with no segments. */
export const PIECE: Piece = {
	slug: "swatch",
	label: "",
	firstRow: "rs",
	segments: [],
};

/** A pattern segment with no rows. */
export const PATTERN_SEGMENT: Segment = {
	type: "pattern",
	slug: "pattern",
	label: "",
	rows: [],
};

export { EMPTY_PATTERN };
