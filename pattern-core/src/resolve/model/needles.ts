import type { Side } from "../../model/schema/types.ts";
import type { Mount } from "./motions.ts";
import type { Stack } from "./stack.ts";

// The two needles and what they hold. They are generic in what a loop is:
// expanding a pattern only counts loops, and knitting it makes them, but both
// move them the same way. Needles never change: each motion makes new ones.

/** A ring marker on a needle, between two loops. */
interface RingMarker {
	readonly kind: "marker";
	/** The marker's slug. */
	readonly slug: string;
}

/** The running strand between two loops, lifted onto the left needle. */
interface Strand<Loop> {
	readonly kind: "strand";
	/** The loops at either end of the strand; `undefined` past the end of the row. */
	readonly between: readonly [Loop | undefined, Loop | undefined];
	/** How the strand sits on the needle, decided by the side it was lifted from. */
	readonly mount: Mount;
}

/** A stitch holder, keeping loops off the needles until they're resumed. */
interface Holder<Loop> {
	/** The held loops, the last taken at the top. */
	readonly loops: Stack<Loop>;
	/** The side of the row they were last held from. */
	readonly side: Side;
}

/** A loop on a needle. */
export interface OnNeedle<Loop> {
	readonly kind: "loop";
	/** The loop. */
	readonly loop: Loop;
}

/** What a needle holds. */
export type NeedleItem<Loop> = OnNeedle<Loop> | RingMarker | Strand<Loop>;

/** What a stitch can work: a loop, or a lifted strand. */
export type Workable<Loop> = OnNeedle<Loop> | Strand<Loop>;

/** The two needles and the stitch holders, as they are between motions. */
export interface Needles<Loop> {
	/** The needle the next stitch is worked from, its tip at the top. */
	readonly left: Stack<NeedleItem<Loop>>;
	/** The needle new stitches go onto, its tip at the top. */
	readonly right: Stack<NeedleItem<Loop>>;
	/** The stitch holders in use, by slug. */
	readonly holders: ReadonlyMap<string, Holder<Loop>>;
	/** The last loop taken from the left needle in this row: the left end of the running strand. */
	readonly lastTaken: Loop | undefined;
}

/** Needles after a motion or operation, and what it gave back. */
export interface Moved<Loop, Result> {
	/** The needles afterwards. */
	readonly needles: Needles<Loop>;
	/** What the motion or operation gave back. */
	readonly result: Result;
}

/** What one motion did on the needles. */
export type Movement<Loop> =
	| {
			/** Knit or purl: worked loops or strands from the left needle into a new loop. */
			readonly do: "work";
			/** What was worked, in the order taken from the left needle. */
			readonly worked: readonly Workable<Loop>[];
			/** The new loop, now at the right needle's tip. */
			readonly made: Loop;
			/** The left needle had fewer loops than the motion works, before its next marker. */
			readonly short: boolean;
	  }
	| {
			/** Slipped a loop from the left needle to the right. */
			readonly do: "slip";
			/** The loop; `undefined` when the left needle had no loop at its tip. */
			readonly loop: Loop | undefined;
			/** The left needle had no loop at its tip. */
			readonly short: boolean;
	  }
	| {
			/** Made a loop from nothing on the needles, at the right needle's tip. */
			readonly do: "make";
			/** The new loop. */
			readonly made: Loop;
	  }
	| {
			/** Passed the loop behind the right needle's tip over the tip, taking it off. */
			readonly do: "pass";
			/** The loop passed over; `undefined` when there was none. */
			readonly passed: Loop | undefined;
			/** The loop it was passed over. */
			readonly over: Loop | undefined;
			/** There was no loop to pass over. */
			readonly short: boolean;
	  }
	| {
			/** Took the right needle's tip off, the yarn's tail drawn through it. */
			readonly do: "fasten";
			/** The loop fastened off; `undefined` when there was none. */
			readonly loop: Loop | undefined;
			/** There was no loop to fasten off. */
			readonly short: boolean;
	  }
	| {
			/** Moved loops between the needles, lifted a strand, or did nothing to the needles. */
			readonly do: "other";
	  };
