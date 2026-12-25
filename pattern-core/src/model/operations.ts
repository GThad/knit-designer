/**
 * The operations a pattern can work, by slug: every stitch, cast on and bind
 * off move the library knows.
 *
 * @remarks
 * The set is fixed: a pattern can only name these, and a new one comes with a
 * new release of the library. Slugs follow the Craft Yarn Council's knitting
 * abbreviations in lowercase (`k2tog`, `m1l`), joined with `-` where an
 * operation combines them (`sl1p-wyib`). An operation the Council has no
 * abbreviation for is spelled out (`fasten-off`). Every operation is worked
 * in a yarn: moves of the needles alone, such as passing a stitch over, are
 * part of the operation they finish.
 */
export const OPERATIONS = [
	// Knit and purl one stitch.
	"k",
	"p",
	// Decreases: knit two together (right-leaning) and slip, slip, knit
	// (left-leaning).
	"k2tog",
	"ssk",
	// Increases: make one left and make one right, from the strand between
	// stitches.
	"m1l",
	"m1r",
	// Slip one purlwise with the yarn in back, or in front.
	"sl1p-wyib",
	"sl1p-wyif",
	// German short rows: slip one purlwise with the yarn in front, then take
	// the yarn over the needle, so the stitch's two legs sit on the needle.
	"double-stitch",
	// Casting on: the slip knot that starts it, then long-tail cast on
	// stitches.
	"slip-knot",
	"long-tail-cast-on",
	// Pick up and knit a stitch from a piece's edge.
	"pick-up-and-knit",
	// Binding off one stitch knitwise or purlwise: knit or purl it, then pass
	// the stitch before it over it. After the last, cut the yarn and pull it
	// through the last loop to fasten off.
	"bo-kwise",
	"bo-pwise",
	"fasten-off",
] as const;

/** The slug of one of the {@link OPERATIONS}. */
export type Operation = (typeof OPERATIONS)[number];
