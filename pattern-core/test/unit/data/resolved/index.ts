import { EDGE_DECREASES } from "./edge-decreases.ts";
import { EDGE_INCREASES } from "./edge-increases.ts";
import { GARTER_SEED } from "./garter-seed.ts";
import { GRADED_PANEL } from "./graded-panel.ts";
import { HEEL_STITCH } from "./heel-stitch.ts";
import { LONG_FLOATS } from "./long-floats.ts";
import { MARKERS } from "./markers.ts";
import { MOSAIC } from "./mosaic.ts";
import { NECK_SPLIT } from "./neck-split.ts";
import { PICKED_UP_BAND } from "./picked-up-band.ts";
import { RIB_HEM } from "./rib-hem.ts";
import { SEAMED_PANELS } from "./seamed-panels.ts";
import { SHORT_ROWS } from "./short-rows.ts";
import { SIZED_PANEL } from "./sized-panel.ts";
import { STOCKINETTE } from "./stockinette.ts";
import { STRANDED } from "./stranded.ts";
import { STRIPES } from "./stripes.ts";
import type { ResolvedSummary } from "./summary.ts";
import { VEST } from "./vest.ts";

// What resolving each example gives, by example. The values were first made
// by the reference engine: the simulator in docs/spec.html that the resolver
// was ported from (since deleted from docs/; git history keeps it). The
// layout digests were made again by the resolver when bind offs were folded
// into one stitch, after checking that the layout itself was unchanged.

/** What resolving each example gives, in each of its sizes, by example. */
export const RESOLVED: Readonly<Record<string, readonly ResolvedSummary[]>> = {
	"edge-decreases": EDGE_DECREASES,
	"edge-increases": EDGE_INCREASES,
	"garter-seed": GARTER_SEED,
	"graded-panel": GRADED_PANEL,
	"heel-stitch": HEEL_STITCH,
	"long-floats": LONG_FLOATS,
	markers: MARKERS,
	mosaic: MOSAIC,
	"neck-split": NECK_SPLIT,
	"picked-up-band": PICKED_UP_BAND,
	"rib-hem": RIB_HEM,
	"seamed-panels": SEAMED_PANELS,
	"short-rows": SHORT_ROWS,
	"sized-panel": SIZED_PANEL,
	stockinette: STOCKINETTE,
	stranded: STRANDED,
	stripes: STRIPES,
	vest: VEST,
};

export type { ResolvedSummary } from "./summary.ts";
