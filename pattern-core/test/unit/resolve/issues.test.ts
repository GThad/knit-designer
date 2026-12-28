import { describe, expect, it } from "vitest";
import { type Pattern, resolve } from "../../../src/index.ts";
import {
	BIND_OFF,
	CAST_ON_6,
	EMPTY_PATTERN,
	K,
	KNIT_ACROSS,
	MC,
	STOCKINETTE,
	SWATCH,
} from "../data/values.ts";

const LONG_TAIL_CAST_ON = { stitch: "long-tail-cast-on", yarn: "mc" } as const;
const BO_KWISE = { stitch: "bo-kwise", yarn: "mc" } as const;

describe("resolve", () => {
	describe("stitches cast on outside a cast-on segment", () => {
		it("reports a cast-on edge issue for the segment", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				yarns: [MC],
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "rs",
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

			const { issues } = resolve(pattern, undefined);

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
				...EMPTY_PATTERN,
				yarns: [MC],
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "rs",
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

			const { issues } = resolve(pattern, undefined);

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

	describe("stitches bound off at the start of a row, as a stepped armhole has", () => {
		it("reports nothing", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				yarns: [MC],
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "rs",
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

			const { issues } = resolve(pattern, undefined);

			expect(issues).toEqual([]);
		});
	});

	describe("stitches picked up outside a pick-up segment", () => {
		it("reports a pick-up edge issue once for the segment", () => {
			// A band picked up along the swatch's left edge, in a pattern segment.
			const pattern: Pattern = {
				...SWATCH,
				pieces: [
					...SWATCH.pieces,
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

			const { issues } = resolve(pattern, undefined);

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
