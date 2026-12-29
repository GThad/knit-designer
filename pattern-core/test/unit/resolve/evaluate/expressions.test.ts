import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import type { Expression } from "../../../../src/index.ts";
import { expressionEvaluatorFor } from "../../../../src/resolve/evaluate/expressions.ts";
import {
	EXPRESSION_NUMBERS,
	FLOATING_POINT_MULTIPLES,
	L_PATTERNS_IN_A_SIZE,
	PATTERNS_WITH_A_FORMULA,
	PATTERNS_WITH_A_GAUGE,
	PATTERNS_WITH_A_PER_SIZE,
	PATTERNS_WITH_AN_UNDEFINED_SLUG,
	PATTERNS_WITH_TWO_EXPRESSIONS,
} from "../../data/arbitraries/expressions.ts";
import { MULTIPLES, WHOLE_NUMBERS } from "../../data/arbitraries/patterns.ts";
import {
	PATTERNS_WITH_A_LOOP_OF_FORMULAS,
	PATTERNS_WITH_A_MEASUREMENT_NO_SIZE_GIVES,
	PATTERNS_WITH_A_MEASUREMENT_THEY_DONT_DEFINE,
} from "../../data/arbitraries/sized-changes.ts";
import {
	PATTERNS_WITH_A_LENGTH,
	PATTERNS_WITH_A_LENGTH_IN_TWO_UNITS,
} from "../../data/arbitraries/sized-lengths.ts";

/**
 * The largest count a whole multiple is exactly representable near: past it,
 * doubles are further apart than the multiples.
 */
const LARGEST_EXACT = 2 ** 36;

/** The largest whole numbers whose product is still exact in floating point. */
const LARGEST_EXACT_FACTOR = 2 ** 26;

/**
 * What an expression comes to rounded to a multiple of `to` each way: the
 * value of each, or `undefined` for one that can't be evaluated.
 */
function roundedEachWay(
	evaluateExpression: ReturnType<typeof expressionEvaluatorFor>,
	round: Expression,
	to: number,
) {
	return {
		down: evaluateExpression({ round, to, direction: "down" })?.value,
		nearest: evaluateExpression({ round, to, direction: "nearest" })?.value,
		up: evaluateExpression({ round, to, direction: "up" })?.value,
	};
}

describe("expressionEvaluatorFor", () => {
	describe("a number", () => {
		it.prop([L_PATTERNS_IN_A_SIZE, EXPRESSION_NUMBERS])(
			"comes to itself, as a count",
			({ pattern, size }, number) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression(number);

				expect(counted).toEqual({ value: number, dimension: 0 });
			},
		);
	});

	describe("a perSize entry", () => {
		it.prop([PATTERNS_WITH_A_PER_SIZE])(
			"comes to its entry for the size, whatever its other sizes' entries are",
			({ given: { pattern, size = "" }, expression }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				const entry = expression.perSize[size] ?? Number.NaN;
				// The other sizes' entries can't be evaluated.
				const others = Object.fromEntries(
					Object.keys(expression.perSize).map((slug): [string, Expression] => [
						slug,
						{ divide: [1, 0] },
					]),
				);

				const counted = evaluateExpression({
					perSize: { ...others, [size]: entry },
				});

				expect(counted).toEqual(evaluateExpression(entry));
			},
		);

		it.prop([L_PATTERNS_IN_A_SIZE])(
			"can't be evaluated without an entry for the size",
			({ pattern, size }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				// An entry for each of the pattern's other sizes.
				const perSize = Object.fromEntries(
					pattern.sizes
						.filter(({ slug }) => slug !== size)
						.map(({ slug }) => [slug, 1]),
				);

				const counted = evaluateExpression({ perSize });

				expect(counted).toBeUndefined();
			},
		);
	});

	describe("a reference to a formula", () => {
		it.prop([PATTERNS_WITH_A_FORMULA])(
			"comes to what the formula's expression comes to",
			({ given: { pattern, size }, formula }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({ formula: formula.slug });

				expect(counted).toEqual(evaluateExpression(formula.expression));
			},
		);

		it.prop([PATTERNS_WITH_A_LOOP_OF_FORMULAS])(
			"can't be evaluated when the formula refers back to itself, directly or through another",
			({ given: { pattern, size }, slug }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({ formula: slug });

				expect(counted).toBeUndefined();
			},
		);
	});

	describe("a reference to a gauge", () => {
		it.prop([PATTERNS_WITH_A_GAUGE])(
			"comes to its stitches and rows as they are",
			({ given: { pattern, size }, gauge }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = {
					stitches: evaluateExpression({ gauge: gauge.slug, of: "stitches" }),
					rows: evaluateExpression({ gauge: gauge.slug, of: "rows" }),
				};

				expect(counted).toEqual({
					stitches: { value: gauge.stitches, dimension: 0 },
					rows: { value: gauge.rows, dimension: 0 },
				});
			},
		);
	});

	describe("a length over the same length in another unit, times a whole number, rounded", () => {
		it.prop([PATTERNS_WITH_A_LENGTH_IN_TWO_UNITS, WHOLE_NUMBERS])(
			"comes to the whole number",
			({ given: { pattern, size }, length, sameLength }, number) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({
					round: { multiply: [number, { divide: [length, sameLength] }] },
					to: 1,
					direction: "nearest",
				});

				expect(counted).toEqual({ value: number, dimension: 0 });
			},
		);
	});

	describe("a reference to something the pattern doesn't define", () => {
		it.prop([PATTERNS_WITH_AN_UNDEFINED_SLUG])(
			"can't be evaluated, whether to a formula, a measurement or a gauge",
			({ given: { pattern, size }, slug }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = [
					evaluateExpression({ formula: slug }),
					evaluateExpression({ measurement: slug }),
					evaluateExpression({ gauge: slug, of: "stitches" }),
				];

				expect(counted).toEqual([undefined, undefined, undefined]);
			},
		);
	});

	describe("a reference to a measurement", () => {
		it.prop([PATTERNS_WITH_A_MEASUREMENT_NO_SIZE_GIVES])(
			"can't be evaluated when the size doesn't give it",
			({ given: { pattern, size }, slug }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({ measurement: slug });

				expect(counted).toBeUndefined();
			},
		);

		it.prop([PATTERNS_WITH_A_MEASUREMENT_THEY_DONT_DEFINE])(
			"can't be evaluated when the pattern doesn't define it, though the size gives it",
			({ given: { pattern, size }, slug }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({ measurement: slug });

				expect(counted).toBeUndefined();
			},
		);
	});

	describe("a sum, a difference, a product or a quotient of two whole-number expressions", () => {
		it.prop([PATTERNS_WITH_TWO_EXPRESSIONS])(
			"comes to the sum, the difference, the product or the quotient of what the two come to, in order",
			({ given: { pattern, size }, first, second }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				// Rounded to a whole number, an expression of any kind comes to
				// exactly what it is, so the arithmetic on it can be written here.
				const left = { round: first, to: 1, direction: "nearest" } as const;
				const right = { round: second, to: 1, direction: "nearest" } as const;
				const a = evaluateExpression(left)?.value ?? 0;
				const b = evaluateExpression(right)?.value ?? 0;
				fc.pre(
					evaluateExpression(left) !== undefined &&
						evaluateExpression(right) !== undefined &&
						b !== 0 &&
						Math.abs(a) < LARGEST_EXACT_FACTOR &&
						Math.abs(b) < LARGEST_EXACT_FACTOR,
				);

				const counted = {
					add: evaluateExpression({ add: [left, right] }),
					subtract: evaluateExpression({ subtract: [left, right] }),
					multiply: evaluateExpression({ multiply: [left, right] }),
					divide: evaluateExpression({
						divide: [{ multiply: [left, right] }, right],
					}),
				};

				expect(counted).toEqual({
					add: { value: a + b, dimension: 0 },
					subtract: { value: a - b, dimension: 0 },
					multiply: { value: a * b, dimension: 0 },
					divide: { value: a, dimension: 0 },
				});
			},
		);
	});

	describe("a sum or a difference of a count and a length", () => {
		it.prop([PATTERNS_WITH_A_LENGTH, WHOLE_NUMBERS])(
			"can't be evaluated, in either order",
			({ given: { pattern, size }, length }, number) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = [
					evaluateExpression({ add: [number, length] }),
					evaluateExpression({ add: [length, number] }),
					evaluateExpression({ subtract: [number, length] }),
					evaluateExpression({ subtract: [length, number] }),
				];

				expect(counted).toEqual([undefined, undefined, undefined, undefined]);
			},
		);
	});

	describe("a sum of two lengths over one of them, rounded", () => {
		it.prop([PATTERNS_WITH_A_LENGTH])(
			"comes to 2",
			({ given: { pattern, size }, length }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({
					round: { divide: [{ add: [length, length] }, length] },
					to: 1,
					direction: "nearest",
				});

				expect(counted).toEqual({ value: 2, dimension: 0 });
			},
		);
	});

	describe("a quotient by zero", () => {
		it.prop([PATTERNS_WITH_TWO_EXPRESSIONS])(
			"can't be evaluated",
			({ given: { pattern, size }, first }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({ divide: [first, 0] });

				expect(counted).toBeUndefined();
			},
		);
	});

	describe("a quotient too large for a number", () => {
		it.prop([L_PATTERNS_IN_A_SIZE])(
			"can't be evaluated",
			({ pattern, size }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({
					divide: [1_000_000, Number.MIN_VALUE],
				});

				expect(counted).toBeUndefined();
			},
		);
	});

	// One property for each kind of expression with another inside it, so each
	// is tried on every run.
	describe.each([
		["a sum", (inner: Expression): Expression => ({ add: [inner, 1] })],
		["a sum, second", (inner: Expression): Expression => ({ add: [1, inner] })],
		[
			"a difference",
			(inner: Expression): Expression => ({ subtract: [inner, 1] }),
		],
		[
			"a difference, second",
			(inner: Expression): Expression => ({ subtract: [1, inner] }),
		],
		[
			"a product",
			(inner: Expression): Expression => ({ multiply: [inner, 1] }),
		],
		[
			"a product, second",
			(inner: Expression): Expression => ({ multiply: [1, inner] }),
		],
		["a quotient", (inner: Expression): Expression => ({ divide: [inner, 1] })],
		[
			"a quotient, second",
			(inner: Expression): Expression => ({ divide: [1, inner] }),
		],
		[
			"a round",
			(inner: Expression): Expression => ({
				round: inner,
				to: 1,
				direction: "nearest",
			}),
		],
	] as const)("%s of an expression that can't be evaluated", (_, wrapped) => {
		it.prop([PATTERNS_WITH_AN_UNDEFINED_SLUG])(
			"can't be evaluated",
			({ given: { pattern, size }, slug }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression(wrapped({ formula: slug }));

				expect(counted).toBeUndefined();
			},
		);
	});

	describe("a round to a whole multiple", () => {
		it.prop([PATTERNS_WITH_TWO_EXPRESSIONS, MULTIPLES])(
			"comes to a multiple, rounding down no higher than to the nearest, and up one multiple higher at most",
			({ given: { pattern, size }, first }, to) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				const value = evaluateExpression(first);
				fc.pre(
					value !== undefined &&
						value.dimension === 0 &&
						Math.abs(value.value) < LARGEST_EXACT,
				);

				const {
					down = 0,
					nearest = 0,
					up = 0,
				} = roundedEachWay(evaluateExpression, first, to);

				expect({
					multiples: [down, nearest, up].map((counted) =>
						Math.abs(counted % to),
					),
					ordered: down <= nearest && nearest <= up,
					apart: [0, to].includes(up - down),
				}).toEqual({ multiples: [0, 0, 0], ordered: true, apart: true });
			},
		);

		it.prop([L_PATTERNS_IN_A_SIZE, WHOLE_NUMBERS, MULTIPLES])(
			"of a whole number, rounds down to no more than it, up to no less, and to the nearest within half a multiple",
			({ pattern, size }, number, to) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const {
					down = 0,
					nearest = 0,
					up = 0,
				} = roundedEachWay(evaluateExpression, number, to);

				expect({
					down: down <= number,
					up: up >= number,
					nearest: Math.abs(nearest - number) <= to / 2,
				}).toEqual({ down: true, up: true, nearest: true });
			},
		);

		it.prop([L_PATTERNS_IN_A_SIZE, WHOLE_NUMBERS, MULTIPLES])(
			"rounds a value halfway between two multiples up, when rounding to the nearest",
			({ pattern, size }, multiples, to) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({
					round: multiples * to + to / 2,
					to,
					direction: "nearest",
				});

				// Adding 0 makes a -0, from rounding -0.5 multiples up, the 0 it comes to.
				expect((counted?.value ?? Number.NaN) + 0).toBe((multiples + 1) * to);
			},
		);

		it.prop([L_PATTERNS_IN_A_SIZE, FLOATING_POINT_MULTIPLES])(
			"comes to a multiple worked out in floating point as that multiple, in any direction",
			({ pattern, size }, { multiples, to, factor, direction }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				// Multiplying and dividing by the factor can leave the quotient a
				// hair off the multiple, as 0.3 / 0.1 is 2.9999999999999996.
				const quotient = { divide: [multiples * to * factor, factor] } as const;

				const counted = evaluateExpression({ round: quotient, to, direction });

				expect(counted?.value).toBe(multiples * to);
			},
		);

		it.prop([PATTERNS_WITH_A_LENGTH])(
			"of a length, can't be evaluated",
			({ given: { pattern, size }, length }) => {
				const evaluateExpression = expressionEvaluatorFor(pattern, size);

				const counted = evaluateExpression({
					round: length,
					to: 1,
					direction: "nearest",
				});

				expect(counted).toBeUndefined();
			},
		);
	});
});
