import { describe, expect, it } from "vitest";
import {
	evaluate,
	expand,
	join,
	knit,
	type Pattern,
} from "../../../../src/index.ts";
import {
	BIND_OFF,
	CAST_ON,
	K,
	KNIT_ACROSS,
	PURL_ACROSS,
	STOCKINETTE,
	SWATCH,
	SWATCH_PIECE,
} from "../../data/swatch.ts";

/** A point at the end of a row. */
function rowEnd(piece: number, edge: string, row: number) {
	return { piece, edge, row, kind: "row-end", loop: null };
}

describe("join", () => {
	describe("stitches picked up along another piece's edge", () => {
		it("picks each up through the point in the middle of its share of the stretch", () => {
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
												pickUp: {
													piece: "swatch",
													edge: "left",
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
							},
							BIND_OFF,
						],
					},
				],
			};
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const { pickUps } = join(fabric, []);

			// The swatch's left edge has a row end for each of its 4 rows. Each of
			// the 3 stitches gets 4/3 of them, and the middle of stitch i's share
			// is at (i + ½) × 4/3: 0.67, 2 and 3.33, so points 0, 2 and 3. The
			// swatch makes loops 0 to 15, so the band's start at 16.
			expect(pickUps).toEqual([
				{ loop: 16, point: rowEnd(0, "left", 0) },
				{ loop: 17, point: rowEnd(0, "left", 2) },
				{ loop: 18, point: rowEnd(0, "left", 3) },
			]);
		});
	});

	describe("a seam between edges of different lengths", () => {
		it("matches the points evenly, a pair for each point of the longer", () => {
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					SWATCH_PIECE,
					{
						...SWATCH_PIECE,
						slug: "tall",
						segments: [
							CAST_ON,
							{
								...STOCKINETTE,
								rows: [...STOCKINETTE.rows, ...STOCKINETTE.rows],
							},
							BIND_OFF,
						],
					},
				],
				finishing: [
					{
						seam: [
							{
								piece: "swatch",
								edge: "right",
								from: null,
								to: null,
								reversed: false,
							},
							{
								piece: "tall",
								edge: "left",
								from: null,
								to: null,
								reversed: false,
							},
						],
						yarn: "mc",
						method: "mattress-stitch",
						inset: 1,
					},
				],
			};
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const { seams } = join(fabric, pattern.finishing);

			// The swatch's right edge has row ends for rows 0 to 3; the tall
			// piece's left edge for its rows, 4 to 9. Pair i takes point
			// round(i × 3/5) of the swatch's and point i of the tall piece's.
			expect(seams[0]?.pairs.map(([a, b]) => [a.row, b.row])).toEqual([
				[0, 4],
				[1, 5],
				[1, 6],
				[2, 7],
				[2, 8],
				[3, 9],
			]);
		});
	});

	describe("a stretch of a side edge from a marker", () => {
		it("runs from the row the marker is clipped into", () => {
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
									{ operations: [KNIT_ACROSS], short: false },
									{
										operations: [
											K,
											{ clip: { slug: "a", label: "" } },
											PURL_ACROSS,
										],
										short: false,
									},
								],
							},
							BIND_OFF,
						],
					},
				],
				finishing: [
					{
						seam: [
							{
								piece: "swatch",
								edge: "left",
								from: "a",
								to: null,
								reversed: false,
							},
							{
								piece: "swatch",
								edge: "right",
								from: "a",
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
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const { seams } = join(fabric, pattern.finishing);

			// The marker is in row 2; the second stretch runs back down from the top.
			expect(seams[0]?.points).toEqual([
				[rowEnd(0, "left", 2), rowEnd(0, "left", 3)],
				[rowEnd(0, "right", 3), rowEnd(0, "right", 2)],
			]);
		});
	});

	describe("a stretch of the top edge from a marker clipped below it", () => {
		it("has no points, and reports the marker", () => {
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
											{ clip: { slug: "a", label: "" } },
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
				finishing: [
					{
						seam: [
							{
								piece: "swatch",
								edge: "top",
								from: "a",
								to: null,
								reversed: false,
							},
							{
								piece: "swatch",
								edge: "bottom",
								from: null,
								to: null,
								reversed: false,
							},
						],
						yarn: "mc",
						method: "mattress-stitch",
						inset: 1,
					},
				],
			};
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const { seams, issues } = join(fabric, pattern.finishing);

			expect({ points: seams[0]?.points[0], issues }).toEqual({
				points: [],
				issues: [
					{
						severity: "error",
						rule: "edges/marker",
						message:
							"A stretch runs from or to a marker that isn't clipped into a loop on its edge.",
						piece: 0,
						segment: null,
					},
				],
			});
		});
	});
});
