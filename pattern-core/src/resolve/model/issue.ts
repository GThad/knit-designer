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
	// Stitches cast on outside a cast-on segment, which the edges can't place.
	"edges/cast-on",
	// Stitches picked up outside a pick-up segment, which the edges can't place.
	"edges/pick-up",
	// Stitches bound off after a live stitch in the same row, outside a
	// bind-off segment, which the edges put on the wrong edge.
	"edges/bind-off",
	// A stretch of edge runs from or to a removable marker that isn't clipped
	// into the piece, or on the top or bottom edge isn't clipped into a loop on
	// that edge.
	"edges/marker",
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
	/**
	 * The index of the segment in the piece's `segments`; `null` for an issue
	 * with the piece's edges, such as a stretch's marker.
	 */
	readonly segment: number | null;
}
