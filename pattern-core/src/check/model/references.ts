// The references in a pattern's expressions, as checking them sees them.

/** The kinds of definition an expression refers to by slug. */
export const REFERRED_KINDS = ["formula", "measurement", "gauge"] as const;

/** One of the {@link REFERRED_KINDS}. */
export type ReferredKind = (typeof REFERRED_KINDS)[number];

/** A reference in an expression, and where it is, as a JSON Pointer. */
export type Reference =
	| {
			readonly kind: ReferredKind;
			readonly slug: string;
			/** Where the slug is. */
			readonly path: string;
	  }
	| {
			readonly kind: "perSize";
			/** The sizes it has entries for, in order. */
			readonly sizes: readonly string[];
			/** Where its entries are. */
			readonly path: string;
	  }
	| {
			readonly kind: "perSizeEntry";
			/** The size the entry is for. */
			readonly size: string;
			/** Where the entry is. */
			readonly path: string;
	  };
