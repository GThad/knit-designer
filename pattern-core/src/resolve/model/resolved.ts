import type {
	EdgeName,
	EdgeStretch,
	SegmentType,
	Side,
} from "../../model/schema/types.ts";
import type { SeamMethod } from "../../model/seams.ts";
import type { Stitch } from "../../model/stitches.ts";
import type { ResolveIssue } from "./issue.ts";

// The resolved model: what a pattern makes, in one size, as the needles were
// run. It is the shared input of every view (chart, 3D, instructions).
//
// Positions: `x` runs across the fabric's right side, left to right, in stitch
// widths; `level` counts rows up the fabric. Rows worked side by side (after a
// split) share a level.

/** Something a new loop was made from. */
export type Parent =
	| {
			/** An existing loop, worked through, or passed over. */
			readonly kind: "loop";
			/** The loop. */
			readonly loop: Loop;
			/** Worked through its back leg relative to its mount, which twists it. */
			readonly twisted: boolean;
			/** Passed over the new loop rather than worked through, which binds it off. */
			readonly passedOver: boolean;
	  }
	| {
			/** The running strand between two loops, lifted onto the needle. */
			readonly kind: "strand";
			/** The loops at either end of the strand; `undefined` past the end of the row. */
			readonly between: readonly [Loop | undefined, Loop | undefined];
			/** How the strand sat on the needle when it was worked. */
			readonly mount: Mount;
	  }
	| {
			/** A loop of the tail yarn held on the thumb, as in a long tail cast on. */
			readonly kind: "thumb";
	  }
	| {
			/** A point on an earlier piece's edge, picked up through. */
			readonly kind: "edge";
			/** The point. */
			readonly point: EdgePoint;
	  };

/** A piece's edges, derived from its rows: each edge's points, in order along it. */
export type Edges = Readonly<Record<EdgeName, readonly EdgePoint[]>>;

/** One segment's share of a piece. */
export interface SegmentSummary {
	/** Pattern rows worked in the segment. */
	readonly rows: number;
	/** Live stitches at the end of the segment. */
	readonly stitches: number;
}

/** Which leg of a loop sits in front of the needle. */
export type Mount = "right" | "left";

/** How a loop was made. */
export type LoopKind =
	"stitch" | "slip-knot" | "long-tail" | "pick-up" | "yarn-over";

/** A point on a piece's edge, where seams and pick-ups attach. */
export interface EdgePoint {
	/** The index of the piece in {@link ResolvedPattern.pieces}. */
	readonly piece: number;
	/** The edge the point is on. */
	readonly edge: EdgeName;
	/** The row the point belongs to, as an index in {@link ResolvedPattern.rows}. */
	readonly row: number;
	/** A row's end, a loop made by casting on or picking up, or a loop bound off. */
	readonly kind: "row-end" | "stitch" | "bound";
	/** Where the point is across the fabric. */
	readonly x: number;
	/** Where the point is up the fabric, in levels. */
	readonly y: number;
	/** The loop at the point; row ends have none. */
	readonly loop: Loop | undefined;
}

/** One loop of yarn, and how it connects to the loops around it. */
export interface Loop {
	/** The loop's index in {@link ResolvedPattern.loops}. */
	readonly id: number;
	/** How the loop was made. */
	readonly kind: LoopKind;
	/** The direction the loop was pulled through its parents: knit pulls toward the knitter. */
	readonly pull: "front" | "back" | undefined;
	/** The slug of the loop's yarn. */
	readonly yarn: string;
	/** The stitch that made it. */
	readonly stitch: Stitch;
	/** The index of its piece in {@link ResolvedPattern.pieces}. */
	readonly piece: number;
	/** The row that made it, as an index in {@link ResolvedPattern.rows}. */
	readonly row: number;
	/** What it was made from, front to back as the knitter saw them. */
	readonly parents: readonly Parent[];
	/** The loops later made through it. */
	readonly children: readonly Loop[];
	/** Where it sits across the fabric. */
	readonly x: number;
	/** The level it sits at, up the fabric. */
	readonly level: number;
	/** Passed over by another loop, which binds it off. */
	readonly bound: boolean;
	/** Fastened off: the yarn's tail drawn through it. */
	readonly fastened: boolean;
	/** The row in which it was bound or fastened off; `undefined` while it is still open. */
	readonly closedInRow: number | undefined;
}

/** A yarn strand left across a slipped loop, on one face. */
export interface Slip {
	/** The slug of the yarn carried across. */
	readonly yarn: string;
	/** The face the strand lies on, as the knitter saw it. */
	readonly held: "front" | "back";
	/** The stitch that slipped the loop. */
	readonly stitch: Stitch;
}

/** Something that happened in a row, in the order it was worked. */
export type RowEvent =
	| {
			/** A stitch was worked. */
			readonly kind: "stitch";
			/** The stitch. */
			readonly stitch: Stitch;
			/** The slug of the yarn it was worked in. */
			readonly yarn: string;
			/** The loops it made. */
			readonly created: readonly Loop[];
	  }
	| {
			/** A loop was slipped with a yarn held across it. */
			readonly kind: "slip";
			/** The slipped loop. */
			readonly loop: Loop;
			/** The strand left across it. */
			readonly slip: Slip;
	  }
	| {
			/** A carried yarn was caught, trapping its float. */
			readonly kind: "catch";
			/** The caught yarn's slug. */
			readonly yarn: string;
			/** How many loops the row had made when the yarn was caught. */
			readonly at: number;
	  }
	| {
			/** Loops were picked up along an earlier piece's edge. */
			readonly kind: "pick-up";
			/** The stretch of edge picked up from. */
			readonly stretch: EdgeStretch;
			/** The stretch's edge points, which the loops are spread evenly over. */
			readonly points: readonly EdgePoint[];
			/** The loops made. */
			readonly loops: readonly Loop[];
	  };

/** One row as worked. */
export interface ResolvedRow {
	/** The row's index in {@link ResolvedPattern.rows}. */
	readonly index: number;
	/** The index of its piece in {@link ResolvedPattern.pieces}. */
	readonly piece: number;
	/** The index of its segment in the piece. */
	readonly segment: number;
	/** The kind of its segment. */
	readonly segmentType: SegmentType;
	/** The side of the fabric facing the knitter as the row is worked. */
	readonly side: Side;
	/** Turned before the end of the needle: a short row. */
	readonly short: boolean;
	/** Its number among the piece's pattern rows; cast on, pick up and bind off rows have none. */
	readonly number: number | undefined;
	/** The level it is worked at, up the fabric. */
	readonly level: number;
	/** Loops made in this row, in the order made. */
	readonly created: readonly Loop[];
	/** Loops from earlier rows that this row worked. */
	readonly consumed: readonly Loop[];
	/** Loops moved to a holder in this row. */
	readonly held: readonly Loop[];
	/** Live loops on the needle after the row, in right-side order (left to right). */
	readonly needle: readonly Loop[];
	/**
	 * The loops the row shows, left to right: the needle, or for a row that
	 * leaves nothing live, the loops it made.
	 */
	readonly rightSideOrder: readonly Loop[];
	/** Ring markers after the row, each as the number of needle loops to its left. */
	readonly markers: readonly number[];
	/** Loops slipped with a yarn held across them, and the strand across each. */
	readonly slips: ReadonlyMap<Loop, Slip>;
	/** What happened in the row, in the order it was worked. */
	readonly events: readonly RowEvent[];
}

/** One piece as worked. */
export interface ResolvedPiece {
	/** The piece's index in {@link ResolvedPattern.pieces}, which follows the pattern's order. */
	readonly index: number;
	/** The piece's slug. */
	readonly slug: string;
	/** The piece's label; empty when it has none. */
	readonly label: string;
	/** The side the piece's first pattern row is worked on. */
	readonly firstRow: Side;
	/** The piece's rows, in the order worked. */
	readonly rows: readonly ResolvedRow[];
	/** How many pattern rows the piece has. */
	readonly patternRows: number;
	/** Each segment's share of the piece, in order. */
	readonly segments: readonly SegmentSummary[];
	/** Removable markers, by slug, and the loop each is clipped into. */
	readonly markers: ReadonlyMap<string, Loop>;
	/** The piece's edges. */
	readonly edges: Edges;
}

/** One seam, matched point to point. */
export interface ResolvedSeam {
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
	/** Points matched evenly from the start of each stretch. */
	readonly pairs: readonly (readonly [EdgePoint, EdgePoint])[];
}

/** A pattern resolved in one size: everything it makes, as the needles were run. */
export interface ResolvedPattern {
	/** The size resolved, or `undefined` for a pattern without sizes. */
	readonly size: string | undefined;
	/** Every piece, in the pattern's order. */
	readonly pieces: readonly ResolvedPiece[];
	/** Every row of every piece, in the order worked. */
	readonly rows: readonly ResolvedRow[];
	/** Every loop, in the order made. */
	readonly loops: readonly Loop[];
	/** Every seam, in the pattern's order. */
	readonly seams: readonly ResolvedSeam[];
	/** Problems found while resolving, in the order found. */
	readonly issues: readonly ResolveIssue[];
}
