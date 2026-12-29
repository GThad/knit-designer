import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import type { Expression, Length } from "../../../../src/index.ts";
import { expressionEvaluatorFor } from "../../../../src/resolve/evaluate/expressions.ts";
import {
	DIRECTIONS,
	EXPRESSION_NUMBERS,
	expressionsIn,
	PATTERNS_IN_A_SIZE,
	perSizesIn,
	slugsOutside,
	WHOLE_AMOUNTS,
	WHOLE_NUMBERS,
} from "../../data/arbitraries/expressions.ts";
import { AMOUNTS } from "../../data/arbitraries/patterns.ts";

/** Millimetres in each unit: 1 in is 25.4 mm by definition. */
const MILLIMETRES: Readonly<Record<Length["unit"], number>> = {
	mm: 1,
	cm: 10,
	in: 25.4,
};

/** A pattern in a size, and two expressions its references resolve in. */
const WITH_TWO_EXPRESSIONS = PATTERNS_IN_A_SIZE.chain((given) =>
	fc.record({
		given: fc.constant(given),
		first: expressionsIn(given.pattern),
		second: expressionsIn(given.pattern),
	}),
);

/**
 * The largest count a whole multiple is exactly representable near: past it,
 * doubles are further apart than the multiples.
 */
const LARGEST_EXACT = 2 ** 36;

/** A length, as the number of millimetres it is. */
function millimetres({ value, unit }: Length): number {
	return value * MILLIMETRES[unit];
}

/** What an expression counts as rounded to a multiple of `to` each way. */
function roundedEachWay(
	evaluateExpression: (expression: Expression) => number,
	round: Expression,
	to: number,
) {
	return {
		down: evaluateExpression({ round, to, direction: "down" }),
		nearest: evaluateExpression({ round, to, direction: "nearest" }),
		up: evaluateExpression({ round, to, direction: "up" }),
	};
}

describe("expressionEvaluatorFor", () => {
	describe("a whole number", () => {
		it.prop([PATTERNS_IN_A_SIZE, WHOLE_NUMBERS])(
			"counts as itself",
			({ pattern, size }, number) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression(number);

				expect(counted).toBe(number);
			},
		);
	});

	describe("any number", () => {
		it.prop([PATTERNS_IN_A_SIZE, EXPRESSION_NUMBERS])(
			"counts as a whole number at most a half from it",
			({ pattern, size }, number) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression(number);

				expect({
					whole: Number.isInteger(counted),
					near: Math.abs(counted - number) <= 0.5,
				}).toEqual({ whole: true, near: true });
			},
		);
	});

	describe("a perSize entry", () => {
		it.prop([
			PATTERNS_IN_A_SIZE.filter(({ size }) => size !== undefined).chain(
				(given) =>
					fc.record({
						given: fc.constant(given),
						expression: perSizesIn(given.pattern),
					}),
			),
		])(
			"counts as its entry for the size",
			({ given: { pattern, size = "" }, expression }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				const entry = expression.perSize[size] ?? Number.NaN;

				const counted = evaluateExpression(expression);

				expect(counted).toBe(evaluateExpression(entry));
			},
		);
	});

	describe("a reference to a formula", () => {
		it.prop([
			PATTERNS_IN_A_SIZE.filter(
				({ pattern }) => pattern.formulas.length > 0,
			).chain((given) =>
				fc.record({
					given: fc.constant(given),
					formula: fc.constantFrom(...given.pattern.formulas),
				}),
			),
		])(
			"counts as the formula's expression",
			({ given: { pattern, size }, formula }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({ formula: formula.slug });

				expect(counted).toBe(evaluateExpression(formula.expression));
			},
		);
	});

	describe("a reference to a measurement", () => {
		it.prop([
			PATTERNS_IN_A_SIZE.filter(
				({ pattern }) => pattern.measurements.length > 0,
			).chain((given) =>
				fc.record({
					given: fc.constant(given),
					measurement: fc.constantFrom(...given.pattern.measurements),
				}),
			),
		])(
			"counts as the size's measurement in millimetres",
			({ given: { pattern, size }, measurement: { slug } }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				const measured = pattern.sizes.find((entry) => entry.slug === size)
					?.measurements[slug] ?? { value: Number.NaN, unit: "mm" };

				const counted = evaluateExpression({ measurement: slug });

				expect(counted).toBe(evaluateExpression(millimetres(measured)));
			},
		);
	});

	describe("a reference to a gauge", () => {
		it.prop([
			PATTERNS_IN_A_SIZE.filter(
				({ pattern }) => pattern.gauges.length > 0,
			).chain((given) =>
				fc.record({
					given: fc.constant(given),
					gauge: fc.constantFrom(...given.pattern.gauges),
				}),
			),
		])(
			"counts its stitches and rows as they are, and its width and height in millimetres",
			({ given: { pattern, size }, gauge }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = {
					stitches: evaluateExpression({ gauge: gauge.slug, of: "stitches" }),
					width: evaluateExpression({ gauge: gauge.slug, of: "width" }),
					rows: evaluateExpression({ gauge: gauge.slug, of: "rows" }),
					height: evaluateExpression({ gauge: gauge.slug, of: "height" }),
				};

				expect(counted).toEqual({
					stitches: evaluateExpression(gauge.stitches),
					width: evaluateExpression(millimetres(gauge.width)),
					rows: evaluateExpression(gauge.rows),
					height: evaluateExpression(millimetres(gauge.height)),
				});
			},
		);
	});

	describe("a reference to something the pattern doesn't define", () => {
		it.prop([
			PATTERNS_IN_A_SIZE.chain((given) =>
				fc.record({
					given: fc.constant(given),
					slug: slugsOutside([
						...given.pattern.formulas.map(({ slug }) => slug),
						...given.pattern.measurements.map(({ slug }) => slug),
						...given.pattern.gauges.map(({ slug }) => slug),
					]),
				}),
			),
		])("counts as 0", ({ given: { pattern, size }, slug }) => {
			const evaluateExpression = expressionEvaluatorFor(pattern, size);

			const counted = [
				evaluateExpression({ formula: slug }),
				evaluateExpression({ measurement: slug }),
				evaluateExpression({ gauge: slug, of: "stitches" }),
			];

			expect(counted).toEqual([0, 0, 0]);
		});
	});

	describe("a sum, a difference, a product or a quotient of whole numbers", () => {
		it.prop([PATTERNS_IN_A_SIZE, WHOLE_NUMBERS, WHOLE_NUMBERS])(
			"counts as the sum, the difference, the product and the quotient",
			({ pattern, size }, left, right) => {
				fc.pre(right !== 0);
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = {
					add: evaluateExpression({ add: [left, right] }),
					subtract: evaluateExpression({ subtract: [left, right] }),
					multiply: evaluateExpression({ multiply: [left, right] }),
					divide: evaluateExpression({ divide: [left * right, right] }),
				};

				expect(counted).toEqual({
					add: left + right,
					subtract: left - right,
					multiply: left * right,
					divide: left,
				});
			},
		);
	});

	describe("a sum or a product of two expressions", () => {
		it.prop([WITH_TWO_EXPRESSIONS])(
			"counts the same with the two the other way round",
			({ given: { pattern, size }, first, second }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = {
					add: evaluateExpression({ add: [first, second] }),
					multiply: evaluateExpression({ multiply: [first, second] }),
				};

				expect(counted).toEqual({
					add: evaluateExpression({ add: [second, first] }),
					multiply: evaluateExpression({ multiply: [second, first] }),
				});
			},
		);
	});

	describe("an expression less 0, times 1 or over 1", () => {
		it.prop([WITH_TWO_EXPRESSIONS])(
			"counts as the expression",
			({ given: { pattern, size }, first }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = [
					evaluateExpression({ subtract: [first, 0] }),
					evaluateExpression({ multiply: [first, 1] }),
					evaluateExpression({ divide: [first, 1] }),
				];

				const itself = evaluateExpression(first);
				expect(counted).toEqual([itself, itself, itself]);
			},
		);
	});

	describe("a round to a whole multiple", () => {
		it.prop([WITH_TWO_EXPRESSIONS, WHOLE_AMOUNTS])(
			"counts as a multiple, rounding down no higher than to the nearest, and up one multiple higher at most",
			({ given: { pattern, size }, first }, to) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				fc.pre(Math.abs(evaluateExpression(first)) < LARGEST_EXACT);

				const { down, nearest, up } = roundedEachWay(
					evaluateExpression,
					first,
					to,
				);

				expect({
					multiples: [down, nearest, up].map((counted) =>
						Math.abs(counted % to),
					),
					ordered: down <= nearest && nearest <= up,
					apart: [0, to].includes(up - down),
				}).toEqual({ multiples: [0, 0, 0], ordered: true, apart: true });
			},
		);

		it.prop([PATTERNS_IN_A_SIZE, WHOLE_NUMBERS, WHOLE_AMOUNTS])(
			"of a whole number, rounds down to no more than it, up to no less, and to the nearest within half a multiple",
			({ pattern, size }, number, to) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const { down, nearest, up } = roundedEachWay(
					evaluateExpression,
					number,
					to,
				);

				expect({
					down: down <= number,
					up: up >= number,
					nearest: Math.abs(nearest - number) <= to / 2,
				}).toEqual({ down: true, up: true, nearest: true });
			},
		);

		it.prop([PATTERNS_IN_A_SIZE, WHOLE_NUMBERS, WHOLE_AMOUNTS])(
			"rounds a value halfway between two multiples up, when rounding to the nearest",
			({ pattern, size }, multiples, to) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({
					round: multiples * to + to / 2,
					to,
					direction: "nearest",
				});

				// Adding 0 makes a -0, from rounding -0.5 multiples up, the 0 it counts as.
				expect(counted + 0).toBe((multiples + 1) * to);
			},
		);

		it.prop([
			PATTERNS_IN_A_SIZE,
			fc.record({
				multiples: WHOLE_NUMBERS,
				to: WHOLE_AMOUNTS,
				factor: AMOUNTS,
				direction: DIRECTIONS,
			}),
		])(
			"counts a multiple worked out in floating point as that multiple, in any direction",
			({ pattern, size }, { multiples, to, factor, direction }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				// Multiplying and dividing by the factor can leave the quotient a
				// hair off the multiple, as 0.3 / 0.1 is 2.9999999999999996.
				const quotient = { divide: [multiples * to * factor, factor] } as const;

				const counted = evaluateExpression({ round: quotient, to, direction });

				expect(counted).toBe(multiples * to);
			},
		);
	});
});
