import { describe, expect, it } from "vitest";
import {
	type Evaluated,
	evaluate,
	type Pattern,
	type RowEntry,
} from "../../../../src/index.ts";
import {
	EMPTY_PATTERN,
	K,
	PATTERN_SEGMENT,
	PIECE,
	SIZED_PATTERN,
} from "../../data/values.ts";

/** Three stitches in size `s`, five in size `m`. */
const THREE = { perSize: { s: 3, m: 5 } } as const;

describe("evaluate", () => {
	describe("a count in each place a row entry has one", () => {
		it.each<[string, RowEntry, Evaluated<RowEntry>]>([
			[
				"an operation repeat's times",
				{ operations: [{ repeat: [K], times: THREE }], short: false },
				{ operations: [{ repeat: [K], times: 3 }], short: false },
			],
			[
				"an operation repeat until a number of stitches remain",
				{
					operations: [{ repeat: [K], times: { untilRemaining: THREE } }],
					short: false,
				},
				{
					operations: [{ repeat: [K], times: { untilRemaining: 3 } }],
					short: false,
				},
			],
			[
				"an operation repeat until a number of stitches before a marker",
				{
					operations: [
						{
							repeat: [K],
							times: { untilMarker: "side", before: THREE },
						},
					],
					short: false,
				},
				{
					operations: [
						{ repeat: [K], times: { untilMarker: "side", before: 3 } },
					],
					short: false,
				},
			],
			[
				"an operation repeat inside another",
				{
					operations: [{ repeat: [{ repeat: [K], times: THREE }], times: 2 }],
					short: false,
				},
				{
					operations: [{ repeat: [{ repeat: [K], times: 3 }], times: 2 }],
					short: false,
				},
			],
			[
				"the stitches a hold takes",
				{
					operations: [{ hold: { slug: "rest", label: "" }, stitches: THREE }],
					short: false,
				},
				{
					operations: [{ hold: { slug: "rest", label: "" }, stitches: 3 }],
					short: false,
				},
			],
			[
				"the stitches a pick-up makes",
				{
					operations: [
						{
							pickUp: {
								piece: "back",
								edge: "top",
								from: null,
								to: null,
								reversed: false,
							},
							with: { stitch: "pick-up-and-knit", yarn: "mc" },
							stitches: THREE,
						},
					],
					short: false,
				},
				{
					operations: [
						{
							pickUp: {
								piece: "back",
								edge: "top",
								from: null,
								to: null,
								reversed: false,
							},
							with: { stitch: "pick-up-and-knit", yarn: "mc" },
							stitches: 3,
						},
					],
					short: false,
				},
			],
			[
				"a row repeat's times",
				{ repeat: [{ operations: [K], short: false }], times: THREE },
				{ repeat: [{ operations: [K], short: false }], times: 3 },
			],
			[
				"a row repeat until a number of stitches",
				{
					repeat: [{ operations: [K], short: false }],
					times: { untilStitches: THREE },
				},
				{
					repeat: [{ operations: [K], short: false }],
					times: { untilStitches: 3 },
				},
			],
		])("works out %s", (_, entry, expected) => {
			const pattern: Pattern = {
				...SIZED_PATTERN,
				pieces: [
					{ ...PIECE, segments: [{ ...PATTERN_SEGMENT, rows: [entry] }] },
				],
			};

			const sized = evaluate(pattern, "s");

			expect(sized.pieces[0]?.segments[0]?.rows[0]).toEqual(expected);
		});
	});

	describe("a count from a formula", () => {
		it.each([
			// 18 cm at 22 stitches per 4 in is 38.98 stitches, rounded to 40,
			// plus 2.
			["s", 42],
			// 8 in at 22 stitches per 4 in is exactly 44 stitches, plus 2.
			["m", 46],
		])("works it out in size %s: %i", (size, stitches) => {
			const pattern: Pattern = {
				...SIZED_PATTERN,
				pieces: [
					{
						...PIECE,
						segments: [
							{
								...PATTERN_SEGMENT,
								rows: [
									{
										operations: [
											{ repeat: [K], times: { formula: "cast-on" } },
										],
										short: false,
									},
								],
							},
						],
					},
				],
			};

			const sized = evaluate(pattern, size);

			expect(sized.pieces[0]?.segments[0]?.rows[0]).toEqual({
				operations: [{ repeat: [K], times: stitches }],
				short: false,
			});
		});
	});

	describe("a pattern with a seam", () => {
		it("keeps everything but its sizes and formulas as it is", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				pieces: [
					{
						slug: "front",
						label: "Front",
						firstRow: "ws",
						segments: [
							{
								type: "castOn",
								slug: "cast-on",
								label: "Cast on",
								rows: [
									{
										operations: [{ stitch: "slip-knot", yarn: "mc" }],
										short: false,
									},
									{ cut: "mc" },
								],
							},
						],
					},
				],
				finishing: [
					{
						seam: [
							{
								piece: "front",
								edge: "left",
								from: null,
								to: null,
								reversed: false,
							},
							{
								piece: "front",
								edge: "right",
								from: null,
								to: null,
								reversed: true,
							},
						],
						yarn: "mc",
						method: "mattress-stitch",
						inset: 1,
					},
				],
			};

			const sized = evaluate(pattern, undefined);

			const { sizes: _, formulas: __, ...rest } = pattern;
			expect(sized).toEqual({ ...rest, size: undefined });
		});
	});

	describe("a pattern in a size", () => {
		it("keeps that size's definition", () => {
			const sized = evaluate(SIZED_PATTERN, "m");

			expect(sized.size).toEqual({
				slug: "m",
				label: "",
				measurements: { width: { value: 8, unit: "in" } },
			});
		});
	});
});
