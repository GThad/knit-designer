/**
 * What resolving a pattern in one size gives, summed up: counts that say
 * roughly what changed, and a digest of the whole layout that says whether
 * anything did.
 */
export interface ResolvedSummary {
	/** The size resolved, or `null` for a pattern without sizes. */
	readonly size: string | null;
	/** How many loops the pattern makes. */
	readonly loops: number;
	/** Each piece, in the pattern's order. */
	readonly pieces: readonly {
		readonly slug: string;
		readonly rows: number;
		readonly patternRows: number;
		/** Each segment's rows and the stitches it ends with. */
		readonly segments: readonly (readonly [number, number])[];
		/** How many points each edge has. */
		readonly edges: {
			readonly left: number;
			readonly right: number;
			readonly top: number;
			readonly bottom: number;
		};
		readonly markers: readonly string[];
	}[];
	/** Each seam's points on its two stretches, and its pairs. */
	readonly seams: readonly (readonly [number, number, number])[];
	/**
	 * A digest of every loop's position, every row and every edge point and
	 * seam pair.
	 */
	readonly layout: string;
}
