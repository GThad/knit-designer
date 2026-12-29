import type { EdgeName, EdgeStretch } from "../../../model/schema/types.ts";
import type { SeamMethod } from "../../../model/seams.ts";
import type { ResolveIssue } from "../../model/issue.ts";

// Where pieces can be joined, and how they are: each piece's edges as points
// in order, the point each picked-up loop was picked up through, and each
// seam's points matched up. Points have no positions: laying the fabric out
// works out where things are.

/** A point on a piece's edge, where seams and pick-ups attach. */
export interface EdgePoint {
	/** The index of the piece in the fabric's pieces. */
	readonly piece: number;
	/** The edge the point is on. */
	readonly edge: EdgeName;
	/** The index of the row the point belongs to in the fabric's rows. */
	readonly row: number;
	/** A row's end, a loop made by casting on or picking up, or a loop bound or fastened off. */
	readonly kind: "row-end" | "stitch" | "bound";
	/** The id of the loop at the point; `null` for a row's end. */
	readonly loop: number | null;
}

/**
 * A piece's edges, each as its points in order: left to right along the top
 * and bottom as seen from the right side, and from the bottom up along the
 * sides.
 */
export type Edges = Readonly<Record<EdgeName, readonly EdgePoint[]>>;

/** A loop picked up along an earlier piece's edge, and the point it was picked up through. */
export interface PickedUpLoop {
	/** The id of the loop. */
	readonly loop: number;
	/** The point; `null` when the stretch it was picked up along has no points. */
	readonly point: EdgePoint | null;
}

/** A seam, its two stretches' points matched up. */
export interface MatchedSeam {
	/** The seam's index in the pattern's `finishing`. */
	readonly index: number;
	/** The slug of the yarn it is sewn with. */
	readonly yarn: string;
	/** How it is sewn. */
	readonly method: SeamMethod;
	/** How far in from each edge it is sewn: stitches on a side edge, rows on a cast-on or bound-off edge. */
	readonly inset: number;
	/** The two edge stretches it joins. */
	readonly stretches: readonly [EdgeStretch, EdgeStretch];
	/** The points along each stretch, in the stretch's direction. */
	readonly points: readonly [readonly EdgePoint[], readonly EdgePoint[]];
	/** Points matched evenly from the start of each stretch, a pair for each point of the longer. */
	readonly pairs: readonly (readonly [EdgePoint, EdgePoint])[];
}

/** Where a fabric's pieces can be joined, and how they are. */
export interface Joins {
	/** Each piece's edges, by the piece's index in the fabric's pieces. */
	readonly edges: readonly Edges[];
	/** Every loop picked up along an edge, in the order made. */
	readonly pickUps: readonly PickedUpLoop[];
	/** Every seam, in the pattern's order. */
	readonly seams: readonly MatchedSeam[];
	/** Problems found with the edges, in the order found. */
	readonly issues: readonly ResolveIssue[];
}
