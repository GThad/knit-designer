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
	CAST_ON_6,
	K,
	KNIT_ACROSS,
	P,
	PURL_ACROSS,
	STOCKINETTE,
	SWATCH,
	SWATCH_PIECE,
} from "../../data/swatch.ts";

const LONG_TAIL_CAST_ON = { stitch: "long-tail-cast-on", yarn: "mc" } as const;
const BO_KWISE = { stitch: "bo-kwise", yarn: "mc" } as const;

/** A point at the end of one of the swatch's rows. */
function rowEnd(edge: string, row: number) {
	return { piece: 0, edge, row, kind: "row-end", loop: null };
}

describe("join", () => {
	describe("a stockinette swatch", () => {
		it("puts its row ends up the sides, its cast on along the bottom and its bind off along the top", () => {
			const { fabric } = knit(expand(evaluate(SWATCH, undefined)));

			const { edges } = join(fabric, []);

			// The cast on, a wrong-side row, made loops 0 to 3 from left to right.
			// The bind off, a right-side row, made 12 to 15 from right to left.
			expect(edges).toEqual([
				{
					left: [0, 1, 2, 3].map((row) => rowEnd("left", row)),
					right: [0, 1, 2, 3].map((row) => rowEnd("right", row)),
					top: [15, 14, 13, 12].map((loop) => ({
						piece: 0,
						edge: "top",
						row: 3,
						kind: "bound",
						loop,
					})),
					bottom: [0, 1, 2, 3].map((loop) => ({
						piece: 0,
						edge: "bottom",
						row: 0,
						kind: "stitch",
						loop,
					})),
				},
			]);
		});
	});

	describe("a short row", () => {
		it("leaves no row end at the edge it turned before, nor where the next row starts", () => {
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

			const { edges } = join(fabric, []);

			// The short row, row 1, knits the two loops on the right and turns, so
			// neither it nor row 2 reaches the left edge.
			expect(edges[0]?.left.map((point) => point.row)).toEqual([0, 3, 4, 5]);
		});
	});

	describe("stitches bound off at the start of a row, as a stepped armhole has", () => {
		it("puts them on the edge the row starts at, and reports nothing", () => {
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
										operations: [K, BO_KWISE, BO_KWISE, KNIT_ACROSS],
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

			const { edges, issues } = join(fabric, []);

			// Row 1 starts at the right: it knits 5 into 6, then binds off 6 and 7
			// over 7 and 8.
			expect({
				right: edges[0]?.right.filter((point) => point.kind === "bound"),
				issues,
			}).toEqual({
				right: [6, 7].map((loop) => ({
					piece: 0,
					edge: "right",
					row: 1,
					kind: "bound",
					loop,
				})),
				issues: [],
			});
		});
	});

	describe("stitches cast on outside a cast-on segment", () => {
		it("reports a cast-on edge issue for the segment", () => {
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
											KNIT_ACROSS,
											LONG_TAIL_CAST_ON,
											LONG_TAIL_CAST_ON,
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

			const { issues } = join(fabric, []);

			expect(issues).toEqual([
				{
					severity: "error",
					rule: "edges/cast-on",
					message:
						"Stitches cast on outside a cast-on segment aren't on any edge yet.",
					piece: 0,
					segment: 1,
				},
			]);
		});
	});

	describe("stitches bound off after a live stitch in the same row", () => {
		it("reports a bind-off edge issue for the segment", () => {
			// Knit 3, then bind off 2: the bound loops are inside the row, not at
			// its start.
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
										operations: [K, K, K, BO_KWISE, BO_KWISE, KNIT_ACROSS],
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

			const { issues } = join(fabric, []);

			expect(issues).toEqual([
				{
					severity: "error",
					rule: "edges/bind-off",
					message:
						"Stitches bound off after a live stitch in the same row, outside a bind-off segment, are put on the wrong edge.",
					piece: 0,
					segment: 1,
				},
			]);
		});
	});

	describe("stitches picked up outside a pick-up segment", () => {
		it("reports a pick-up edge issue once for the segment", () => {
			// A band picked up along the swatch's left edge, in a pattern segment.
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
								type: "pattern",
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

			const { issues } = join(fabric, []);

			expect(issues).toEqual([
				{
					severity: "error",
					rule: "edges/pick-up",
					message:
						"Stitches picked up outside a pick-up segment aren't on any edge yet.",
					piece: 1,
					segment: 0,
				},
			]);
		});
	});
});
