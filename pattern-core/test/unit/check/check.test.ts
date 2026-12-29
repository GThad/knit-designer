import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { type CheckResult, check, type Pattern } from "../../../src/index.ts";
import type { Path } from "../data/arbitraries/modifiers.ts";
import { PATTERNS } from "../data/arbitraries/patterns.ts";
import { hasSegments, withPlacements } from "../data/arbitraries/placements.ts";
import {
	DEFINITION_LIST_PAIRS,
	earlierPlacementSlugCopies,
	earlierSegmentSlugCopies,
	earlierTopLevelSlugCopies,
	hasSlugCopies,
	otherPiecePlacementSlugCopies,
	otherPieceSegmentSlugCopies,
	otherScopeSlugCopiesOntoPlacements,
	PLACEMENT_PAIRS,
	topLevelSlugCopiesOntoSegments,
	UNIQUE_SLUG_PATTERNS,
	withSlugCopied,
} from "../data/arbitraries/slugs.ts";
import { EXAMPLE_FILE_PATTERNS } from "../data/example-files.ts";

/**
 * What check returns for a pattern with a slug taken twice, the later
 * definition's at `path`.
 */
function slugTakenTwiceAt(path: Path): CheckResult {
	return {
		ok: false,
		issues: [
			{
				rule: "slugs/duplicate",
				message: "Another definition already has this slug.",
				path: `/${path.join("/")}`,
			},
		],
	};
}

describe("check", () => {
	describe("a pattern whose slugs are each unique in their scope", () => {
		it.prop([UNIQUE_SLUG_PATTERNS], {
			examples: EXAMPLE_FILE_PATTERNS.map((pattern) => [pattern]),
			// Examples take the place of generated inputs, so they come on top of
			// the usual count (fast-check's default is 100).
			numRuns:
				(fc.readConfigureGlobal().numRuns ?? 100) +
				EXAMPLE_FILE_PATTERNS.length,
		})("passes it as it is, the example files first", (pattern) => {
			const result = check(pattern);

			expect(result).toEqual({ ok: true, pattern });
		});
	});

	// One property for each pair of the lists whose definitions share slugs,
	// so every pair is tried on every run.
	describe.each(DEFINITION_LIST_PAIRS)(
		"a pattern with a definition in %s whose slug one in %s, after it, has too",
		(earlier, later) => {
			const copies = earlierTopLevelSlugCopies(earlier, later);
			it.prop([
				UNIQUE_SLUG_PATTERNS.filter(hasSlugCopies(copies)).chain(
					withSlugCopied(copies),
				),
			])(
				"reports the slug taken twice, at the later definition",
				({ document, path }) => {
					const result = check(document as Pattern);

					expect(result).toEqual(slugTakenTwiceAt(path));
				},
			);
		},
	);

	describe("a pattern with two segments of one piece of the same slug", () => {
		it.prop([
			UNIQUE_SLUG_PATTERNS.filter(
				hasSlugCopies(earlierSegmentSlugCopies),
			).chain(withSlugCopied(earlierSegmentSlugCopies)),
		])(
			"reports the slug taken twice, at the later segment",
			({ document, path }) => {
				const result = check(document as Pattern);

				expect(result).toEqual(slugTakenTwiceAt(path));
			},
		);
	});

	// One property for each pair of the kinds of definition a piece's rows
	// place, in either order. Few generated pieces place two given kinds, so
	// each pattern has the two added to one piece, anywhere in its rows.
	describe.each(PLACEMENT_PAIRS)(
		'a pattern placing a "%s" whose slug a "%s" placed after it in the same piece has too',
		(earlier, later) => {
			const copies = earlierPlacementSlugCopies(earlier, later);
			it.prop([
				UNIQUE_SLUG_PATTERNS.filter(hasSegments)
					.chain(withPlacements([earlier, later]))
					.filter(hasSlugCopies(copies))
					.chain(withSlugCopied(copies)),
			])(
				"reports the slug taken twice, at the later one",
				({ document, path }) => {
					const result = check(document as Pattern);

					expect(result).toEqual(slugTakenTwiceAt(path));
				},
			);
		},
	);

	// Slugs in different scopes can be the same: those of segments and
	// placements in different pieces, and those of a piece's segments, its
	// placements and the pattern's definitions.
	describe.each([
		[
			"a segment of the same slug as a segment of another piece",
			UNIQUE_SLUG_PATTERNS.filter(
				hasSlugCopies(otherPieceSegmentSlugCopies),
			).chain(withSlugCopied(otherPieceSegmentSlugCopies)),
		],
		[
			"a segment of the same slug as the pattern or one of its definitions",
			UNIQUE_SLUG_PATTERNS.filter(
				hasSlugCopies(topLevelSlugCopiesOntoSegments),
			).chain(withSlugCopied(topLevelSlugCopiesOntoSegments)),
		],
		[
			"a ring marker, clip or stitch holder of the same slug as one placed in another piece",
			UNIQUE_SLUG_PATTERNS.filter(hasSegments)
				.chain(withPlacements(["pm"]))
				.filter(hasSlugCopies(otherPiecePlacementSlugCopies))
				.chain(withSlugCopied(otherPiecePlacementSlugCopies)),
		],
		[
			"a ring marker, clip or stitch holder of the same slug as the pattern, one of its definitions or a segment of its piece",
			UNIQUE_SLUG_PATTERNS.filter(hasSegments)
				.chain(withPlacements(["pm"]))
				.filter(hasSlugCopies(otherScopeSlugCopiesOntoPlacements))
				.chain(withSlugCopied(otherScopeSlugCopiesOntoPlacements)),
		],
	] as const)("a pattern with %s", (_, patterns) => {
		it.prop([patterns])("passes it as it is", ({ document }) => {
			const result = check(document as Pattern);

			expect(result).toEqual({ ok: true, pattern: document });
		});
	});

	describe("any pattern of the format's shape", () => {
		it.prop([PATTERNS])(
			"passes it as it is or reports one slug taken twice, without throwing",
			(pattern) => {
				const result = check(pattern);

				expect([
					{ ok: true, pattern },
					{
						ok: false,
						issues: [
							{
								rule: "slugs/duplicate",
								message: "Another definition already has this slug.",
								path: expect.any(String),
							},
						],
					},
				]).toContainEqual(result);
			},
		);
	});
});
