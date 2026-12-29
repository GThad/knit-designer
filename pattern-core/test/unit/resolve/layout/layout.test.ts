import { describe, expect, it } from "vitest";
import {
	evaluate,
	expand,
	knit,
	layOut,
	type Pattern,
} from "../../../../src/index.ts";
import {
	BIND_OFF,
	CAST_ON,
	CAST_ON_6,
	K,
	KNIT_ACROSS,
	P,
	PURL_ACROSS,
	STOCKINETTE,
	SWATCH,
	SWATCH_PIECE,
} from "../../data/swatch.ts";

describe("layOut", () => {
	describe("a stockinette swatch", () => {
		it("stacks each row one level above the last", () => {
			const { fabric } = knit(expand(evaluate(SWATCH, undefined)));

			const layout = layOut(fabric);

			expect(layout.rows).toEqual([0, 1, 2, 3]);
		});

		it("places each loop over the loop it was pulled through", () => {
			const { fabric } = knit(expand(evaluate(SWATCH, undefined)));

			const layout = layOut(fabric);

			// The cast on, a wrong-side row, makes 0 to 3 from left to right. Row 1
			// knits 3 to 0 into 4 to 7, and row 2 purls 7 to 4 into 8 to 11. The
			// bind off knits 11 to 8 into 12 to 15.
			expect(layout.loops.map(({ x }) => x)).toEqual([
				0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3, 3, 2, 1, 0,
			]);
		});
	});

	describe("a row that increases and decreases", () => {
		it("spreads the difference over the loops around them, a stitch apart", () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					{
						...SWATCH_PIECE,
						segments: [
							CAST_ON_6,
							{
								...STOCKINETTE,
								rows: [
									{
										operations: [
											K,
											{ stitch: "m1l", yarn: "mc" },
											{ repeat: [K], times: { untilRemaining: 2 } },
											{ stitch: "k2tog", yarn: "mc" },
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
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const layout = layOut(fabric);

			// The cast on makes 0 to 5 at 0 to 5. Row 1 makes, from the right: 6
			// over 5, 7 from the strand between 5 and 4 (4.5), 8 to 10 over 4 to 2,
			// and 11 over 1 and 0 (0.5). Left to right they want 0.5, 2, 3, 4,
			// 4.5 and 5. Kept a stitch apart, each sits at its place in the row
			// plus an offset that can't fall from left to right. The five on the
			// right want offsets of 1, 1, 1, 0.5 and 0, so they share their
			// average, 0.7, and 11 keeps 0.5.
			expect(layout.loops.slice(6, 12).map(({ x }) => x)).toEqual([
				5.7, 4.7, 3.7, 2.7, 1.7, 0.5,
			]);
		});
	});

	describe("a short row", () => {
		it("puts the row that works its waiting loops above the row they wait under", () => {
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
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const layout = layOut(fabric);

			// Rows 1 and 2 work only the two loops on the right, so loops 0 and 1
			// wait at level 0 while row 2 is at level 2. Row 3 works them, at
			// level 3.
			expect({
				rows: layout.rows,
				waiting: [layout.loops[0]?.level, layout.loops[1]?.level],
			}).toEqual({ rows: [0, 1, 2, 3, 4, 5], waiting: [0, 0] });
		});
	});

	describe("stitches bound off at the start of a row", () => {
		it("places them over the loops they were pulled through", () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					{
						...SWATCH_PIECE,
						segments: [
							CAST_ON_6,
							{
								...STOCKINETTE,
								rows: [
									{
										operations: [
											K,
											{ stitch: "bo-kwise", yarn: "mc" },
											{ stitch: "bo-kwise", yarn: "mc" },
											KNIT_ACROSS,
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
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const layout = layOut(fabric);

			// Row 1 knits 5 into 6 and 4 into 7, passing 6 over 7, then 3 into 8,
			// passing 7 over 8. 6 and 7 are off the needle, so the row doesn't
			// show them.
			expect(layout.loops.slice(6, 8)).toEqual([
				{ x: 5, level: 1 },
				{ x: 4, level: 1 },
			]);
		});
	});
});
