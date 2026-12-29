import type {
	Expression,
	Pattern,
	Piece,
	Row,
	Segment,
	Size,
} from "../../../model/schema/types.ts";

// A pattern in one size: what evaluating its counts makes of it, and what
// expanding its repeats starts from.

/**
 * A part of a pattern with every expression in it replaced by the whole
 * number it counts to in one size.
 *
 * @typeParam Part - The part of the pattern, such as a {@link Piece}.
 */
export type Evaluated<Part> = Part extends Expression
	? number
	: Part extends object
		? { readonly [Key in keyof Part]: Evaluated<Part[Key]> }
		: Part;

/** A piece in one size, each count a whole number. */
export type SizedPiece = Evaluated<Piece>;

/** A segment in one size, each count a whole number. */
export type SizedSegment = Evaluated<Segment>;

/** A row in one size, each count a whole number. */
export type SizedRow = Evaluated<Row>;

/**
 * A pattern in one size: the pattern itself, with every count worked out.
 *
 * @remarks
 * The one size takes the place of the pattern's sizes. Its formulas are gone:
 * each one's result is already in place wherever an expression referred to
 * it, and a formula for a length has no whole number to keep.
 */
export type SizedPattern = Evaluated<Omit<Pattern, "sizes" | "formulas">> & {
	/** The size, or `undefined` for a pattern without sizes. */
	readonly size: Size | undefined;
};

/** The rules {@link evaluate} checks a pattern by, each named `category/rule`. */
export const EVALUATE_RULES = [
	// A count the size uses can't be worked out, or comes to a number it
	// can't be, or the size isn't one of the pattern's.
	"evaluation/invalid",
] as const;

/** One of the {@link EVALUATE_RULES}. */
export type EvaluateRule = (typeof EVALUATE_RULES)[number];

/**
 * A reason a pattern can't be evaluated in a size.
 *
 * @remarks
 * Every evaluate issue stops the pattern being evaluated, so none has a
 * severity.
 */
export interface EvaluateIssue {
	/** The rule the pattern breaks. */
	readonly rule: EvaluateRule;
	/** What is wrong, for people. */
	readonly message: string;
	/** Where it is, as a JSON Pointer into the pattern; the empty string is the whole pattern. */
	readonly path: string;
}

/**
 * The result of evaluating a pattern in a size: the pattern in that size, or
 * the issues that say why it can't be.
 */
export type EvaluateResult =
	| {
			/** True: the pattern was evaluated. */
			readonly ok: true;
			/** The pattern in the size. */
			readonly pattern: SizedPattern;
	  }
	| {
			/** False: the pattern can't be evaluated in the size. */
			readonly ok: false;
			/** Why not. */
			readonly issues: readonly EvaluateIssue[];
	  };
