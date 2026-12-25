import { describe, expect, it } from "vitest";
import type { Pattern } from "../../src/index.ts";
import { createEvaluator } from "../../src/resolve/evaluate.ts";
import { EMPTY } from "./patterns.ts";

const sized: Pattern = {
	...EMPTY,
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
	it("evaluates numbers and the current size's perSize entry", () => {
		const small = createEvaluator(sized, "s");
		const medium = createEvaluator(sized, "m");
		const plain = 7;
		const perSize = { perSize: { s: 3, m: 5 } };
		expect({
			plain: small.count(plain),
			small: small.count(perSize),
			medium: medium.count(perSize),
		}).toEqual({ plain: 7, small: 3, medium: 5 });
	});

	it("converts units, so a length over a length is a count", () => {
		const castOn = (size: string) =>
			createEvaluator(sized, size).count({ formula: "cast-on" });
		// S: 18 cm at 22 stitches per 4 in is 38.98 stitches, rounded to 40.
		// M: 8 in at 22 stitches per 4 in is exactly 44 stitches.
		// Each then adds 2.
		expect({ s: castOn("s"), m: castOn("m") }).toEqual({ s: 42, m: 46 });
	});

	it("rounds to a multiple in the given direction", () => {
		const evaluator = createEvaluator(sized, "s");
		const round = (direction: "nearest" | "up" | "down") =>
			evaluator.count({ round: 9, to: 4, direction });
		expect({
			nearest: round("nearest"),
			up: round("up"),
			down: round("down"),
		}).toEqual({ nearest: 8, up: 12, down: 8 });
	});

	it("rounds halves up when rounding to the nearest multiple", () => {
		const evaluator = createEvaluator(sized, "s");
		const nearest = (value: number) =>
			evaluator.count({ round: value, to: 4, direction: "nearest" });
		expect({ 98: nearest(98), 102: nearest(102) }).toEqual({
			98: 100,
			102: 104,
		});
	});

	it("doesn't let floating-point error move an exact multiple", () => {
		const evaluator = createEvaluator(sized, "s");
		// 0.3 / 0.1 is 2.9999999999999996 in floating point.
		const tenths = { divide: [0.3, 0.1] } as const;
		expect(evaluator.count({ round: tenths, to: 1, direction: "down" })).toBe(
			3,
		);
	});

	it("subtracts the second operand from the first", () => {
		const evaluator = createEvaluator(sized, "s");
		expect(evaluator.count({ subtract: [10, 3] })).toBe(7);
	});
});
