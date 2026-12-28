import type {
	EdgeStretch,
	Side,
	WorkStitch,
} from "../../../model/schema/types.ts";
import type { Mount } from "../../model/motions.ts";
import type { Needles } from "../../model/needles.ts";
import type { Clip, Connection, FabricRow, Loop } from "./fabric.ts";
import type { TracedRow, TraceEvent } from "./trace.ts";

// The state knitting builds the fabric and trace in, as it works.

/** Everything knitting has made so far. */
export interface Knitting {
	/** The needles, holding loop ids. */
	readonly needles: Needles<number>;
	/** Every loop made so far. */
	readonly loops: Loop[];
	/** How each loop sits on the needle now, by id: slipping knitwise turns it. */
	readonly mounts: Mount[];
	/** Every connection made so far. */
	readonly connections: Connection[];
	/** Every row worked so far. */
	readonly rows: FabricRow[];
	/** How each row so far was worked. */
	readonly traced: TracedRow[];
}

/** The row being worked. */
export interface RowWork {
	readonly knitting: Knitting;
	/** The index of the row's piece. */
	readonly piece: number;
	/** The row's index. */
	readonly index: number;
	/** The side facing the knitter. */
	readonly side: Side;
	/** The piece's removable markers so far. */
	readonly clips: Clip[];
	/** The loops made so far, in order. */
	readonly made: number[];
	/** The loops from earlier rows worked so far, in order, each once. */
	readonly consumed: Set<number>;
	/** The loops moved to a holder so far. */
	readonly held: number[];
	/** What has happened so far. */
	readonly events: TraceEvent[];
}

/** The pick-up a stitch is part of. */
export interface PickUp {
	readonly stretch: EdgeStretch;
	/** Which stitch of the pick-up it is, from 0. */
	readonly stitch: number;
	/** How many stitches the pick-up makes. */
	readonly stitches: number;
}

/** One stitch being worked. */
export interface Step {
	readonly work: RowWork;
	/** The stitch and its yarn. */
	readonly entry: WorkStitch;
	/** The index of the operation that works it. */
	readonly operation: number;
	/** The pick-up it is part of, if any. */
	readonly pickUp: PickUp | undefined;
	/** The loops it has made so far. */
	readonly made: number[];
}
