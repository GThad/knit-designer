import { describe, expect, it } from "vitest";
import { expand } from "../../../../src/index.ts";
import { EXAMPLE_FILES } from "../../data/example-files.ts";
import { inSize } from "../../data/sized.ts";

// Each example file's one piece, segment by segment: the rows it works and
// the stitches it ends with, worked out by hand from the file. Every file
// casts on in one row and binds off in one row, and a bind off ends with no
// stitches.
const SEGMENTS: Readonly<
	Record<string, readonly { rows: number; stitches: number }[]>
> = {
	// A slip knot and 144 cast on; 50 times, a row of k1, (sl1 wyif, k1) 72
	// times and a row of p2, (sl1 wyib, p1) 71 times, p1: 145 stitches each.
	"cowl-linen-stitch-aran": [
		{ rows: 1, stitches: 145 },
		{ rows: 100, stitches: 145 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 34 cast on; 20 times 2 rows of rib.
	"gauge-swatch-1x1-rib-aran": [
		{ rows: 1, stitches: 35 },
		{ rows: 40, stitches: 35 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 46 cast on; 24 times 2 rows of rib.
	"gauge-swatch-1x1-rib-sport": [
		{ rows: 1, stitches: 47 },
		{ rows: 48, stitches: 47 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 53 cast on; 30 times 2 rows of rib.
	"gauge-swatch-2x2-rib-fingering": [
		{ rows: 1, stitches: 54 },
		{ rows: 60, stitches: 54 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 37 cast on; 20 times 2 rows of rib.
	"gauge-swatch-2x2-rib-worsted": [
		{ rows: 1, stitches: 38 },
		{ rows: 40, stitches: 38 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 20 cast on; 21 garter ridges of 2 rows.
	"gauge-swatch-garter-bulky": [
		{ rows: 1, stitches: 21 },
		{ rows: 42, stitches: 21 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 29 cast on; 30 garter ridges of 2 rows.
	"gauge-swatch-garter-worsted": [
		{ rows: 1, stitches: 30 },
		{ rows: 60, stitches: 30 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 26 cast on; 10 times 4 rows of moss stitch.
	"gauge-swatch-moss-aran": [
		{ rows: 1, stitches: 27 },
		{ rows: 40, stitches: 27 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 36 cast on; 13 times 4 rows of moss stitch.
	"gauge-swatch-moss-sport": [
		{ rows: 1, stitches: 37 },
		{ rows: 52, stitches: 37 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 20 cast on; 18 times 2 rows of seed stitch.
	"gauge-swatch-seed-bulky": [
		{ rows: 1, stitches: 21 },
		{ rows: 36, stitches: 21 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 32 cast on; 27 times 2 rows of seed stitch.
	"gauge-swatch-seed-dk": [
		{ rows: 1, stitches: 33 },
		{ rows: 54, stitches: 33 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 32 cast on; 2 garter ridges, 18 times 2 rows of stockinette with
	// garter edges, 2 garter ridges.
	"gauge-swatch-stockinette-dk": [
		{ rows: 1, stitches: 33 },
		{ rows: 4, stitches: 33 },
		{ rows: 36, stitches: 33 },
		{ rows: 4, stitches: 33 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 41 cast on; 2 garter ridges, 25 times 2 rows of stockinette with
	// garter edges, 2 garter ridges.
	"gauge-swatch-stockinette-fingering": [
		{ rows: 1, stitches: 42 },
		{ rows: 4, stitches: 42 },
		{ rows: 50, stitches: 42 },
		{ rows: 4, stitches: 42 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 4 cast on; an m1r and an m1l every 2 rows, until 181 stitches:
	// 5 + 2 × 88 = 181, in 176 rows; then 2 garter ridges.
	"kerchief-garter-worsted": [
		{ rows: 1, stitches: 5 },
		{ rows: 176, stitches: 181 },
		{ rows: 4, stitches: 181 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 65 cast on; 234 times 2 rows of rib.
	"scarf-2x2-rib-worsted": [
		{ rows: 1, stitches: 66 },
		{ rows: 468, stitches: 66 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 50 cast on; 11 times stripes of 24, 8, 4 and 8 rows, then 24 rows:
	// 11 × 44 + 24 = 508.
	"scarf-block-stripes-dk": [
		{ rows: 1, stitches: 51 },
		{ rows: 508, stitches: 51 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 41 cast on; 3 garter ridges, 54 times 2 rows of checks of 4 rows,
	// 3 garter ridges. A checks row is 3 + 4 × 8 + 4 + 3 = 42 stitches.
	"scarf-checkerboard-sport": [
		{ rows: 1, stitches: 42 },
		{ rows: 6, stitches: 42 },
		{ rows: 432, stitches: 42 },
		{ rows: 6, stitches: 42 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 25 cast on; 224 garter ridges of 2 rows.
	"scarf-garter-bulky": [
		{ rows: 1, stitches: 26 },
		{ rows: 448, stitches: 26 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 43 cast on; 374 garter ridges of 2 rows.
	"scarf-garter-dk": [
		{ rows: 1, stitches: 44 },
		{ rows: 748, stitches: 44 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 35 cast on; 1 garter ridge, then 158 times 4 rows of stripes, a last
	// stripe of 2 rows and 2 rows after it: 632 + 2 + 2 = 636.
	"scarf-garter-stripes-worsted": [
		{ rows: 1, stitches: 36 },
		{ rows: 2, stitches: 36 },
		{ rows: 636, stitches: 36 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 42 cast on; 2 garter ridges, 206 times 4 rows of mosaic, 2 garter
	// ridges. A mosaic row is 3 + 10 × 4 = 43 stitches.
	"scarf-mosaic-fingering": [
		{ rows: 1, stitches: 43 },
		{ rows: 4, stitches: 43 },
		{ rows: 824, stitches: 43 },
		{ rows: 4, stitches: 43 },
		{ rows: 1, stitches: 0 },
	],
	// 1 + 36 cast on; 224 times 2 rows of seed stitch.
	"scarf-seed-aran": [
		{ rows: 1, stitches: 37 },
		{ rows: 448, stitches: 37 },
		{ rows: 1, stitches: 0 },
	],
};

/** Orders names alphabetically. */
function byName(a: string, b: string): number {
	return a.localeCompare(b);
}

describe("expand", () => {
	describe("the example files", () => {
		it("each have their segments worked out by hand", () => {
			const names = Object.keys(SEGMENTS);

			expect(names.toSorted(byName)).toEqual(
				EXAMPLE_FILES.map((file) => file.name).toSorted(byName),
			);
		});

		it.each(EXAMPLE_FILES.map((file) => [file.name, file.pattern] as const))(
			"work each segment's rows to the stitches it ends with: %s",
			(name, pattern) => {
				const sized = inSize(pattern, undefined);

				const expanded = expand(sized);

				expect(
					expanded.pieces.map((piece) =>
						piece.segments.map((segment) => ({
							rows: segment.rows.length,
							stitches: segment.stitches,
						})),
					),
				).toEqual([SEGMENTS[name]]);
			},
		);

		it.each(EXAMPLE_FILES.map((file) => [file.name, file.pattern] as const))(
			"have no issues: %s",
			(_, pattern) => {
				const sized = inSize(pattern, undefined);

				const expanded = expand(sized);

				expect(expanded.issues).toEqual([]);
			},
		);
	});
});
