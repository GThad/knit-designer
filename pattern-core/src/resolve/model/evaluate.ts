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
	readonly value: number;
	readonly dimension: number;
}

/** The expressions that combine two or more others. */
export type Arithmetic = Extract<
	Expression,
	| { add: unknown }
	| { subtract: unknown }
	| { multiply: unknown }
	| { divide: unknown }
>;

/** What evaluating expressions in one size needs. */
export interface Scope {
	readonly size: string | undefined;
	readonly sizeDocument: Size | undefined;
	readonly formulas: ReadonlyMap<string, Formula>;
	readonly gauges: ReadonlyMap<string, Gauge>;
	/** Formula results so far. */
	readonly memo: Map<string, Quantity>;
}

/** Evaluates the counts of one pattern in one size. */
export interface Evaluator {
	/** The whole number an expression in a count position evaluates to. */
	readonly count: (expression: Expression) => number;
}
