import { describe, expect, it } from "vitest";
import { counter } from "../../../../src/resolve/evaluate/expressions.ts";
import { SIZED_PATTERN } from "../../data/values.ts";

describe("counter", () => {
	describe("a number", () => {
		it("counts as itself", () => {
			const count = counter(SIZED_PATTERN, "s");

			const counted = count(7);

			expect(counted).toBe(7);
		});
	});

	describe("a perSize entry", () => {
		it.each([
			["s", 3],
			["m", 5],
		])("counts as its value for size %s", (size, value) => {
			const count = counter(SIZED_PATTERN, size);

			const counted = count({ perSize: { s: 3, m: 5 } });

			expect(counted).toBe(value);
		});
	});

	describe("a formula over a measurement and a gauge", () => {
		// The cast on is the width's stitches at the gauge, rounded to the
		// nearest multiple of 4, plus 2.
		it.each([
			// 18 cm at 22 stitches per 4 in is 38.98 stitches, rounded to 40.
			["s", 42],
			// 8 in at 22 stitches per 4 in is exactly 44 stitches.
			["m", 46],
		])(
			"converts units, so a length over a length is a count: size %s casts on %i",
			(size, stitches) => {
				const count = counter(SIZED_PATTERN, size);

				const counted = count({ formula: "cast-on" });

				expect(counted).toBe(stitches);
			},
		);
	});

	describe("a round to a multiple", () => {
		it.each([
			["nearest", 8],
			["up", 12],
			["down", 8],
		] as const)("rounds 9 to a multiple of 4 %s: %i", (direction, rounded) => {
			const count = counter(SIZED_PATTERN, "s");

			const counted = count({ round: 9, to: 4, direction });

			expect(counted).toBe(rounded);
		});

		it.each([
			[98, 100],
			[102, 104],
		])(
			"rounds %i, halfway between multiples of 4, up to %i when rounding to the nearest",
			(value, rounded) => {
				const count = counter(SIZED_PATTERN, "s");

				const counted = count({
					round: value,
					to: 4,
					direction: "nearest",
				});

				expect(counted).toBe(rounded);
			},
		);

		it("doesn't let floating-point error move an exact multiple", () => {
			const count = counter(SIZED_PATTERN, "s");
			// 0.3 / 0.1 is 2.9999999999999996 in floating point.
			const tenths = { divide: [0.3, 0.1] } as const;

			const counted = count({
				round: tenths,
				to: 1,
				direction: "down",
			});

			expect(counted).toBe(3);
		});
	});

	describe("a subtraction", () => {
		it("subtracts the second operand from the first", () => {
			const count = counter(SIZED_PATTERN, "s");

			const counted = count({ subtract: [10, 3] });

			expect(counted).toBe(7);
		});
	});
});
