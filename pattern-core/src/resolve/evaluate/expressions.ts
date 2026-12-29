import type {
	Expression,
	Gauge,
	Length,
	Pattern,
	Round,
} from "../../model/schema/types.ts";
import type { Arithmetic, Quantity } from "./model/expressions.ts";

// Evaluating expressions in one size: references, units and rounding. An
// expression that can't be evaluated comes to `undefined`, and so does any
// expression with one in it.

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

/**
 * What the two quantities `left` and `right` combine into by `expression`'s
 * operation, or `undefined` when they can't be: a count and a length added
 * or subtracted.
 */
function combined(
	expression: Arithmetic,
	left: Quantity,
	right: Quantity,
): Quantity | undefined {
	if ("multiply" in expression) {
		return {
			value: left.value * right.value,
			dimension: left.dimension + right.dimension,
		};
	}
	if ("divide" in expression) {
		// Dividing by zero comes to a value that isn't finite, which
		// arithmetic rejects.
		return {
			value: left.value / right.value,
			dimension: left.dimension - right.dimension,
		};
	}
	if (left.dimension !== right.dimension) {
		return undefined;
	}
	if ("add" in expression) {
		return { value: left.value + right.value, dimension: left.dimension };
	}
	return { value: left.value - right.value, dimension: left.dimension };
}

/** The two expressions an arithmetic expression combines, in order. */
function termsOf(expression: Arithmetic): readonly [Expression, Expression] {
	if ("add" in expression) {
		return expression.add;
	}
	if ("subtract" in expression) {
		return expression.subtract;
	}
	if ("multiply" in expression) {
		return expression.multiply;
	}
	return expression.divide;
}

/**
 * What an arithmetic expression comes to, or `undefined` when a term does,
 * the terms can't be combined, or the result isn't a finite number.
 */
function arithmetic(
	expression: Arithmetic,
	evaluateTerm: (term: Expression) => Quantity | undefined,
): Quantity | undefined {
	const [left, right] = termsOf(expression).map(evaluateTerm);
	if (left === undefined || right === undefined) {
		return undefined;
	}
	const result = combined(expression, left, right);
	if (result === undefined || !Number.isFinite(result.value)) {
		return undefined;
	}
	return result;
}

/** `rounded` rounded as `round` says, or `undefined` unless it's a count. */
function round(
	{ to, direction }: Round,
	rounded: Quantity | undefined,
): Quantity | undefined {
	if (rounded === undefined || rounded.dimension !== 0) {
		return undefined;
	}
	let multiples = rounded.value / to;
	// Don't let floating-point error push an exact multiple over the edge.
	if (Math.abs(multiples - Math.round(multiples)) < EPSILON) {
		multiples = Math.round(multiples);
	}
	return { value: ROUNDING[direction](multiples) * to, dimension: 0 };
}

function gaugeValue(
	gauge: Gauge,
	of: Extract<Expression, { gauge: string }>["of"],
): Quantity {
	if (of === "stitches" || of === "rows") {
		return { value: gauge[of], dimension: 0 };
	}
	return length(gauge[of]);
}

/**
 * A record's own entry for `key`, if it has one. A slug can name a property
 * every object inherits, such as `constructor`, which isn't an entry.
 */
function entryOf<Value>(
	record: Readonly<Record<string, Value>> | undefined,
	key: string | undefined,
): Value | undefined {
	if (
		record === undefined ||
		key === undefined ||
		!Object.hasOwn(record, key)
	) {
		return undefined;
	}
	return record[key];
}

/**
 * Makes the function that evaluates a pattern's expressions in one size.
 *
 * @remarks
 * An expression can't be evaluated, and comes to `undefined`, when it refers
 * to a formula, gauge or measurement the pattern doesn't define, a
 * measurement the size doesn't give, or a formula that refers back to
 * itself; when it has a `perSize` without an entry for the size; when it
 * adds or subtracts a count and a length, divides by zero, or rounds
 * anything but a count; or when a value in it isn't a finite number. Only
 * what the expression refers to is evaluated: a formula nothing refers to
 * can't make it fail.
 *
 * @param pattern - The pattern the expressions come from.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns A function from an expression to the quantity it comes to, or
 * `undefined` when it can't be evaluated. It evaluates each formula at most
 * once, however many expressions refer to it.
 */
export function expressionEvaluatorFor(
	pattern: Pattern,
	size: string | undefined,
): (expression: Expression) => Quantity | undefined {
	const measurements = pattern.sizes.find(
		(entry) => entry.slug === size,
	)?.measurements;
	const measured = new Set(pattern.measurements.map(({ slug }) => slug));
	const formulas = new Map(
		pattern.formulas.map((entry) => [entry.slug, entry.expression]),
	);
	const gauges = new Map(pattern.gauges.map((entry) => [entry.slug, entry]));
	const results = new Map<string, Quantity | undefined>();
	// The formulas being evaluated, which a formula can't refer back to.
	const evaluating = new Set<string>();

	function formula(slug: string): Quantity | undefined {
		if (results.has(slug)) {
			return results.get(slug);
		}
		const expression = formulas.get(slug);
		if (expression === undefined || evaluating.has(slug)) {
			return undefined;
		}
		evaluating.add(slug);
		const result = quantity(expression);
		evaluating.delete(slug);
		results.set(slug, result);
		return result;
	}

	function measurement(slug: string): Quantity | undefined {
		const value = entryOf(measurements, slug);
		if (value === undefined || !measured.has(slug)) {
			return undefined;
		}
		return length(value);
	}

	function perSize(
		entries: Extract<Expression, { perSize: unknown }>["perSize"],
	): Quantity | undefined {
		const entry = entryOf(entries, size);
		if (entry === undefined) {
			return undefined;
		}
		return quantity(entry);
	}

	function gauge({
		gauge: slug,
		of,
	}: Extract<Expression, { gauge: string }>): Quantity | undefined {
		const referred = gauges.get(slug);
		if (referred === undefined) {
			return undefined;
		}
		return gaugeValue(referred, of);
	}

	function quantity(expression: Expression): Quantity | undefined {
		if (typeof expression === "number") {
			return { value: expression, dimension: 0 };
		}
		if ("perSize" in expression) {
			return perSize(expression.perSize);
		}
		if ("formula" in expression) {
			return formula(expression.formula);
		}
		if ("measurement" in expression) {
			return measurement(expression.measurement);
		}
		if ("gauge" in expression) {
			return gauge(expression);
		}
		if ("round" in expression) {
			return round(expression, quantity(expression.round));
		}
		return arithmetic(expression, quantity);
	}

	return quantity;
}
