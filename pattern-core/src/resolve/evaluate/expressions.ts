import type { Expression, Length, Pattern } from "../../model/schema/types.ts";
import type { Arithmetic, Quantity, Scope } from "./model/expressions.ts";

// Evaluating one expression in one size: references, units and rounding.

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

function length({ value, unit }: Length): Quantity {
	return {
		value: value * MILLIMETRES[unit],
		dimension: 1,
	};
}

function arithmetic(
	expression: Arithmetic,
	evaluateTerm: (term: Expression) => Quantity,
): Quantity {
	function both([left, right]: readonly [Expression, Expression]) {
		return [evaluateTerm(left), evaluateTerm(right)] as const;
	}
	if ("add" in expression) {
		const [left, right] = both(expression.add);
		return { value: left.value + right.value, dimension: left.dimension };
	}
	if ("subtract" in expression) {
		const [left, right] = both(expression.subtract);
		return { value: left.value - right.value, dimension: left.dimension };
	}
	if ("multiply" in expression) {
		const [left, right] = both(expression.multiply);
		return {
			value: left.value * right.value,
			dimension: left.dimension + right.dimension,
		};
	}
	const [dividend, divisor] = both(expression.divide);
	return {
		value: dividend.value / divisor.value,
		dimension: dividend.dimension - divisor.dimension,
	};
}

function gaugeValue(
	scope: Scope,
	{ gauge: slug, of }: Extract<Expression, { gauge: string }>,
): Quantity {
	const gauge = scope.gauges.get(slug);
	if (gauge === undefined) {
		return { value: 0, dimension: 0 };
	}
	if (of === "stitches" || of === "rows") {
		return { value: gauge[of], dimension: 0 };
	}
	return length(gauge[of]);
}

function measurement(scope: Scope, slug: string): Quantity {
	const measured = scope.sizeDocument?.measurements[slug];
	if (measured === undefined) {
		return { value: 0, dimension: 0 };
	}
	return length(measured);
}

function quantity(scope: Scope, expression: Expression): Quantity {
	function recurse(inner: Expression) {
		return quantity(scope, inner);
	}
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
}

/**
 * Makes the scope a pattern's expressions are evaluated in, in one size.
 *
 * @param pattern - The pattern the expressions come from.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns The scope, with no formula evaluated yet.
 */
export function createScope(pattern: Pattern, size: string | undefined): Scope {
	return {
		size,
		sizeDocument: pattern.sizes.find((entry) => entry.slug === size),
		formulas: new Map(
			pattern.formulas.map((formula) => [formula.slug, formula]),
		),
		gauges: new Map(pattern.gauges.map((gauge) => [gauge.slug, gauge])),
		memo: new Map(),
	};
}

/**
 * Evaluates an expression in a count position.
 *
 * @param scope - The scope to evaluate it in; remembers each formula's result.
 * @param expression - The expression.
 * @returns The whole number it comes to, rounded to the nearest.
 */
export function count(scope: Scope, expression: Expression): number {
	return Math.round(quantity(scope, expression).value);
}
