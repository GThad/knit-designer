// The references in a pattern's expressions, as checking them sees them.

/** The kinds of definition an expression refers to by slug. */
export const REFERRED_KINDS = ["formula", "measurement", "gauge"] as const;

/** One of the {@link REFERRED_KINDS}. */
export type ReferredKind = (typeof REFERRED_KINDS)[number];

/** A reference in an expression. */
export type Reference =
	| {
			readonly kind: ReferredKind;
			readonly slug: string;
	  }
	| {
			readonly kind: "perSize";
			/** The sizes it has entries for. */
			readonly sizes: readonly string[];
	  };
