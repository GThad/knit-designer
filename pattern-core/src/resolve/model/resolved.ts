import type { Joins } from "../edges/model/joins.ts";
import type { ExpandedPattern } from "../expand/model/expanded.ts";
import type { Fabric } from "../knit/model/fabric.ts";
import type { Trace } from "../knit/model/trace.ts";
import type { Layout } from "../layout/model/layout.ts";

// What resolving a pattern in one size makes: each stage's output, for the
// views that read it.

/**
 * A pattern resolved in one size: its rows written out, the fabric they make
 * and how it was made, where its pieces join, and how it's laid out.
 *
 * @remarks
 * The problems found are in the stages that find them:
 * {@link ExpandedPattern.issues} and {@link Joins.issues}.
 */
export interface ResolvedPattern {
	/** The pattern in the size, its repeats written out. */
	readonly expanded: ExpandedPattern;
	/** The fabric the rows make. */
	readonly fabric: Fabric;
	/** How the fabric was knit, row by row. */
	readonly trace: Trace;
	/** The fabric's edges, pick-ups and seams. */
	readonly joins: Joins;
	/** Where the fabric's loops sit, laid out flat. */
	readonly layout: Layout;
}
