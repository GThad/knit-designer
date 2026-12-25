import type {
	Expression,
	Formula,
	Gauge,
	Size,
} from "../../model/schema/types.ts";

// The types count evaluation works with.

/**
 * A value an expression evaluates to: a number of millimetres raised to a
 * power. `dimension` 0 is a count, 1 a length; dividing a length by a length
 * gives a count again.
 */
export interface Quantity {
	/** The amount, in millimetres to the power of `dimension`. */
	readonly value: number;
	/** The power of length: 0 for a count, 1 for a length. */
	readonly dimension: number;
}

/** The expressions that combine two or more others arithmetically. */
export type Arithmetic = Extract<
	Expression,
	| { add: unknown }
	| { subtract: unknown }
	| { multiply: unknown }
	| { divide: unknown }
>;

/** What evaluating expressions in one size needs. */
export interface Scope {
	/** The size's slug, or `undefined` for a pattern without sizes. */
	readonly size: string | undefined;
	/** The size's definition, whose measurements expressions refer to. */
	readonly sizeDocument: Size | undefined;
	/** The pattern's formulas, by slug. */
	readonly formulas: ReadonlyMap<string, Formula>;
	/** The pattern's gauges, by slug. */
	readonly gauges: ReadonlyMap<string, Gauge>;
	/** Formula results so far, by slug, so each formula is evaluated once. */
	readonly memo: Map<string, Quantity>;
}

/** Evaluates the counts of one pattern in one size. */
export interface Evaluator {
	/**
	 * Evaluates an expression in a count position.
	 *
	 * @param expression - The expression to evaluate.
	 * @returns The whole number it comes to.
	 */
	readonly count: (expression: Expression) => number;
}
