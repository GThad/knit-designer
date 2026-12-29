import type {
	Add,
	Divide,
	Multiply,
	Subtract,
} from "../../file/model/schema/types.ts";

// The types evaluating expressions works with.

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

/** The expressions that combine two others arithmetically. */
export type Arithmetic = Add | Subtract | Multiply | Divide;
