import { describe, expect, it } from "vitest";
import { type Pattern, resolve } from "../../src/index.ts";
import { examplePattern } from "./examples.ts";
import { across, k, resolveOnly, swatch } from "./patterns.ts";

const castOnStitch = { stitch: "long-tail-cast-on", yarn: "mc" } as const;
const bindOffStitch = { stitch: "bo-kwise", yarn: "mc" } as const;

describe("resolve", () => {
	describe("stitches cast on outside a cast-on segment", () => {
		it("reports a cast-on edge issue for the segment", () => {
			const pattern = swatch(
				[{ operations: [across(k), castOnStitch, castOnStitch], short: false }],
				{ stitches: 6 },
			);

			const { issues } = resolveOnly(pattern);

			expect(issues).toEqual([
				expect.objectContaining({
					rule: "edges/cast-on",
					piece: 0,
					segment: 1,
				}),
			]);
		});
	});

	describe("stitches bound off after a live stitch in the same row", () => {
		it("reports a bind-off edge issue for the segment", () => {
			// Knit 3, then bind off 2: the bound loops are inside the row, not at
			// its start.
			const pattern = swatch(
				[
					{
						operations: [k, k, k, bindOffStitch, bindOffStitch, across(k)],
						short: false,
					},
				],
				{ stitches: 6 },
			);

			const { issues } = resolveOnly(pattern);

			expect(issues).toEqual([
				expect.objectContaining({
					rule: "edges/bind-off",
					piece: 0,
					segment: 1,
				}),
			]);
		});
	});

	describe("stitches bound off at the start of a row, as a stepped armhole has", () => {
		it("reports nothing", () => {
			const pattern = swatch(
				[
					{
						operations: [k, bindOffStitch, bindOffStitch, across(k)],
						short: false,
					},
				],
				{ stitches: 6 },
			);

			const { issues } = resolveOnly(pattern);

			expect(issues).toEqual([]);
		});
	});

	describe("stitches picked up outside a pick-up segment", () => {
		it("reports a pick-up edge issue once for the segment", () => {
			// picked-up-band, with the band's pick-up segment made a pattern
			// segment.
			const example = examplePattern("picked-up-band");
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
				expect.objectContaining({
					rule: "edges/pick-up",
					piece: 1,
					segment: 0,
				}),
			]);
		});
	});
});
