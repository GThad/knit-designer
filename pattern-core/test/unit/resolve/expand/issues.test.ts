import { describe, expect, it } from "vitest";
import { expand, type Pattern } from "../../../../src/index.ts";
import { inSize } from "../../data/sized.ts";
import {
	BIND_OFF,
	CAST_ON,
	K,
	KNIT_ACROSS,
	STOCKINETTE,
	SWATCH,
	SWATCH_PIECE,
} from "../../data/swatch.ts";

describe("expand", () => {
	describe("a repeat that doesn't come closer to where it stops", () => {
		it("stops after one pass and reports that it would never stop", () => {
			// A make one adds a stitch for each it works, so the left needle
			// never runs out.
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
												repeat: [{ stitch: "m1l", yarn: "mc" }],
												times: { untilRemaining: 0 },
											},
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
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect(expanded.issues).toEqual([
				{
					severity: "error",
					rule: "repeats/never-stops",
					message:
						"A repeat doesn't come any closer to where it stops, so it would never stop.",
					piece: 0,
					segment: 1,
				},
			]);
		});
	});

	describe("a repeat that goes past where it stops", () => {
		it("stops past it and reports it", () => {
			// Each k2tog takes 2 of the 4 stitches: 4, 2, then 0, never 1.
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
												repeat: [{ stitch: "k2tog", yarn: "mc" }],
												times: { untilRemaining: 1 },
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
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect(expanded.issues).toEqual([
				{
					severity: "error",
					rule: "repeats/past-stop",
					message:
						"A repeat goes past where it stops, so it never stops there exactly.",
					piece: 0,
					segment: 1,
				},
			]);
		});
	});

	describe("a stitch that works more stitches than are left", () => {
		it("reports too few stitches", () => {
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
										operations: [K, K, K, { stitch: "k2tog", yarn: "mc" }],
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

			expect(expanded.issues).toEqual([
				{
					severity: "error",
					rule: "needles/too-few-stitches",
					message:
						"A stitch works more stitches than the left needle has before its next marker.",
					piece: 0,
					segment: 1,
				},
			]);
		});
	});

	describe("a marker slipped where it isn't", () => {
		it("leaves the slip out and reports the marker missing", () => {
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
									{ operations: [K, { sm: "mid" }, K, K, K], short: false },
								],
							},
							BIND_OFF,
						],
					},
				],
			};
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect({
				operations: expanded.pieces[0]?.segments[1]?.rows[0]?.operations,
				issues: expanded.issues.map((issue) => issue.rule),
			}).toEqual({
				operations: [K, K, K, K],
				issues: ["markers/missing"],
			});
		});
	});

	describe("a repeat until a marker that isn't on the needle", () => {
		it("doesn't work it and reports the marker missing", () => {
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
											{ repeat: [K], times: { untilMarker: "mid", before: 0 } },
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
			const sized = inSize(pattern, undefined);

			const expanded = expand(sized);

			expect({
				operations: expanded.pieces[0]?.segments[1]?.rows[0]?.operations,
				issues: expanded.issues.map((issue) => issue.rule),
			}).toEqual({
				operations: [K, K, K, K],
				issues: ["markers/missing"],
			});
		});
	});
});
