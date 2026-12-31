// The hand motions stitches are made of. They are how the pipeline simulates
// a stitch on the needles, not part of the file format: a pattern names
// stitches, and the steps that work them look up their motions.

/** A face of the fabric as the knitter sees it, or a leg of a loop. */
type Face = "front" | "back";

/** Which leg of a loop sits in front of the needle. */
export type Mount = "right" | "left";

/** One hand motion inside a stitch. */
export type Motion =
	| {
			/** Knit or purl loops from the left needle together into one. */
			readonly do: "knit" | "purl";
			readonly loops: number;
			/** The leg of the loops the needle goes through. */
			readonly through: Face;
	  }
	| {
			/** Move a loop from the left needle to the right without working it. */
			readonly do: "slip";
			readonly as: "knitwise" | "purlwise";
			/**
			 * The face a strand is carried across the slipped loop on; `null` when
			 * no strand is left across it.
			 */
			readonly yarnHeld: Face | null;
	  }
	| {
			/** Move loops from the right needle back to the left. */
			readonly do: "returnToLeft";
			readonly loops: number;
	  }
	| {
			/** Lift the strand between two stitches onto the left needle. */
			readonly do: "liftStrand";
			/** The side the needle lifts it from. */
			readonly from: Face;
	  }
	| {
			/** Form a loop of the tail around the thumb, as a long-tail cast on does. */
			readonly do: "formLoop";
			readonly yarn: "tail";
			readonly on: "thumb";
	  }
	| {
			/** Knit the working yarn through the loop formLoop holds. */
			readonly do: "knitHeld";
			readonly yarn: "working";
	  }
	| {
			readonly do:
				| "yarnOver"
				| "slipKnot"
				| "passOver"
				| "cutYarn"
				| "pullThrough"
				| "pickUp";
	  };

/** The motions that make a loop. */
export type Making = Extract<
	Motion["do"],
	"knit" | "purl" | "slipKnot" | "knitHeld" | "pickUp" | "yarnOver"
>;
