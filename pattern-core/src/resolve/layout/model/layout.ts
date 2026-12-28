// Where a fabric's loops sit when it's drawn flat: one way of laying it out,
// kept apart from the fabric, which says only what the loops are and how
// they're joined.

/** Where a loop sits. */
export interface LoopPosition {
	/** How far across the fabric's right side it is, left to right, in stitch widths. */
	readonly x: number;
	/** How far up the fabric it is, in rows. */
	readonly level: number;
}

/**
 * A fabric laid out flat, each piece from its own bottom: each loop over the
 * loops it was pulled through, as closely as keeping loops a stitch apart
 * allows.
 */
export interface Layout {
	/** Each loop's position, by its id. */
	readonly loops: readonly LoopPosition[];
	/**
	 * Each row's level, by its index: one above the highest loop it was worked
	 * from or carries. Rows worked side by side, after a split, share a level.
	 */
	readonly rows: readonly number[];
}
