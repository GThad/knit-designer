import type { Expression, Piece, Seam } from "../../../model/schema/types.ts";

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

/** A pattern in one size: its pieces and finishing, with every count worked out. */
export interface SizedPattern {
	/** The size, or `undefined` for a pattern without sizes. */
	readonly size: string | undefined;
	/** The pattern's pieces, in order, each count a whole number. */
	readonly pieces: readonly SizedPiece[];
	/** The pattern's seams, in order. */
	readonly finishing: readonly Seam[];
}
