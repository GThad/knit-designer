import type {
	Expression,
	Gauge,
	Length,
	Pattern,
	Round,
	Size,
} from "../../model/schema/types.ts";
import type { Arithmetic, Quantity } from "./model/expressions.ts";

// Evaluating expressions in one size: references, units and rounding.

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

/** What a reference that doesn't resolve counts as. */
const NOTHING: Quantity = { value: 0, dimension: 0 };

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

function round({ to, direction }: Round, rounded: Quantity): Quantity {
	let multiples = rounded.value / to;
	// Don't let floating-point error push an exact multiple over the edge.
	if (Math.abs(multiples - Math.round(multiples)) < EPSILON) {
		multiples = Math.round(multiples);
	}
	return { value: ROUNDING[direction](multiples) * to, dimension: 0 };
}

function gaugeValue(
	gauge: Gauge | undefined,
	of: Extract<Expression, { gauge: string }>["of"],
): Quantity {
	if (gauge === undefined) {
		return NOTHING;
	}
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
	key: string,
): Value | undefined {
	if (record === undefined || !Object.hasOwn(record, key)) {
		return undefined;
	}
	return record[key];
}

function measurement(
	measurements: Size["measurements"] | undefined,
	slug: string,
): Quantity {
	const measured = entryOf(measurements, slug);
	if (measured === undefined) {
		return NOTHING;
	}
	return length(measured);
}

/**
 * Makes the function that evaluates a pattern's expressions in one size.
 *
 * @param pattern - The pattern the expressions come from.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns A function from an expression in a count position to the whole
 * number it comes to, rounded to the nearest. It evaluates each formula at
 * most once, however many expressions refer to it.
 */
export function expressionEvaluatorFor(
	pattern: Pattern,
	size: string | undefined,
): (expression: Expression) => number {
	const measurements = pattern.sizes.find(
		(entry) => entry.slug === size,
	)?.measurements;
	const formulas = new Map(
		pattern.formulas.map((entry) => [entry.slug, entry.expression]),
	);
	const gauges = new Map(pattern.gauges.map((gauge) => [gauge.slug, gauge]));
	const results = new Map<string, Quantity>();

	function formula(slug: string): Quantity {
		const result = results.get(slug) ?? quantity(formulas.get(slug) ?? 0);
		results.set(slug, result);
		return result;
	}

	function quantity(expression: Expression): Quantity {
		if (typeof expression === "number") {
			return { value: expression, dimension: 0 };
		}
		if ("perSize" in expression) {
			return quantity(entryOf(expression.perSize, size ?? "") ?? 0);
		}
		if ("formula" in expression) {
			return formula(expression.formula);
		}
		if ("measurement" in expression) {
			return measurement(measurements, expression.measurement);
		}
		if ("gauge" in expression) {
			return gaugeValue(gauges.get(expression.gauge), expression.of);
		}
		if ("round" in expression) {
			return round(expression, quantity(expression.round));
		}
		return arithmetic(expression, quantity);
	}

	return (expression) => Math.round(quantity(expression).value);
}
