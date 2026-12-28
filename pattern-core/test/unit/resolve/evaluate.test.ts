import { describe, expect, it } from "vitest";
import type { Pattern } from "../../../src/index.ts";
import { createEvaluator } from "../../../src/resolve/evaluate.ts";
import { EMPTY_PATTERN } from "../data/values.ts";

const SIZED: Pattern = {
	...EMPTY_PATTERN,
	sizes: [
		{
			slug: "s",
			label: "",
			measurements: { width: { value: 18, unit: "cm" } },
		},
		{
			slug: "m",
			label: "",
			measurements: { width: { value: 8, unit: "in" } },
		},
	],
	gauges: [
		{
			slug: "stockinette",
			label: "",
			needle: { us: "6" },
			stitches: 22,
			width: { value: 4, unit: "in" },
			rows: 30,
			height: { value: 4, unit: "in" },
		},
	],
	measurements: [{ slug: "width", label: "" }],
	formulas: [
		{
			slug: "width-stitches",
			label: "",
			expression: {
				divide: [
					{
						multiply: [
							{ measurement: "width" },
							{ gauge: "stockinette", of: "stitches" },
						],
					},
					{ gauge: "stockinette", of: "width" },
				],
			},
		},
		{
			slug: "cast-on",
			label: "",
			expression: {
				add: [
					{
						round: { formula: "width-stitches" },
						to: 4,
						direction: "nearest",
					},
					2,
				],
			},
		},
	],
};

describe("createEvaluator", () => {
	describe("a number", () => {
		it("counts as itself", () => {
			const evaluator = createEvaluator(SIZED, "s");

			const count = evaluator.count(7);

			expect(count).toBe(7);
		});
	});

	describe("a perSize entry", () => {
		it.each([
			["s", 3],
			["m", 5],
		])("counts as its value for size %s", (size, value) => {
			const evaluator = createEvaluator(SIZED, size);

			const count = evaluator.count({ perSize: { s: 3, m: 5 } });

			expect(count).toBe(value);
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
				const evaluator = createEvaluator(SIZED, size);

				const count = evaluator.count({ formula: "cast-on" });

				expect(count).toBe(stitches);
			},
		);
	});

	describe("a round to a multiple", () => {
		it.each([
			["nearest", 8],
			["up", 12],
			["down", 8],
		] as const)("rounds 9 to a multiple of 4 %s: %i", (direction, rounded) => {
			const evaluator = createEvaluator(SIZED, "s");

			const count = evaluator.count({ round: 9, to: 4, direction });

			expect(count).toBe(rounded);
		});

		it.each([
			[98, 100],
			[102, 104],
		])(
			"rounds %i, halfway between multiples of 4, up to %i when rounding to the nearest",
			(value, rounded) => {
				const evaluator = createEvaluator(SIZED, "s");

				const count = evaluator.count({
					round: value,
					to: 4,
					direction: "nearest",
				});

				expect(count).toBe(rounded);
			},
		);

		it("doesn't let floating-point error move an exact multiple", () => {
			const evaluator = createEvaluator(SIZED, "s");
			// 0.3 / 0.1 is 2.9999999999999996 in floating point.
			const tenths = { divide: [0.3, 0.1] } as const;

			const count = evaluator.count({
				round: tenths,
				to: 1,
				direction: "down",
			});

			expect(count).toBe(3);
		});
	});

	describe("a subtraction", () => {
		it("subtracts the second operand from the first", () => {
			const evaluator = createEvaluator(SIZED, "s");

			const count = evaluator.count({ subtract: [10, 3] });

			expect(count).toBe(7);
		});
	});
});
