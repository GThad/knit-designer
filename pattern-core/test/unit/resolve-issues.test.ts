import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type Pattern, read, resolve } from "../../src/index.ts";
import { across, k, resolveOnly, swatch } from "./patterns.ts";

const castOnStitch = { stitch: "long-tail-cast-on", yarn: "mc" } as const;
const bindOffStitch = { stitch: "bo-kwise", yarn: "mc" } as const;

/** The rules and places of the issues resolving a one-piece pattern reports. */
const issuesOf = (rows: Parameters<typeof swatch>[0]) =>
	resolveOnly(swatch(rows, { stitches: 6 })).issues.map(
		({ rule, piece, segment }) => ({
			rule,
			piece,
			segment,
		}),
	);

describe("resolve's edge checks", () => {
	it("reports stitches cast on outside a cast-on segment", () => {
		const rows = [
			{ operations: [across(k), castOnStitch, castOnStitch], short: false },
		];
		expect(issuesOf(rows)).toEqual([
			{ rule: "edges/cast-on", piece: 0, segment: 1 },
		]);
	});

	it("reports stitches bound off after a live stitch in the same row", () => {
		// Knit 2, then bind off 2: the bound loops are at the row's far end.
		const rows = [
			{
				operations: [k, k, k, bindOffStitch, bindOffStitch, across(k)],
				short: false,
			},
		];
		expect(issuesOf(rows)).toEqual([
			{ rule: "edges/bind-off", piece: 0, segment: 1 },
		]);
	});

	it("doesn't report a bind off at the start of a row, as a stepped armhole has", () => {
		const rows = [
			{
				operations: [k, bindOffStitch, bindOffStitch, across(k)],
				short: false,
			},
		];
		expect(issuesOf(rows)).toEqual([]);
	});

	it("reports stitches picked up outside a pick-up segment, once per segment", () => {
		const bytes = readFileSync(
			join(import.meta.dirname, "../fixtures/examples/picked-up-band.json"),
		);
		const result = read(bytes);
		if (!result.ok) {
			throw new Error("picked-up-band.json can't be read");
		}
		const [panel, band] = result.pattern.pieces;
		if (panel === undefined || band === undefined) {
			throw new Error("picked-up-band.json has two pieces");
		}
		const [pickUp, ...rest] = band.segments;
		if (pickUp === undefined) {
			throw new Error("the band starts with a pick-up segment");
		}
		const pattern: Pattern = {
			...result.pattern,
			pieces: [
				panel,
				{ ...band, segments: [{ ...pickUp, type: "pattern" }, ...rest] },
			],
		};
		expect(
			resolve(pattern, undefined).issues.map(({ rule, piece, segment }) => ({
				rule,
				piece,
				segment,
			})),
		).toEqual([{ rule: "edges/pick-up", piece: 1, segment: 0 }]);
	});
});
