import {
	FORMAT_VERSION,
	type Formula,
	type Gauge,
	type Operation,
	type Pattern,
	type Piece,
	type RowEntry,
	type Seam,
	type Segment,
	type Size,
} from "../../../src/index.ts";

// Fixed values: hardcoded parts of a pattern that tests build givens from,
// around the one value a test is about, which the test writes itself, and
// hardcoded inputs for properties to try first. Among those are patterns at
// the format's bounds: generated patterns come near the bounds but aren't
// sure to reach them, so these state them exactly, written out rather than
// imported from the schema so that a reader can check them.

/**
 * A longest slug, of 500 characters: `character` 500 times, so that each
 * definition of a pattern can have one of its own.
 */
function longestSlug(character: string): string {
	return character.repeat(500);
}

/** The longest slug the definitions of each kind in the longest pattern have. */
const LONGEST_SLUGS = {
	pattern: longestSlug("a"),
	size: longestSlug("b"),
	gauge: longestSlug("c"),
	measurement: longestSlug("d"),
	formula: longestSlug("e"),
	yarn: longestSlug("f"),
	piece: longestSlug("g"),
} as const;

/**
 * The longest label: 2,000 characters, each of two UTF-16 code units, so
 * that a label counted in code units would be too long.
 */
const LONGEST_LABEL = "😀".repeat(2000);

/** The longest description: 300,000 characters of two code units each. */
const LONGEST_DESCRIPTION = "😀".repeat(300_000);

/**
 * A list of `count` items: `items`, then `filler` of each other item's
 * number, from 1, for the rest.
 */
function filledTo<Item>(
	count: number,
	items: readonly Item[],
	filler: (number: number) => Item,
): Item[] {
	return [
		...items,
		...Array.from({ length: count - items.length }, (_, index) =>
			filler(index + 1),
		),
	];
}

/**
 * A record of `count` entries, each `value`: the first under the longest
 * measurement's slug, the rest under `m1`, `m2` and so on.
 */
function recordOf<Value>(count: number, value: Value): Record<string, Value> {
	return Object.fromEntries([
		[LONGEST_SLUGS.measurement, value],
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
 * of one character, each definition's its own, empty text, empty records and lists inside them, lengths
 * of 0.01, gauge stitches and rows of 1, a multiple to round to of 1, counts
 * of 0 and, where they can't be 0, 1, an inset of 1 and an expression number
 * of -1,000,000.
 */
const LEAST_PATTERN: Pattern = {
	version: FORMAT_VERSION,
	slug: "a",
	label: "",
	description: "",
	sizes: [{ slug: "b", label: "", measurements: {} }],
	gauges: [
		{
			slug: "c",
			label: "",
			needle: { us: "0000" },
			stitches: 1,
			width: { value: 0.01, unit: "mm" },
			rows: 1,
			height: { value: 0.01, unit: "mm" },
		},
	],
	measurements: [{ slug: "d", label: "" }],
	formulas: [
		{
			slug: "e",
			label: "",
			expression: {
				round: { perSize: {} },
				to: 1,
				direction: "down",
			},
		},
		{ slug: "f", label: "", expression: -1_000_000 },
	],
	construction: "flat",
	yarns: [{ slug: "g", label: "", color: "" }],
	pieces: [
		{
			slug: "h",
			label: "",
			firstRow: "rs",
			segments: [
				{
					type: "castOn",
					slug: "a",
					label: "",
					rows: [
						{ operations: [], short: false },
						{
							operations: [
								{ repeat: [], times: 0 },
								{ hold: { slug: "a", label: "" }, stitches: 1 },
								{
									pickUp: {
										piece: "h",
										edge: "left",
										from: null,
										to: null,
										reversed: false,
									},
									with: { stitch: "k", yarn: "g" },
									stitches: 1,
								},
							],
							short: false,
						},
						{ repeat: [], times: 0 },
						{ repeat: [], times: { untilStitches: 1 } },
					],
				},
			],
		},
	],
	finishing: [
		{
			seam: [
				{ piece: "h", edge: "left", from: null, to: null, reversed: false },
				{ piece: "h", edge: "right", from: null, to: null, reversed: false },
			],
			yarn: "g",
			method: "mattress-stitch",
			inset: 1,
		},
	],
};

/**
 * A pattern with every value at its most: slugs, labels and the description
 * as long as they can be, lengths, gauge stitches and rows and a multiple
 * to round to of 100,000, an inset of 1,000, and expression numbers and
 * counts of 1,000,000, and every list and record as long as it
 * can be. Each list's first item holds the longest lists and text inside
 * it; the rest are as small as they can be, to keep the pattern small enough
 * to read quickly.
 */
const MOST_PATTERN: Pattern = {
	version: FORMAT_VERSION,
	slug: LONGEST_SLUGS.pattern,
	label: LONGEST_LABEL,
	description: LONGEST_DESCRIPTION,
	sizes: filledTo<Size>(
		1000,
		[
			{
				slug: LONGEST_SLUGS.size,
				label: LONGEST_LABEL,
				measurements: recordOf(1000, { value: 100_000, unit: "in" }),
			},
		],
		(number) => ({ slug: `size-${number}`, label: "", measurements: {} }),
	),
	gauges: filledTo<Gauge>(
		1000,
		[
			{
				slug: LONGEST_SLUGS.gauge,
				label: LONGEST_LABEL,
				needle: { metric: "25mm" },
				stitches: 100_000,
				width: { value: 100_000, unit: "in" },
				rows: 100_000,
				height: { value: 100_000, unit: "in" },
			},
		],
		(number) => ({
			slug: `gauge-${number}`,
			label: "",
			needle: { us: "50" },
			stitches: 1,
			width: { value: 1, unit: "cm" },
			rows: 1,
			height: { value: 1, unit: "cm" },
		}),
	),
	measurements: filledTo(
		1000,
		[{ slug: LONGEST_SLUGS.measurement, label: LONGEST_LABEL }],
		(number) => ({ slug: `measurement-${number}`, label: "" }),
	),
	formulas: filledTo<Formula>(
		1000,
		[
			{
				slug: LONGEST_SLUGS.formula,
				label: LONGEST_LABEL,
				expression: {
					round: { perSize: recordOf(1000, 1_000_000) },
					to: 100_000,
					direction: "up",
				},
			},
		],
		(number) => ({
			slug: `formula-${number}`,
			label: "",
			expression: 1_000_000,
		}),
	),
	construction: "flat",
	yarns: filledTo(
		1000,
		[{ slug: LONGEST_SLUGS.yarn, label: LONGEST_LABEL, color: LONGEST_LABEL }],
		(number) => ({ slug: `yarn-${number}`, label: "", color: "" }),
	),
	pieces: filledTo<Piece>(
		1000,
		[
			{
				slug: LONGEST_SLUGS.piece,
				label: LONGEST_LABEL,
				firstRow: "ws",
				segments: filledTo<Segment>(
					1000,
					[
						{
							type: "pattern",
							slug: longestSlug("a"),
							label: LONGEST_LABEL,
							rows: filledTo<RowEntry>(
								10_000,
								[
									{
										operations: filledTo<Operation>(
											10_000,
											[
												{
													repeat: filledTo<Operation>(10_000, [], () => KNIT),
													times: 1_000_000,
												},
											],
											() => KNIT,
										),
										short: false,
									},
									{
										repeat: filledTo<RowEntry>(10_000, [], () => EMPTY_ROW),
										times: 1_000_000,
									},
								],
								() => EMPTY_ROW,
							),
						},
					],
					(number) => ({
						type: "bindOff",
						slug: `segment-${number}`,
						label: "",
						rows: [],
					}),
				),
			},
		],
		(number) => ({
			slug: `piece-${number}`,
			label: "",
			firstRow: "rs",
			segments: [],
		}),
	),
	finishing: filledTo<Seam>(
		1000,
		[
			{
				seam: [
					{
						piece: LONGEST_SLUGS.piece,
						edge: "top",
						from: longestSlug("a"),
						to: longestSlug("a"),
						reversed: true,
					},
					{
						piece: LONGEST_SLUGS.piece,
						edge: "bottom",
						from: longestSlug("a"),
						to: longestSlug("a"),
						reversed: true,
					},
				],
				yarn: LONGEST_SLUGS.yarn,
				method: "mattress-stitch",
				inset: 1000,
			},
		],
		() => ({
			seam: [
				{ piece: "a", edge: "left", from: null, to: null, reversed: false },
				{ piece: "a", edge: "right", from: null, to: null, reversed: false },
			],
			yarn: "a",
			method: "mattress-stitch",
			inset: 1,
		}),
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
