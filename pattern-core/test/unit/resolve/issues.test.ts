import { describe, expect, it } from "vitest";
import { type Pattern, resolve } from "../../../src/index.ts";
import { exampleFilePattern } from "../data/example-files.ts";
import {
	BIND_OFF,
	CAST_ON,
	EMPTY,
	K,
	KNIT_ACROSS,
	MC,
	STOCKINETTE,
} from "../data/patterns.ts";

/** Casts on 6 stitches, enough to work and bind off a few in one row. */
const CAST_ON_6 = {
	...CAST_ON,
	rows: [
		{
			operations: [
				{ stitch: "slip-knot", yarn: "mc" },
				{ repeat: [{ stitch: "long-tail-cast-on", yarn: "mc" }], times: 5 },
			],
			short: false,
		},
	],
} as const;

const castOnStitch = { stitch: "long-tail-cast-on", yarn: "mc" } as const;
const bindOffStitch = { stitch: "bo-kwise", yarn: "mc" } as const;

describe("resolve", () => {
	describe("stitches cast on outside a cast-on segment", () => {
		it("reports a cast-on edge issue for the segment", () => {
			const pattern: Pattern = {
				...EMPTY,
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
										operations: [KNIT_ACROSS, castOnStitch, castOnStitch],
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
				...EMPTY,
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
											K,
											K,
											K,
											bindOffStitch,
											bindOffStitch,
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
				...EMPTY,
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
										operations: [K, bindOffStitch, bindOffStitch, KNIT_ACROSS],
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
			// picked-up-band, with the band's pick-up segment made a pattern
			// segment.
			const example = exampleFilePattern("picked-up-band");
			const [panel, band] = example.pieces;
			const [pickUp, ...rest] = band?.segments ?? [];
			if (panel === undefined || band === undefined || pickUp === undefined) {
				throw new Error(
					"picked-up-band has a panel, and a band that starts with a pick-up",
				);
			}
			const pattern: Pattern = {
				...example,
				pieces: [
					panel,
					{ ...band, segments: [{ ...pickUp, type: "pattern" }, ...rest] },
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
