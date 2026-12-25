import type {
	EdgeName,
	EdgeStretch,
	SegmentType,
	Side,
} from "../../model/schema/types.ts";

// The resolved model: what a pattern makes, in one size, as the needles were
// run. It is the shared input of every view (chart, 3D, instructions).
//
// Positions: `x` runs across the fabric's right side, left to right, in stitch
// widths; `level` counts rows up the fabric. Rows worked side by side (after a
// split) share a level.

/** Something a new loop was made from. */
type Parent =
	| {
			/** An existing loop, worked through (or, with `passedOver`, passed over it). */
			readonly kind: "loop";
			readonly loop: Loop;
			/** Worked through its back leg relative to its mount, which twists it. */
			readonly twisted: boolean;
			readonly passedOver: boolean;
	  }
	| {
			/** The running strand between two loops, lifted onto the needle. */
			readonly kind: "strand";
			readonly between: readonly [Loop | undefined, Loop | undefined];
			readonly mount: Mount;
	  }
	| {
			/** A loop of the tail yarn held on the thumb (long tail cast on). */
			readonly kind: "thumb";
	  }
	| {
			/** A point on an earlier piece's edge, picked up through. */
			readonly kind: "edge";
			readonly point: EdgePoint;
	  };

/** A piece's edges, derived from its rows. */
type Edges = Readonly<Record<EdgeName, readonly EdgePoint[]>>;

/** One segment's share of a piece. */
interface SegmentSummary {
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
	readonly piece: number;
	readonly edge: EdgeName;
	/** The row the point belongs to, as a pattern-wide row index. */
	readonly row: number;
	/** A row's end, a loop made by casting on or picking up, or a loop bound off. */
	readonly kind: "row-end" | "stitch" | "bound";
	readonly x: number;
	readonly y: number;
	/** The loop at the point; row ends have none. */
	readonly loop: Loop | undefined;
}

/** One loop of yarn, and how it connects to the loops around it. */
export interface Loop {
	/** Index in `ResolvedPattern.loops`. */
	readonly id: number;
	readonly kind: LoopKind;
	/** The direction the loop was pulled through its parents: knit pulls toward the knitter. */
	readonly pull: "front" | "back" | undefined;
	readonly yarn: string | undefined;
	/** The slug of the operation that made it. */
	readonly operation: string;
	readonly piece: number;
	/** The row that made it, as a pattern-wide row index. */
	readonly row: number;
	/** What it was made from, front to back as the knitter saw them. */
	readonly parents: readonly Parent[];
	/** The loops later made through it. */
	readonly children: readonly Loop[];
	readonly x: number;
	readonly level: number;
	/** Passed over by another loop, which binds it off. */
	readonly bound: boolean;
	/** Fastened off: the yarn's tail drawn through it. */
	readonly fastened: boolean;
	/** The row in which it was bound or fastened off. */
	readonly closedInRow: number | undefined;
}

/** A yarn strand left across a slipped loop, on one face. */
export interface Slip {
	readonly yarn: string | undefined;
	readonly held: "front" | "back";
	readonly operation: string;
}

/** Something that happened in a row, in the order it was worked. */
export type RowEvent =
	| {
			readonly kind: "operation";
			readonly operation: string;
			readonly yarn: string | undefined;
			readonly created: readonly Loop[];
	  }
	| { readonly kind: "slip"; readonly loop: Loop; readonly slip: Slip }
	| {
			readonly kind: "catch";
			readonly yarn: string;
			/** How many loops the row had made when the yarn was caught. */
			readonly at: number;
	  }
	| {
			readonly kind: "pick-up";
			readonly stretch: EdgeStretch;
			readonly points: readonly EdgePoint[];
			readonly loops: readonly Loop[];
	  };

/** One row as worked. */
export interface ResolvedRow {
	/** Index in `ResolvedPattern.rows`. */
	readonly index: number;
	readonly piece: number;
	/** Index of its segment in the piece. */
	readonly segment: number;
	readonly segmentType: SegmentType;
	readonly side: Side;
	readonly short: boolean;
	/** Its number among the piece's pattern rows; cast on, pick up and bind off rows have none. */
	readonly number: number | undefined;
	readonly level: number;
	/** Loops made in this row, in the order made. */
	readonly created: readonly Loop[];
	/** Loops from earlier rows that this row worked. */
	readonly consumed: readonly Loop[];
	/** Loops moved to a holder in this row. */
	readonly held: readonly Loop[];
	/** Live loops on the needle after the row, in right-side order (left to right). */
	readonly needle: readonly Loop[];
	/** The loops the row shows, left to right: the needle, or for a row that leaves nothing live, the loops it made. */
	readonly rightSideOrder: readonly Loop[];
	/** Ring markers after the row, each as the number of needle loops to its left. */
	readonly markers: readonly number[];
	/** Loops slipped with a yarn held across them. */
	readonly slips: ReadonlyMap<Loop, Slip>;
	readonly events: readonly RowEvent[];
}

export interface ResolvedPiece {
	readonly index: number;
	readonly slug: string;
	readonly label: string | undefined;
	readonly firstRow: Side;
	readonly rows: readonly ResolvedRow[];
	/** Pattern rows in the piece. */
	readonly patternRows: number;
	readonly segments: readonly SegmentSummary[];
	/** Removable markers, by slug, and the loop each is clipped into. */
	readonly markers: ReadonlyMap<string, Loop>;
	readonly edges: Edges;
}

export interface ResolvedSeam {
	/** Index in the pattern's `finishing`. */
	readonly index: number;
	readonly yarn: string;
	readonly method: string;
	readonly stretches: readonly [EdgeStretch, EdgeStretch];
	readonly points: readonly [readonly EdgePoint[], readonly EdgePoint[]];
	/** Points matched evenly from the start of each stretch. */
	readonly pairs: readonly (readonly [EdgePoint, EdgePoint])[];
}

/** A pattern resolved in one size. */
export interface ResolvedPattern {
	/** The size resolved, or undefined for a pattern without sizes. */
	readonly size: string | undefined;
	readonly pieces: readonly ResolvedPiece[];
	readonly rows: readonly ResolvedRow[];
	readonly loops: readonly Loop[];
	readonly seams: readonly ResolvedSeam[];
}
