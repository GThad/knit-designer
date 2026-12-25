/**
 * The ways a pattern can sew two edges together, by slug.
 *
 * @remarks
 * The set is fixed, as the set of stitches is: a pattern names a seam method and
 * doesn't define it, and a new one comes with a new release of the library.
 * The Craft Yarn Council has no abbreviations for seam methods, so their
 * slugs are spelled out.
 */
export const SEAM_METHODS = [
	// Mattress stitch: from the right side, under the bar between the edge
	// stitch and the next on a side edge, or under a stitch on a cast-on or
	// bound-off edge, on each piece in turn. Makes an invisible seam.
	"mattress-stitch",
] as const;

/** The slug of one of the {@link SEAM_METHODS}. */
export type SeamMethod = (typeof SEAM_METHODS)[number];
