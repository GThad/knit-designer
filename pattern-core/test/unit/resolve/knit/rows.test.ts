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

// Each given is the 4-stitch swatch with its pattern rows changed. Its cast
// on makes loops 0 to 3, and the first pattern row, a right-side row, starts
// at loop 3 and makes loops from 4.

describe("knit", () => {
	describe("a ring marker", () => {
		it("is traced by how many loops sit to its left, until it is removed", () => {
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
											K,
											{ pm: { slug: "a", label: "" } },
											KNIT_ACROSS,
										],
										short: false,
									},
									{
										operations: [
											{ repeat: [P], times: { untilMarker: "a", before: 0 } },
											{ rm: "a" },
											P,
										],
										short: false,
									},
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const expanded = expand(evaluate(pattern, undefined));

			const { trace } = knit(expanded);

			// The first row is worked right to left, so the marker placed after
			// one stitch has three loops to its left.
			expect(trace.rows.slice(1, 3).map((row) => row.markers)).toEqual([
				[3],
				[],
			]);
		});
	});

	describe("a short row", () => {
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
								{ operations: [K, K], short: true },
								{ operations: [P, P], short: false },
								{ operations: [KNIT_ACROSS], short: false },
								{ operations: [PURL_ACROSS], short: false },
							],
						},
						BIND_OFF,
					],
				},
			],
		};

		it("leaves the loops it doesn't work waiting, and the next row puts its loops beside them", () => {
			const expanded = expand(evaluate(pattern, undefined));

			const { trace } = knit(expanded);

			// The short row knits 3 and 2 into 4 and 5, leaving 1 and 0 on the
			// other needle. The row after purls 5 and 4 into 6 and 7, which sit
			// beside them, and the one after that works all four.
			expect(
				trace.rows.slice(1, 4).map(({ consumed, needle }) => ({
					consumed,
					needle,
				})),
			).toEqual([
				{ consumed: [3, 2], needle: [5, 4] },
				{ consumed: [5, 4], needle: [0, 1, 6, 7] },
				{ consumed: [7, 6, 1, 0], needle: [11, 10, 9, 8] },
			]);
		});

		it("records the row as short", () => {
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric } = knit(expanded);

			expect(fabric.rows.map((row) => row.short)).toEqual([
				false,
				true,
				false,
				false,
				false,
				false,
			]);
		});
	});

	describe("stitches held and resumed from the other side", () => {
		it("puts them back on the needle reversed", () => {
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
											K,
											K,
											{
												hold: { slug: "rest", label: "" },
												stitches: { untilRemaining: 0 },
											},
										],
										short: false,
									},
									{
										operations: [{ resume: "rest" }, PURL_ACROSS],
										short: false,
									},
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const expanded = expand(evaluate(pattern, undefined));

			const { trace } = knit(expanded);

			// Two loops are knit from the right, so 1 and 0 are held, in that
			// order. The wrong-side row works them first, from the left.
			expect({
				held: trace.rows[1]?.held,
				resumed: trace.rows[2]?.consumed,
			}).toEqual({ held: [1, 0], resumed: [0, 1, 5, 4] });
		});
	});

	describe("a removable marker", () => {
		it("is clipped into the loop just made", () => {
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
											K,
											{ clip: { slug: "start", label: "" } },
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

			expect(fabric.pieces[0]?.clips).toEqual([{ slug: "start", loop: 4 }]);
		});
	});

	describe("stitches picked up along another piece's edge", () => {
		const stretch = {
			piece: "swatch",
			edge: "left",
			from: null,
			to: null,
			reversed: false,
		} as const;
		const pattern: Pattern = {
			...SWATCH,
			pieces: [
				SWATCH_PIECE,
				{
					slug: "band",
					label: "",
					firstRow: "ws",
					segments: [
						{
							type: "pickUp",
							slug: "pick-up",
							label: "",
							rows: [
								{
									operations: [
										{
											pickUp: stretch,
											with: { stitch: "pick-up-and-knit", yarn: "mc" },
											stitches: 3,
										},
									],
									short: false,
								},
							],
						},
						BIND_OFF,
					],
				},
			],
		};

		it("pulls each loop through its share of the stretch", () => {
			const expanded = expand(evaluate(pattern, undefined));

			const { fabric } = knit(expanded);

			// The swatch makes loops 0 to 15, so the band's start at 16. The band's
			// first row is a right-side row.
			expect(
				fabric.connections.filter((join) => join.loop >= 16 && join.loop <= 18),
			).toEqual(
				[16, 17, 18].map((loop, stitch) => ({
					kind: "pulled-through",
					loop,
					face: "knit",
					through: [{ kind: "edge", stretch, stitch, stitches: 3 }],
				})),
			);
		});

		it("traces the loops it picked up together", () => {
			const expanded = expand(evaluate(pattern, undefined));

			const { trace } = knit(expanded);

			expect(trace.rows[4]?.events.at(-1)).toEqual({
				kind: "pick-up",
				operation: 0,
				stretch,
				loops: [16, 17, 18],
			});
		});
	});
});
