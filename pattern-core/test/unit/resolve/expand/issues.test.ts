import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { type ExpandResult, expand } from "../../../../src/index.ts";
import { SIZED_PATTERNS } from "../../data/arbitraries/sized-patterns.ts";
import { BROKEN_ROWS, withPieceOf } from "../../data/broken-rows.ts";

/** What expand returns for a pattern it can't expand. */
const INVALID = {
	ok: false,
	issues: [
		{
			rule: "expansion/invalid",
			message: "A row of the pattern can't be worked.",
			path: "",
		},
	],
} as const satisfies ExpandResult;

describe("expand", () => {
	// One property for each way a row can't be worked, each in a piece added
	// to any pattern.
	describe.each([
		["knits past the end of the needle", BROKEN_ROWS.knitPastTheEnd],
		["decreases past the end of the needle", BROKEN_ROWS.decreasePastTheEnd],
		["slips past the end of the needle", BROKEN_ROWS.slipPastTheEnd],
		["knits into a marker", BROKEN_ROWS.knitIntoMarker],
		["slips a marker as a stitch", BROKEN_ROWS.slipIntoMarker],
		["binds off with no stitch to pass over", BROKEN_ROWS.bindOffFirst],
		["fastens off with nothing on the right needle", BROKEN_ROWS.fastenOffBare],
		["holds more stitches than the needle has", BROKEN_ROWS.holdMoreThanThere],
		[
			"increases until a number of stitches remain",
			BROKEN_ROWS.increaseUntilRemaining,
		],
		["increases until a marker", BROKEN_ROWS.increaseUntilMarker],
		[
			"repeats rows that keep their stitches until a number of stitches",
			BROKEN_ROWS.keepStitchesUntilStitches,
		],
		[
			"decreases past the stitches meant to remain",
			BROKEN_ROWS.decreasePastRemaining,
		],
		[
			"decreases past the stitches meant to be left before a marker",
			BROKEN_ROWS.decreasePastMarker,
		],
		[
			"repeats rows that increase past a number of stitches",
			BROKEN_ROWS.increasePastStitches,
		],
		["slips a marker that isn't there", BROKEN_ROWS.slipMissingMarker],
		["removes a marker that isn't there", BROKEN_ROWS.removeMissingMarker],
		[
			"repeats until a marker that isn't there",
			BROKEN_ROWS.repeatUntilMissingMarker,
		],
		[
			"holds stitches until a marker that isn't there",
			BROKEN_ROWS.holdUntilMissingMarker,
		],
	] as const)("a pattern with a piece added whose row %s", (_, rows) => {
		it.prop([SIZED_PATTERNS])(
			"reports that a row can't be worked, for the whole pattern",
			(pattern) => {
				const result = expand(withPieceOf(pattern, rows));

				expect(result).toEqual(INVALID);
			},
		);
	});
});
