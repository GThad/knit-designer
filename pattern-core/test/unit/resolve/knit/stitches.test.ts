import { describe, expect, it } from "vitest";
import { evaluate, expand, knit, type Pattern } from "../../../../src/index.ts";
import {
	BIND_OFF,
	CAST_ON,
	K,
	KNIT_ACROSS,
	P,
	PURL_ACROSS,
	STOCKINETTE,
	SWATCH,
	SWATCH_PIECE,
} from "../../data/swatch.ts";

// Each given is the 4-stitch swatch with its first pattern row changed. Its
// cast on makes loops 0 to 3, and the first pattern row, a right-side row,
// starts at loop 3 and makes loops from 4.

describe("knit", () => {
	describe("a knit two together", () => {
		it("pulls one loop through the two it works, front to back from the right side", () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					{
						...SWATCH_PIECE,
						segments: [
							CAST_ON,
							{
								...STOCKINETTE,
								rows: [
									{
										operations: [{ stitch: "k2tog", yarn: "mc" }, KNIT_ACROSS],
										short: false,
									},
									{ operations: [PURL_ACROSS], short: false },
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric } = knit(expanded);

			// Knitting through the front legs of 3 and 2 lays 2 in front.
			expect(fabric.connections.filter((join) => join.loop === 4)).toEqual([
				{
					kind: "pulled-through",
					loop: 4,
					face: "knit",
					through: [
						{ kind: "loop", loop: 2, twisted: false },
						{ kind: "loop", loop: 3, twisted: false },
					],
				},
			]);
		});
	});

	describe("a slip slip knit", () => {
		const pattern: Pattern = {
			...SWATCH,
			pieces: [
				{
					...SWATCH_PIECE,
					segments: [
						CAST_ON,
						{
							...STOCKINETTE,
							rows: [
								{
									operations: [{ stitch: "ssk", yarn: "mc" }, KNIT_ACROSS],
									short: false,
								},
								{ operations: [PURL_ACROSS], short: false },
							],
						},
						BIND_OFF,
					],
				},
			],
		};

		it("knits the two slipped loops through their back legs, untwisted", () => {
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric } = knit(expanded);

			// Slipped knitwise, they sit with their left legs in front, so the back
			// legs are their leading legs, and 3 lies in front.
			expect(fabric.connections.filter((join) => join.loop === 4)).toEqual([
				{
					kind: "pulled-through",
					loop: 4,
					face: "knit",
					through: [
						{ kind: "loop", loop: 3, twisted: false },
						{ kind: "loop", loop: 2, twisted: false },
					],
				},
			]);
		});

		it("traces each loop the row works once, though it slips them before knitting them", () => {
			const expanded = expand(evaluate(pattern, undefined));

			const { trace } = knit(expanded);

			expect(trace.rows[1]?.consumed).toEqual([3, 2, 1, 0]);
		});
	});

	describe.each([
		["m1l", "right"],
		["m1r", "left"],
	] as const)("a %s", (stitch, mount) => {
		it(`pulls a loop through the running strand, mounted on the ${mount}`, () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					{
						...SWATCH_PIECE,
						segments: [
							CAST_ON,
							{
								...STOCKINETTE,
								rows: [
									{
										operations: [K, { stitch, yarn: "mc" }, KNIT_ACROSS],
										short: false,
									},
									{ operations: [PURL_ACROSS], short: false },
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric } = knit(expanded);

			// After knitting loop 3 into 4, the strand runs from 3 to 2.
			expect(fabric.connections.filter((join) => join.loop === 5)).toEqual([
				{
					kind: "pulled-through",
					loop: 5,
					face: "knit",
					through: [{ kind: "strand", between: [3, 2], mount }],
				},
			]);
		});
	});

	describe("a purl on a right-side row", () => {
		it("shows a purl on the right side", () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					{
						...SWATCH_PIECE,
						segments: [
							CAST_ON,
							{
								...STOCKINETTE,
								rows: [
									{ operations: [P, KNIT_ACROSS], short: false },
									{ operations: [PURL_ACROSS], short: false },
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric } = knit(expanded);

			expect(fabric.connections.filter((join) => join.loop === 4)).toEqual([
				{
					kind: "pulled-through",
					loop: 4,
					face: "purl",
					through: [{ kind: "loop", loop: 3, twisted: false }],
				},
			]);
		});
	});

	describe.each([
		["sl1p-wyif", "front", "rs"],
		["sl1p-wyib", "back", "ws"],
	] as const)("a %s on a right-side row", (stitch, held, side) => {
		it(`carries the loop through the row, the strand on the ${side} side`, () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					{
						...SWATCH_PIECE,
						segments: [
							CAST_ON,
							{
								...STOCKINETTE,
								rows: [
									{
										operations: [{ stitch, yarn: "mc" }, KNIT_ACROSS],
										short: false,
									},
									{ operations: [PURL_ACROSS], short: false },
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric, trace } = knit(expanded);

			expect({
				connections: fabric.connections.filter((join) => join.loop === 3),
				event: trace.rows[1]?.events[0],
			}).toEqual({
				connections: [
					{
						kind: "pulled-through",
						loop: 3,
						face: "purl",
						through: [{ kind: "tail" }],
					},
					{ kind: "slipped", loop: 3, row: 1, yarn: "mc", side },
				],
				event: { kind: "slip", operation: 0, loop: 3, yarn: "mc", held },
			});
		});
	});

	describe("a double stitch", () => {
		it("slips the loop and makes a yarn over beside it, pulled through nothing", () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					{
						...SWATCH_PIECE,
						segments: [
							CAST_ON,
							{
								...STOCKINETTE,
								rows: [
									{
										operations: [
											{ stitch: "double-stitch", yarn: "mc" },
											KNIT_ACROSS,
										],
										short: false,
									},
									{ operations: [PURL_ACROSS], short: false },
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric } = knit(expanded);

			expect({
				loop: fabric.loops[4],
				connections: fabric.connections.filter((join) => join.loop === 4),
			}).toEqual({
				loop: {
					id: 4,
					kind: "yarn-over",
					stitch: "double-stitch",
					yarn: "mc",
					piece: 0,
					row: 1,
				},
				connections: [],
			});
		});
	});
});
