import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expand, type ResolveIssue } from "../../../../src/index.ts";
import { WORKABLE_PATTERNS } from "../../data/arbitraries/workable.ts";
import { BROKEN_ROWS, withPieceOf } from "../../data/broken-rows.ts";

/** What each rule expanding checks reports. */
const MESSAGES = {
	"needles/too-few-stitches":
		"A stitch works more stitches than the left needle has before its next marker.",
	"repeats/never-stops":
		"A repeat doesn't come any closer to where it stops, so it would never stop.",
	"repeats/past-stop":
		"A repeat goes past where it stops, so it never stops there exactly.",
	"markers/missing":
		"A marker is slipped, removed or worked toward where it isn't on the left needle.",
} as const;

describe("expand", () => {
	// One property for each way a row can't be worked, each in a piece added
	// to a workable pattern, so its other pieces show expanding carries on.
	describe.each([
		[
			"knits past the end of the needle",
			BROKEN_ROWS.knitPastTheEnd,
			"needles/too-few-stitches",
		],
		[
			"decreases past the end of the needle",
			BROKEN_ROWS.decreasePastTheEnd,
			"needles/too-few-stitches",
		],
		[
			"slips past the end of the needle",
			BROKEN_ROWS.slipPastTheEnd,
			"needles/too-few-stitches",
		],
		[
			"knits into a marker",
			BROKEN_ROWS.knitIntoMarker,
			"needles/too-few-stitches",
		],
		[
			"slips a marker as a stitch",
			BROKEN_ROWS.slipIntoMarker,
			"needles/too-few-stitches",
		],
		[
			"binds off with no stitch to pass over",
			BROKEN_ROWS.bindOffFirst,
			"needles/too-few-stitches",
		],
		[
			"fastens off with nothing on the right needle",
			BROKEN_ROWS.fastenOffBare,
			"needles/too-few-stitches",
		],
		[
			"holds more stitches than the needle has",
			BROKEN_ROWS.holdMoreThanThere,
			"needles/too-few-stitches",
		],
		[
			"increases until a number of stitches remain",
			BROKEN_ROWS.increaseUntilRemaining,
			"repeats/never-stops",
		],
		[
			"increases until a marker",
			BROKEN_ROWS.increaseUntilMarker,
			"repeats/never-stops",
		],
		[
			"repeats rows that keep their stitches until a number of stitches",
			BROKEN_ROWS.keepStitchesUntilStitches,
			"repeats/never-stops",
		],
		[
			"decreases past the stitches meant to remain",
			BROKEN_ROWS.decreasePastRemaining,
			"repeats/past-stop",
		],
		[
			"decreases past the stitches meant to be left before a marker",
			BROKEN_ROWS.decreasePastMarker,
			"repeats/past-stop",
		],
		[
			"repeats rows that increase past a number of stitches",
			BROKEN_ROWS.increasePastStitches,
			"repeats/past-stop",
		],
		[
			"slips a marker that isn't there",
			BROKEN_ROWS.slipMissingMarker,
			"markers/missing",
		],
		[
			"removes a marker that isn't there",
			BROKEN_ROWS.removeMissingMarker,
			"markers/missing",
		],
		[
			"repeats until a marker that isn't there",
			BROKEN_ROWS.repeatUntilMissingMarker,
			"markers/missing",
		],
		[
			"holds stitches until a marker that isn't there",
			BROKEN_ROWS.holdUntilMissingMarker,
			"markers/missing",
		],
	] as const)("a pattern with a piece added whose row %s", (_, rows, rule) => {
		it.prop([WORKABLE_PATTERNS])(
			`reports ${rule} for the piece's segment, and expands the other pieces as before`,
			({ pattern }) => {
				const result = expand(withPieceOf(pattern, rows));

				expect({
					issues: result.issues,
					pieces: result.pieces.slice(0, -1),
				}).toEqual({
					issues: [
						{
							severity: "error",
							rule,
							message: MESSAGES[rule],
							piece: pattern.pieces.length,
							segment: 0,
						} satisfies ResolveIssue,
					],
					pieces: expand(pattern).pieces,
				});
			},
		);
	});

	describe.each([
		["slips", BROKEN_ROWS.slipMissingMarker],
		["removes", BROKEN_ROWS.removeMissingMarker],
	] as const)(
		"a pattern with a piece added that %s a marker that isn't there",
		(_, rows) => {
			it.prop([WORKABLE_PATTERNS])(
				"leaves it out of the row, and works the rest",
				({ pattern }) => {
					const result = expand(withPieceOf(pattern, rows));

					expect(
						result.pieces
							.at(-1)
							?.segments.map((segment) =>
								segment.rows.map(({ operations }) => operations.length),
							),
					).toEqual([[3, 0]]);
				},
			);
		},
	);

	describe("a pattern with a piece added that breaks the same rule in two of its segments", () => {
		it.prop([WORKABLE_PATTERNS])(
			"reports it for each segment",
			({ pattern }) => {
				const rows = BROKEN_ROWS.slipMissingMarker;

				const result = expand(withPieceOf(pattern, rows, rows));

				expect(
					result.issues.map(({ rule, segment }) => ({ rule, segment })),
				).toEqual([
					{ rule: "markers/missing", segment: 0 },
					{ rule: "markers/missing", segment: 1 },
				]);
			},
		);
	});

	describe("a pattern with a piece added that breaks the same rule in two rows", () => {
		it.prop([WORKABLE_PATTERNS])(
			"reports it once for the segment",
			({ pattern }) => {
				const rows = [
					...BROKEN_ROWS.slipMissingMarker,
					...BROKEN_ROWS.slipMissingMarker,
				];

				const result = expand(withPieceOf(pattern, rows));

				expect(result.issues.map(({ rule }) => rule)).toEqual([
					"markers/missing",
				]);
			},
		);
	});
});
