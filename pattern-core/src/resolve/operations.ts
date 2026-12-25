import type { Operation } from "../model/operations.ts";
import type { Motion } from "./model/motions.ts";

const SLIP_KNITWISE: Motion = { do: "slip", as: "knitwise", yarnHeld: null };

/** The motions each operation is made of, in the order they are worked. */
export const MOTIONS: { readonly [Slug in Operation]: readonly Motion[] } = {
	k: [{ do: "knit", loops: 1, through: "front" }],
	p: [{ do: "purl", loops: 1, through: "front" }],
	k2tog: [{ do: "knit", loops: 2, through: "front" }],
	ssk: [
		SLIP_KNITWISE,
		SLIP_KNITWISE,
		{ do: "returnToLeft", loops: 2 },
		{ do: "knit", loops: 2, through: "back" },
	],
	m1l: [
		{ do: "liftStrand", from: "front" },
		{ do: "knit", loops: 1, through: "back" },
	],
	m1r: [
		{ do: "liftStrand", from: "back" },
		{ do: "knit", loops: 1, through: "front" },
	],
	"sl1p-wyib": [{ do: "slip", as: "purlwise", yarnHeld: "back" }],
	"sl1p-wyif": [{ do: "slip", as: "purlwise", yarnHeld: "front" }],
	"double-stitch": [
		{ do: "slip", as: "purlwise", yarnHeld: "front" },
		{ do: "yarnOver" },
	],
	"slip-knot": [{ do: "slipKnot" }],
	"long-tail-cast-on": [
		{ do: "formLoop", yarn: "tail", on: "thumb" },
		{ do: "knitHeld", yarn: "working" },
	],
	"pick-up-and-knit": [{ do: "pickUp" }],
	"bo-kwise": [{ do: "knit", loops: 1, through: "front" }, { do: "passOver" }],
	"bo-pwise": [{ do: "purl", loops: 1, through: "front" }, { do: "passOver" }],
	"fasten-off": [{ do: "cutYarn" }, { do: "pullThrough" }],
};
