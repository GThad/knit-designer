import { describe, expect, it } from "vitest";
import { type Pattern, resolve } from "../../../src/index.ts";
import {
	BIND_OFF,
	CAST_ON,
	EMPTY_PATTERN,
	MC,
	STOCKINETTE,
	SWATCH,
} from "../data/values.ts";

describe("resolve", () => {
	describe("a stockinette swatch", () => {
		it("counts each segment's rows and the stitches it ends with", () => {
			const pattern = SWATCH;

			const [piece] = resolve(pattern, undefined).pieces;

			expect(piece?.segments).toEqual([
				{ rows: 0, stitches: 4 },
				{ rows: 2, stitches: 4 },
				{ rows: 0, stitches: 0 },
			]);
		});

		it("counts its pattern rows", () => {
			const pattern = SWATCH;

			const [piece] = resolve(pattern, undefined).pieces;

			expect(piece?.patternRows).toBe(2);
		});

		it("lays the cast on loops out from left to right", () => {
			const pattern = SWATCH;

			const [castOn] = resolve(pattern, undefined).rows;

			expect(castOn?.rightSideOrder.map((loop) => loop.x)).toEqual([
				0, 1, 2, 3,
			]);
		});

		it("numbers the pattern rows, and not the cast on or bind off", () => {
			const pattern = SWATCH;

			const { rows } = resolve(pattern, undefined);

			expect(rows.map((row) => row.number)).toEqual([
				undefined,
				1,
				2,
				undefined,
			]);
		});

		it("alternates sides, starting from the right side", () => {
			const pattern = SWATCH;

			const { rows } = resolve(pattern, undefined);

			// The cast on row comes before the first row, so is on the other side.
			expect(rows.map((row) => row.side)).toEqual(["ws", "rs", "ws", "rs"]);
		});

		it("stacks each row one level above the last", () => {
			const pattern = SWATCH;

			const { rows } = resolve(pattern, undefined);

			expect(rows.map((row) => row.level)).toEqual([0, 1, 2, 3]);
		});

		it("places each loop over its parent", () => {
			const pattern = SWATCH;

			const [, firstRow] = resolve(pattern, undefined).rows;

			// The first row is worked right to left, from the cast on's last loop,
			// at 3.
			expect(
				firstRow?.created.map((loop) => {
					const [parent] = loop.parents;
					if (parent?.kind !== "loop") {
						return { x: loop.x, parentX: undefined };
					}
					return { x: loop.x, parentX: parent.loop.x };
				}),
			).toEqual([
				{ x: 3, parentX: 3 },
				{ x: 2, parentX: 2 },
				{ x: 1, parentX: 1 },
				{ x: 0, parentX: 0 },
			]);
		});

		it("puts the cast on loops along the bottom edge and the bound loops along the top", () => {
			const pattern = SWATCH;

			const [piece] = resolve(pattern, undefined).pieces;

			expect({
				bottom: piece?.edges.bottom.map((point) => point.x),
				top: piece?.edges.top.map((point) => point.x),
			}).toEqual({ bottom: [0, 1, 2, 3], top: [0, 1, 2, 3] });
		});

		it("gives every row an end on each side edge", () => {
			const pattern = SWATCH;

			const [piece] = resolve(pattern, undefined).pieces;

			expect({
				left: piece?.edges.left.map((point) => point.row),
				right: piece?.edges.right.map((point) => point.row),
			}).toEqual({ left: [0, 1, 2, 3], right: [0, 1, 2, 3] });
		});
	});

	describe("a stockinette swatch whose first row is on the wrong side", () => {
		it("alternates sides, starting from the wrong side", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				yarns: [MC],
				pieces: [
					{
						slug: "swatch",
						label: "",
						firstRow: "ws",
						segments: [CAST_ON, STOCKINETTE, BIND_OFF],
					},
				],
			};

			const { rows } = resolve(pattern, undefined);

			expect(rows.map((row) => row.side)).toEqual(["rs", "ws", "rs", "ws"]);
		});
	});
});
