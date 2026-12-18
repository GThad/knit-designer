import type {
	Expression,
	Formula,
	Gauge,
	Length,
	Pattern,
	Size,
} from "./schema/types.ts";

/** Millimetres per unit. */
const MILLIMETRES: Readonly<Record<Length["unit"], number>> = {
	mm: 1,
	cm: 10,
	in: 25.4,
};

const ROUNDING = {
	nearest: Math.round,
	up: Math.ceil,
	down: Math.floor,
} as const;

/** How far a quotient may be from a whole number and still count as one. */
const EPSILON = 1e-9;

/**
 * A value an expression evaluates to: a number of millimetres raised to a
 * power. `dimension` 0 is a count, 1 a length; dividing a length by a length
 * gives a count again.
 */
interface Quantity {
	readonly value: number;
	readonly dimension: number;
}

type Arithmetic = Extract<
	Expression,
	| { add: unknown }
	| { subtract: unknown }
	| { multiply: unknown }
	| { divide: unknown }
>;

/** What evaluating expressions in one size needs. */
interface Scope {
	readonly size: string | undefined;
	readonly sizeDocument: Size | undefined;
	readonly formulas: ReadonlyMap<string, Formula>;
	readonly gauges: ReadonlyMap<string, Gauge>;
	/** Formula results so far. */
	readonly memo: Map<string, Quantity>;
}

const count = (value: number): Quantity => ({ value, dimension: 0 });

const length = ({ value, unit }: Length): Quantity => ({
	value: value * MILLIMETRES[unit],
	dimension: 1,
});

const sum = (terms: readonly Quantity[]): Quantity => ({
	value: terms.reduce((total, term) => total + term.value, 0),
	dimension: terms[0]?.dimension ?? 0,
});

const difference = ([first = count(0), ...rest]: readonly Quantity[]) => ({
	value: rest.reduce((total, term) => total - term.value, first.value),
	dimension: first.dimension,
});

const product = (terms: readonly Quantity[]): Quantity =>
	terms.reduce(
		(total, term) => ({
			value: total.value * term.value,
			dimension: total.dimension + term.dimension,
		}),
		count(1),
	);

const quotient = ([
	dividend = count(0),
	divisor = count(1),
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
		return count(0);
	}
	if (of === "stitches" || of === "rows") {
		return count(gauge[of]);
	}
	return length(gauge[of]);
};

const measurement = (scope: Scope, slug: string): Quantity => {
	const measured = scope.sizeDocument?.measurements?.[slug];
	if (measured === undefined) {
		return count(0);
	}
	return length(measured);
};

const evaluate = (scope: Scope, expression: Expression): Quantity => {
	const recurse = (inner: Expression) => evaluate(scope, inner);
	if (typeof expression === "number") {
		return count(expression);
	}
	if ("per_size" in expression) {
		return recurse(expression.per_size[scope.size ?? ""] ?? 0);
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
		return count(ROUNDING[expression.direction](multiples) * expression.to);
	}
	return arithmetic(expression, recurse);
};

/** Evaluates the counts of one pattern in one size. */
export interface Evaluator {
	/** The whole number an expression in a count position evaluates to. */
	readonly count: (expression: Expression) => number;
}

/**
 * Makes an evaluator for one size of a pattern (`undefined` for a pattern
 * without sizes). Formulas are evaluated at most once.
 *
 * The pattern is assumed to be valid: every reference resolves, units agree
 * and counts come out whole. Checking that is future work.
 */
export const createEvaluator = (
	pattern: Pattern,
	size: string | undefined,
): Evaluator => {
	const scope: Scope = {
		size,
		sizeDocument: pattern.sizes?.find((entry) => entry.slug === size),
		formulas: new Map(
			(pattern.formulas ?? []).map((formula) => [formula.slug, formula]),
		),
		gauges: new Map((pattern.gauges ?? []).map((gauge) => [gauge.slug, gauge])),
		memo: new Map(),
	};
	return {
		count: (expression) => Math.round(evaluate(scope, expression).value),
	};
};
