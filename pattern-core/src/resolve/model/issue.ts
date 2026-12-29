// The issues resolving a pattern finds: problems that only show once the
// pattern's rows are worked, as opposed to the issues reading a file finds.

/** The rules resolving checks a pattern by, each named `category/rule`. */
export const RESOLVE_RULES = [
	// A stitch works more loops than the left needle has before its next
	// marker, or passes over or fastens off a loop that isn't there.
	"needles/too-few-stitches",
	// A repeat's pass doesn't bring it closer to its stop, so it would never
	// stop.
	"repeats/never-stops",
	// A repeat's pass goes past its stop, so it never stops exactly there.
	"repeats/past-stop",
	// A marker is slipped, removed or worked toward where it isn't: not at the
	// left needle's tip, or not on the left needle.
	"markers/missing",
] as const;

/** One of the {@link RESOLVE_RULES}. */
export type ResolveRule = (typeof RESOLVE_RULES)[number];

/** How serious an issue can be: errors block what depends on them, warnings never do. */
export const SEVERITIES = ["error", "warning"] as const;

/** One of the {@link SEVERITIES}. */
export type Severity = (typeof SEVERITIES)[number];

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
