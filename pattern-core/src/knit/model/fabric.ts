import type {
	EdgeStretch,
	SegmentType,
	Side,
} from "../../file/model/schema/types.ts";
import type { Stitch } from "../../file/model/stitches.ts";
import type { Mount } from "../../needles/model/motions.ts";

// The fabric: what a pattern makes, as a graph of loops and the connections
// between them, whatever made it. It says nothing about how the fabric was
// worked (needles, the knitter's hands) or where loops sit when drawn:
// knitting it records the first in a trace, and laying it out works out the
// second.
//
// Everything is in flat lists, and refers to everything else by its index in
// them: a loop's `id` is its index in `Fabric.loops`.

/** How a loop was made. */
export type LoopKind =
	"stitch" | "slip-knot" | "long-tail" | "pick-up" | "yarn-over";

/** The face a loop shows on the fabric's right side: a knit V, or a purl bump. */
export type Face = "knit" | "purl";

/** One loop of yarn. */
export interface Loop {
	/** The loop's index in {@link Fabric.loops}, in the order loops were made. */
	readonly id: number;
	/** How the loop was made. */
	readonly kind: LoopKind;
	/** The stitch that made it. */
	readonly stitch: Stitch;
	/** The slug of its yarn. */
	readonly yarn: string;
	/** The index of its piece in {@link Fabric.pieces}. */
	readonly piece: number;
	/** The index of the row that made it in {@link Fabric.rows}. */
	readonly row: number;
}

/** Something a loop was pulled through. */
export type Through =
	| {
			/** An earlier loop. */
			readonly kind: "loop";
			/** The loop's id. */
			readonly loop: number;
			/** Pulled through the loop's back leg, relative to how it sat, which twists it. */
			readonly twisted: boolean;
	  }
	| {
			/** The running strand between two loops, lifted. */
			readonly kind: "strand";
			/** The ids of the loops at either end of the strand; `null` past the end of the row. */
			readonly between: readonly [number | null, number | null];
			/** Which leg of the strand sat in front, which decides which way it twists. */
			readonly mount: Mount;
	  }
	| {
			/** A loop of the yarn's tail, as a long-tail cast on makes along the edge. */
			readonly kind: "tail";
	  }
	| {
			/** A point on an earlier piece's edge, picked up through. */
			readonly kind: "edge";
			/** The stretch of edge the loop was picked up along. */
			readonly stretch: EdgeStretch;
			/** Which of the stitches picked up along the stretch it is, from 0. */
			readonly stitch: number;
			/** How many stitches were picked up along the stretch. */
			readonly stitches: number;
	  };

/** How two parts of the fabric are joined. */
export type Connection =
	| {
			/** A loop was pulled through what's below it: the loops it is worked into. */
			readonly kind: "pulled-through";
			/** The id of the loop pulled through. */
			readonly loop: number;
			/** The face it shows on the right side. */
			readonly face: Face;
			/** What it was pulled through, front to back as seen from the right side. */
			readonly through: readonly Through[];
	  }
	| {
			/** A loop was passed over another and off the needle, which closes it. */
			readonly kind: "passed-over";
			/** The id of the loop passed over. */
			readonly loop: number;
			/** The id of the loop it was passed over. */
			readonly over: number;
	  }
	| {
			/** The yarn's tail was drawn through a loop, which closes it. */
			readonly kind: "fastened";
			/** The id of the loop. */
			readonly loop: number;
			/** The index of the row it was fastened off in. */
			readonly row: number;
	  }
	| {
			/** A loop was carried through a row without being worked, a strand of yarn left across it. */
			readonly kind: "slipped";
			/** The id of the loop. */
			readonly loop: number;
			/** The index of the row it was carried through. */
			readonly row: number;
			/** The slug of the yarn left across it. */
			readonly yarn: string;
			/** The side of the fabric the strand lies on. */
			readonly side: Side;
	  };

/** A removable marker, clipped into a loop. */
export interface Clip {
	/** The marker's slug. */
	readonly slug: string;
	/** The id of the loop it's clipped into. */
	readonly loop: number;
}

/** One row of the fabric: one pass of the yarn across it. */
export interface FabricRow {
	/** The row's index in {@link Fabric.rows}, in the order worked. */
	readonly index: number;
	/** The index of its piece in {@link Fabric.pieces}. */
	readonly piece: number;
	/** The index of its segment in the piece. */
	readonly segment: number;
	/** The kind of its segment. */
	readonly segmentType: SegmentType;
	/** Its number among the piece's pattern rows, from 1; `null` for cast on, pick up and bind off rows. */
	readonly number: number | null;
	/** The side of the fabric the yarn was worked from. */
	readonly side: Side;
	/** Turned before the end: a short row, which doesn't reach its ending edge. */
	readonly short: boolean;
	/** The ids of the loops made in the row, in the order made. */
	readonly loops: readonly number[];
	/**
	 * The ids of the loops the row shows on the right side, left to right: the
	 * live loops after it, slipped and waiting loops from earlier rows
	 * included, or for a row that leaves none live, the loops it made.
	 */
	readonly rightSideOrder: readonly number[];
}

/** One piece of the fabric. */
export interface FabricPiece {
	/** The piece's index in {@link Fabric.pieces}, in the pattern's order. */
	readonly index: number;
	/** The piece's slug. */
	readonly slug: string;
	/** The piece's name; empty when it has none. */
	readonly label: string;
	/** The side the piece's first pattern row is worked on. */
	readonly firstRow: Side;
	/** The indexes of its rows in {@link Fabric.rows}, in the order worked. */
	readonly rows: readonly number[];
	/** Its removable markers, in the order clipped. */
	readonly clips: readonly Clip[];
}

/** What a pattern makes in one size: every loop, and how loops are joined. */
export interface Fabric {
	/** Every piece, in the pattern's order. */
	readonly pieces: readonly FabricPiece[];
	/** Every row of every piece, in the order worked. */
	readonly rows: readonly FabricRow[];
	/** Every loop, in the order made. */
	readonly loops: readonly Loop[];
	/** Every connection, in the order made. */
	readonly connections: readonly Connection[];
}
