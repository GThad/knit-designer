import { describe, expect, it } from "vitest";
import { type Pattern, resolve } from "../../../src/index.ts";
import {
	BIND_OFF,
	CAST_ON,
	EMPTY_PATTERN,
	K,
	KNIT_ACROSS,
	MC,
	P,
	PURL_ACROSS,
	STOCKINETTE,
} from "../data/values.ts";

describe("resolve", () => {
	describe("a knit two together", () => {
		const decrease: Pattern = {
			...EMPTY_PATTERN,
			yarns: [MC],
			pieces: [
				{
					slug: "swatch",
					label: "",
					firstRow: "rs",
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

		it("records the two loops it is worked through as its parents", () => {
			const [castOn, row] = resolve(decrease, undefined).rows;

			// The first row is worked right to left, from the cast on's last loop.
			expect(row?.created[0]?.parents).toEqual([
				{
					kind: "loop",
					loop: castOn?.created[2],
					twisted: false,
					passedOver: false,
				},
				{
					kind: "loop",
					loop: castOn?.created[3],
					twisted: false,
					passedOver: false,
				},
			]);
		});

		it("leaves one stitch fewer", () => {
			const [piece] = resolve(decrease, undefined).pieces;

			expect(piece?.segments[1]?.stitches).toBe(3);
		});
	});

	describe("a slip slip knit", () => {
		const decrease: Pattern = {
			...EMPTY_PATTERN,
			yarns: [MC],
			pieces: [
				{
					slug: "swatch",
					label: "",
					firstRow: "rs",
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

		it("records each loop the row works once, though it slips them before knitting them", () => {
			const [castOn, row] = resolve(decrease, undefined).rows;

			// The first row is worked right to left, from the cast on's last loop.
			expect(row?.consumed).toEqual([
				castOn?.created[3],
				castOn?.created[2],
				castOn?.created[1],
				castOn?.created[0],
			]);
		});
	});

	describe("a make one left", () => {
		const increase: Pattern = {
			...EMPTY_PATTERN,
			yarns: [MC],
			pieces: [
				{
					slug: "swatch",
					label: "",
					firstRow: "rs",
					segments: [
						CAST_ON,
						{
							...STOCKINETTE,
							rows: [
								{
									operations: [K, { stitch: "m1l", yarn: "mc" }, KNIT_ACROSS],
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

		it("lifts the running strand, mounted on the right", () => {
			const [castOn, row] = resolve(increase, undefined).rows;

			// After knitting the cast on's last loop, the strand runs from it to
			// the next.
			expect(row?.created[1]?.parents).toEqual([
				{
					kind: "strand",
					between: [castOn?.created[3], castOn?.created[2]],
					mount: "right",
				},
			]);
		});

		it("leaves one stitch more", () => {
			const [piece] = resolve(increase, undefined).pieces;

			expect(piece?.segments[1]?.stitches).toBe(5);
		});
	});

	describe("a ring marker", () => {
		it("is recorded by how many loops sit to its left, until it is removed", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				yarns: [MC],
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "rs",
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

			const { rows } = resolve(pattern, undefined);

			// The first row is a right-side row, worked right to left, so the
			// marker placed after one stitch is one loop from the right.
			expect(rows.slice(1, 3).map((row) => row.markers)).toEqual([[3], []]);
		});
	});

	describe("a short row", () => {
		it("leaves its loops waiting, and the next row starts inside the fabric", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				yarns: [MC],
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "rs",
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

			const resolved = resolve(pattern, undefined);

			// The short row knits the two loops on the right; neither it nor the
			// row after it reaches the left edge, so neither leaves a point there.
			const [piece] = resolved.pieces;
			expect({
				created: resolved.rows[1]?.created.map((loop) => loop.x),
				left: piece?.edges.left.map((point) => point.row),
			}).toEqual({ created: [3, 2], left: [0, 3, 4, 5] });
		});
	});

	describe("stitches held and resumed from the other side", () => {
		it("puts them back on the needle reversed", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				yarns: [MC],
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "rs",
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

			const [, first, second] = resolve(pattern, undefined).rows;

			// Two loops are knit from the right, so the two on the left are held,
			// from the one at 1. The wrong-side row works them from the left.
			expect({
				held: first?.held.map((loop) => loop.x),
				resumed: second?.consumed.slice(0, 2).map((loop) => loop.x),
			}).toEqual({ held: [1, 0], resumed: [0, 1] });
		});
	});
});
