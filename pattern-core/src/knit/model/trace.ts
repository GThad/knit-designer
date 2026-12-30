import type { EdgeStretch } from "../../file/model/schema/types.ts";
import type { Stitch } from "../../file/model/stitches.ts";
import type { Fabric } from "./fabric.ts";

// The trace: how knitting made a fabric, row by row, on two needles. Hand
// instructions and step-by-step views read it; views of the fabric itself
// read the fabric. Loops are referred to by id, as in the fabric.

/** Something that happened in a row, in the order worked. */
export type TraceEvent =
	| {
			/** A stitch was worked. */
			readonly kind: "stitch";
			/** The index of the operation that worked it in the row's expanded operations. */
			readonly operation: number;
			/** The stitch. */
			readonly stitch: Stitch;
			/** The slug of the yarn it was worked in. */
			readonly yarn: string;
			/** The ids of the loops it made. */
			readonly made: readonly number[];
	  }
	| {
			/** A loop was slipped with the yarn held across it. */
			readonly kind: "slip";
			/** The index of the operation that slipped it. */
			readonly operation: number;
			/** The id of the slipped loop. */
			readonly loop: number;
			/** The slug of the yarn held across it. */
			readonly yarn: string;
			/** The side the yarn was held on, as the knitter saw it. */
			readonly held: "front" | "back";
	  }
	| {
			/** A carried yarn was caught, trapping its float. */
			readonly kind: "catch";
			/** The index of the operation that caught it. */
			readonly operation: number;
			/** The caught yarn's slug. */
			readonly yarn: string;
			/** How many loops the row had made when the yarn was caught. */
			readonly at: number;
	  }
	| {
			/** Loops were picked up along an earlier piece's edge. */
			readonly kind: "pick-up";
			/** The index of the operation that picked them up. */
			readonly operation: number;
			/** The stretch of edge picked up along. */
			readonly stretch: EdgeStretch;
			/** The ids of the loops made, in the order made. */
			readonly loops: readonly number[];
	  };

/** How one row was worked. */
export interface TracedRow {
	/** The row's index among its segment's expanded rows, whose operations events point at. */
	readonly segmentRow: number;
	/** The ids of the loops from earlier rows that the row worked or slipped, in the order taken. */
	readonly consumed: readonly number[];
	/** The ids of the loops it moved to a holder, in the order moved. */
	readonly held: readonly number[];
	/** The ids of the live loops on the needle after it, in right-side order (left to right). */
	readonly needle: readonly number[];
	/** The ring markers on the needle after it, each as the number of its loops to the marker's left. */
	readonly markers: readonly number[];
	/** What happened in it, in the order worked. */
	readonly events: readonly TraceEvent[];
}

/** How a fabric was knit: each of its rows, as worked. */
export interface Trace {
	/** Each row of the fabric as worked, by the row's index in {@link Fabric.rows}. */
	readonly rows: readonly TracedRow[];
}

/** What knitting a pattern makes, and how it made it. */
export interface Knitted {
	/** The fabric. */
	readonly fabric: Fabric;
	/** How it was made. */
	readonly trace: Trace;
}
