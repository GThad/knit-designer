import type { Mount } from "./motions.ts";

// What the needles hold, and what a motion does on them. They are generic in
// what a loop is: expanding a pattern only counts loops, and knitting it
// makes them, but both move them the same way.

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
