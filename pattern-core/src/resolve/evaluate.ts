import type { Expression, Length, Pattern } from "../model/schema/types.ts";
import type {
	Arithmetic,
	Evaluator,
	Quantity,
	Scope,
} from "./model/evaluate.ts";

/** Millimetres per unit. */
const MILLIMETRES: Readonly<Record<Length["unit"], number>> = {
	mm: 1,
	cm: 10,
	in: 25.4,
};

/**
 * How each rounding direction rounds a number of multiples. `nearest` rounds
 * halves up: 98 to a multiple of 4 is 100.
 */
const ROUNDING = {
	nearest: Math.round,
	up: Math.ceil,
	down: Math.floor,
} as const;

/** How far a quotient may be from a whole number and still count as one. */
const EPSILON = 1e-9;

const length = ({ value, unit }: Length): Quantity => ({
	value: value * MILLIMETRES[unit],
	dimension: 1,
});

const sum = (terms: readonly Quantity[]): Quantity => ({
	value: terms.reduce((total, term) => total + term.value, 0),
	dimension: terms[0]?.dimension ?? 0,
});

const difference = ([
	first = { value: 0, dimension: 0 },
	...rest
]: readonly Quantity[]) => ({
	value: rest.reduce((total, term) => total - term.value, first.value),
	dimension: first.dimension,
});

const product = (terms: readonly Quantity[]): Quantity =>
	terms.reduce(
		(total, term) => ({
			value: total.value * term.value,
			dimension: total.dimension + term.dimension,
		}),
		{ value: 1, dimension: 0 },
	);

const quotient = ([
	dividend = { value: 0, dimension: 0 },
	divisor = { value: 1, dimension: 0 },
]: readonly Quantity[]) => ({
	value: dividend.value / divisor.value,
	dimension: dividend.dimension - divisor.dimension,
});

const arithmetic = (
	expression: Arithmetic,
	evaluateTerm: (term: Expression) => Quantity,
): Quantity => {
	if ("add" in expression) {
		return sum(expression.add.map(evaluateTerm));
	}
	if ("subtract" in expression) {
		return difference(expression.subtract.map(evaluateTerm));
	}
	if ("multiply" in expression) {
		return product(expression.multiply.map(evaluateTerm));
	}
	return quotient(expression.divide.map(evaluateTerm));
};

const gaugeValue = (
	scope: Scope,
	{ gauge: slug, of }: Extract<Expression, { gauge: string }>,
): Quantity => {
	const gauge = scope.gauges.get(slug);
	if (gauge === undefined) {
		return { value: 0, dimension: 0 };
	}
	if (of === "stitches" || of === "rows") {
		return { value: gauge[of], dimension: 0 };
	}
	return length(gauge[of]);
};

const measurement = (scope: Scope, slug: string): Quantity => {
	const measured = scope.sizeDocument?.measurements[slug];
	if (measured === undefined) {
		return { value: 0, dimension: 0 };
	}
	return length(measured);
};

const evaluate = (scope: Scope, expression: Expression): Quantity => {
	const recurse = (inner: Expression) => evaluate(scope, inner);
	if (typeof expression === "number") {
		return { value: expression, dimension: 0 };
	}
	if ("perSize" in expression) {
		return recurse(expression.perSize[scope.size ?? ""] ?? 0);
	}
	if ("formula" in expression) {
		const slug = expression.formula;
		const result =
			scope.memo.get(slug) ??
			recurse(scope.formulas.get(slug)?.expression ?? 0);
		scope.memo.set(slug, result);
		return result;
	}
	if ("measurement" in expression) {
		return measurement(scope, expression.measurement);
	}
	if ("gauge" in expression) {
		return gaugeValue(scope, expression);
	}
	if ("round" in expression) {
		let multiples = recurse(expression.round).value / expression.to;
		// Don't let floating-point error push an exact multiple over the edge.
		if (Math.abs(multiples - Math.round(multiples)) < EPSILON) {
			multiples = Math.round(multiples);
		}
		return {
			value: ROUNDING[expression.direction](multiples) * expression.to,
			dimension: 0,
		};
	}
	return arithmetic(expression, recurse);
};

/**
 * Makes an evaluator of the counts in one size of a pattern.
 *
 * @remarks
 * Each formula is evaluated at most once. The pattern is assumed to be
 * valid: every reference resolves, units agree and counts come out whole.
 * Checking that is future work.
 *
 * @param pattern - The pattern the expressions come from.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns An evaluator for that size.
 */
export const createEvaluator = (
	pattern: Pattern,
	size: string | undefined,
): Evaluator => {
	const scope: Scope = {
		size,
		sizeDocument: pattern.sizes.find((entry) => entry.slug === size),
		formulas: new Map(
			pattern.formulas.map((formula) => [formula.slug, formula]),
		),
		gauges: new Map(pattern.gauges.map((gauge) => [gauge.slug, gauge])),
		memo: new Map(),
	};
	return {
		count: (expression) => Math.round(evaluate(scope, expression).value),
	};
};
