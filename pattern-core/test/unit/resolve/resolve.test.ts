import { describe, expect, it } from "vitest";
import { type Pattern, resolve } from "../../../src/index.ts";
import { BIND_OFF, STOCKINETTE } from "../data/swatch.ts";
import { PIECE, SIZED_PATTERN } from "../data/values.ts";

/** A swatch cast on to the sized pattern's `cast-on` formula: 42 stitches in size `s`, 46 in `m`. */
const SIZED_SWATCH: Pattern = {
	...SIZED_PATTERN,
	yarns: [{ slug: "mc", label: "", color: "" }],
	pieces: [
		{
			...PIECE,
			segments: [
				{
					type: "castOn",
					slug: "cast-on",
					label: "",
					rows: [
						{
							operations: [
								{ stitch: "slip-knot", yarn: "mc" },
								{
									repeat: [{ stitch: "long-tail-cast-on", yarn: "mc" }],
									times: { subtract: [{ formula: "cast-on" }, 1] },
								},
							],
							short: false,
						},
					],
				},
				STOCKINETTE,
				BIND_OFF,
			],
		},
	],
};

describe("resolve", () => {
	describe("a pattern in two sizes", () => {
		it.each([
			// 18 cm at 22 stitches per 4 in is 38.98, rounded to 40, plus 2.
			["s", 42],
			// 8 in at 22 stitches per 4 in is 44, plus 2.
			["m", 46],
		])("knits the fabric of size %s: %i stitches across", (size, stitches) => {
			const resolved = resolve(SIZED_SWATCH, size);

			expect(resolved.fabric.rows.map((row) => row.loops.length)).toEqual([
				stitches,
				stitches,
				stitches,
				stitches,
			]);
		});

		it.each([
			["s", 168, 42],
			["m", 184, 46],
		])(
			"joins and lays out every loop it knits in size %s",
			(size, loops, stitches) => {
				const resolved = resolve(SIZED_SWATCH, size);

				// 4 rows of the same number of stitches, the cast on's along the
				// bottom and the bind off's along the top.
				expect({
					laidOut: resolved.layout.loops.length,
					bottom: resolved.joins.edges[0]?.bottom.length,
					top: resolved.joins.edges[0]?.top.length,
				}).toEqual({ laidOut: loops, bottom: stitches, top: stitches });
			},
		);
	});
});
