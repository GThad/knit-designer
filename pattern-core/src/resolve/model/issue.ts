// The issues resolving a pattern finds: problems that only show once the
// pattern's rows are worked, as opposed to the issues reading a file finds.

/** The rules {@link resolve} checks a pattern by, each named `category/rule`. */
export const RESOLVE_RULES = [
	// Stitches cast on outside a cast-on segment, which the edges can't place.
	"edges/cast-on",
	// Stitches picked up outside a pick-up segment, which the edges can't place.
	"edges/pick-up",
	// Stitches bound off after a live stitch in the same row, outside a
	// bind-off segment, which the edges put on the wrong edge.
	"edges/bind-off",
] as const;

/** One of the {@link RESOLVE_RULES}. */
export type ResolveRule = (typeof RESOLVE_RULES)[number];

/** How serious an issue is: errors block what depends on them, warnings never do. */
export type Severity = "error" | "warning";

/**
 * A problem found while resolving a pattern, pointing at where in the pattern
 * it comes from.
 *
 * @remarks
 * Issues point at a segment, since resolved rows don't yet map back to the
 * entries that made them.
 */
export interface ResolveIssue {
	/** How serious the problem is. */
	readonly severity: Severity;
	/** The rule the pattern breaks. */
	readonly rule: ResolveRule;
	/** What is wrong, for people. */
	readonly message: string;
	/** The index of the piece in the pattern's `pieces`. */
	readonly piece: number;
	/** The index of the segment in the piece's `segments`. */
	readonly segment: number;
}
