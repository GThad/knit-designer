import { describe, expect, it } from "vitest";
import { expand, type Pattern } from "../../../../src/index.ts";
import { inSize } from "../../data/sized.ts";
import {
	BIND_OFF,
	BO_KWISE,
	CAST_ON,
	FASTEN_OFF,
	K,
	KNIT_ACROSS,
	LONG_TAIL_CAST_ON,
	P,
	PURL_ACROSS,
	SLIP_KNOT,
	STOCKINETTE,
	SWATCH,
	SWATCH_PIECE,
} from "../../data/swatch.ts";

describe("expand", () => {
	describe("a stockinette swatch", () => {
		it("writes out every row, its side and the stitches each segment ends with", () => {
			const sized = inSize(SWATCH, undefined);

			const expanded = expand(sized);

			// The cast on row is the opposite of the first row; the bind off knits
			// one, then binds off the 3 left.
			expect(expanded).toEqual({
				size: undefined,
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "rs",
						segments: [
							{
								type: "castOn",
								slug: "cast-on",
								label: "",
								rows: [
									{
										side: "ws",
										short: false,
										operations: [
											SLIP_KNOT,
											LONG_TAIL_CAST_ON,
											LONG_TAIL_CAST_ON,
											LONG_TAIL_CAST_ON,
										],
									},
								],
								stitches: 4,
							},
							{
								type: "pattern",
								slug: "pattern",
								label: "",
								rows: [
									{ side: "rs", short: false, operations: [K, K, K, K] },
									{ side: "ws", short: false, operations: [P, P, P, P] },
								],
								stitches: 4,
							},
							{
								type: "bindOff",
								slug: "bind-off",
								label: "",
								rows: [
									{
										side: "rs",
										short: false,
										operations: [K, BO_KWISE, BO_KWISE, BO_KWISE, FASTEN_OFF],
									},
								],
								stitches: 0,
							},
						],
					},
				],
				finishing: [],
				issues: [],
			});
		});
	});

	describe("an operation repeat until a number of stitches remain", () => {
		it("works it until that many are left on the left needle", () => {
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
											{ repeat: [K], times: { untilRemaining: 1 } },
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
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect(expanded.pieces[0]?.segments[1]?.rows[0]?.operations).toEqual([
				K,
				K,
				K,
				P,
			]);
		});
	});

	describe("an operation repeat until a marker", () => {
		it("works it until that many are left before the marker, then slips it", () => {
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
									// Places a marker after 2 stitches, then knits back to it.
									{
										operations: [
											K,
											K,
											{ pm: { slug: "mid", label: "" } },
											K,
											K,
										],
										short: false,
									},
									{
										operations: [
											{ repeat: [P], times: { untilMarker: "mid", before: 0 } },
											{ sm: "mid" },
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
			};
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect(expanded.pieces[0]?.segments[1]?.rows[1]?.operations).toEqual([
				P,
				P,
				{ sm: "mid" },
				P,
				P,
			]);
		});
	});

	describe("a row repeat until a number of stitches", () => {
		it("works its rows until the needles hold that many", () => {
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
										repeat: [
											{
												operations: [
													K,
													{ stitch: "m1l", yarn: "mc" },
													KNIT_ACROSS,
												],
												short: false,
											},
										],
										times: { untilStitches: 6 },
									},
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			// 4 stitches, then 5, then 6: two rows of one increase each.
			expect(
				expanded.pieces[0]?.segments[1]?.rows.map(
					(row) => row.operations.length,
				),
			).toEqual([5, 6]);
		});
	});

	describe("a hold until a number of stitches remain", () => {
		it("writes out how many stitches it moves", () => {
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
											{
												hold: { slug: "rest", label: "" },
												stitches: { untilRemaining: 1 },
											},
											K,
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
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect(expanded.pieces[0]?.segments[1]?.rows[0]?.operations).toEqual([
				{ hold: { slug: "rest", label: "" }, stitches: 3 },
				K,
			]);
		});
	});

	describe("a short row", () => {
		it("leaves the stitches it doesn't work on the needles", () => {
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
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect(expanded.pieces[0]?.segments[1]).toEqual({
				type: "pattern",
				slug: "pattern",
				label: "",
				rows: [
					{ side: "rs", short: true, operations: [K, K] },
					{ side: "ws", short: false, operations: [P, P] },
				],
				stitches: 4,
			});
		});
	});
});
