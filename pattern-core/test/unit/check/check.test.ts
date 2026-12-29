import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { REFERRED_KINDS } from "../../../src/check/model/references.ts";
import { type CheckResult, check, type Pattern } from "../../../src/index.ts";
import { PATTERNS } from "../data/arbitraries/patterns.ts";
import { withPlacements } from "../data/arbitraries/placements.ts";
import {
	PATTERNS_WITH_A_PER_SIZE_FOR_A_SIZE_THEY_LACK,
	PATTERNS_WITH_A_PER_SIZE_WITHOUT_A_SIZE,
	PATTERNS_WITH_A_SIZE_GIVING_AN_UNDEFINED_MEASUREMENT,
	PATTERNS_WITH_A_SIZE_WITHOUT_A_MEASUREMENT,
	RESOLVING_PATTERNS,
	withLoopOfFormulas,
	withUndefinedReference,
} from "../data/arbitraries/references.ts";
import {
	copiesAcross,
	copiesWithin,
	DEFINITION_LIST_PAIRS,
	hasSlugCopies,
	PLACEMENT_PAIRS,
	SCOPE_PAIRS,
	withSlugCopied,
} from "../data/arbitraries/slugs.ts";
import { EXAMPLE_FILE_PATTERNS } from "../data/example-files.ts";

/** What check returns for a pattern that breaks a rule. */
const BREAKS_A_RULE: CheckResult = {
	ok: false,
	issues: [
		{
			rule: "format/rules",
			message: "The pattern breaks a rule of the format.",
			path: "",
		},
	],
};

describe("check", () => {
	describe("a pattern whose slugs are each unique in their scope and whose references all lead somewhere", () => {
		it.prop([RESOLVING_PATTERNS], {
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
			const copies = copiesWithin(earlier, later);
			it.prop([
				RESOLVING_PATTERNS.filter(hasSlugCopies(copies)).chain(
					withSlugCopied(copies),
				),
			])("reports that it breaks a rule", ({ document }) => {
				const result = check(document as Pattern);

				expect(result).toEqual(BREAKS_A_RULE);
			});
		},
	);

	describe("a pattern with two segments of one piece of the same slug", () => {
		const copies = copiesWithin("segments", "segments");
		it.prop([
			RESOLVING_PATTERNS.filter(hasSlugCopies(copies)).chain(
				withSlugCopied(copies),
			),
		])("reports that it breaks a rule", ({ document }) => {
			const result = check(document as Pattern);

			expect(result).toEqual(BREAKS_A_RULE);
		});
	});

	// One property for each pair of the kinds of definition a piece's rows
	// place, in either order. Few generated pieces place two given kinds, so
	// each pattern has the two added to each piece, anywhere in its rows.
	describe.each(PLACEMENT_PAIRS)(
		'a pattern placing a "%s" whose slug a "%s" placed after it in the same piece has too',
		(earlier, later) => {
			const copies = copiesWithin(earlier, later);
			it.prop([
				RESOLVING_PATTERNS.chain(withPlacements([earlier, later]))
					.filter(hasSlugCopies(copies))
					.chain(withSlugCopied(copies)),
			])("reports that it breaks a rule", ({ document }) => {
				const result = check(document as Pattern);

				expect(result).toEqual(BREAKS_A_RULE);
			});
		},
	);

	// Slugs in different scopes can be the same. One property for each pair
	// of kinds of scope, so every pair is tried on every run; each pattern has
	// a ring marker added to each piece, for its placements' scope to have one.
	describe.each(SCOPE_PAIRS)(
		"a pattern with a slug from a scope of %s on a definition in another, of %s",
		(from, to) => {
			const copies = copiesAcross(from, to);
			it.prop([
				RESOLVING_PATTERNS.chain(withPlacements(["pm"]))
					.filter(hasSlugCopies(copies))
					.chain(withSlugCopied(copies)),
			])("passes it as it is", ({ document }) => {
				const result = check(document as Pattern);

				expect(result).toEqual({ ok: true, pattern: document });
			});
		},
	);

	// One property for each kind of definition, so each is tried on every run.
	describe.each(REFERRED_KINDS)(
		"a pattern with a reference to a %s it doesn't define",
		(kind) => {
			it.prop([withUndefinedReference(kind)])(
				"reports that it breaks a rule",
				(pattern) => {
					const result = check(pattern);

					expect(result).toEqual(BREAKS_A_RULE);
				},
			);
		},
	);

	// One property for each way a perSize or a size can leave out or add an
	// entry, and for each length of loop of formulas.
	describe.each([
		["a formula that refers to itself", withLoopOfFormulas(1)],
		["two formulas that refer to each other", withLoopOfFormulas(2)],
		[
			"a perSize without an entry for one of its sizes",
			PATTERNS_WITH_A_PER_SIZE_WITHOUT_A_SIZE,
		],
		[
			"a perSize with an entry for a size it doesn't have",
			PATTERNS_WITH_A_PER_SIZE_FOR_A_SIZE_THEY_LACK,
		],
		[
			"a size that doesn't give one of its measurements",
			PATTERNS_WITH_A_SIZE_WITHOUT_A_MEASUREMENT,
		],
		[
			"a size that gives a measurement it doesn't define",
			PATTERNS_WITH_A_SIZE_GIVING_AN_UNDEFINED_MEASUREMENT,
		],
	] as const)("a pattern with %s", (_, patterns) => {
		it.prop([patterns])("reports that it breaks a rule", (pattern) => {
			const result = check(pattern);

			expect(result).toEqual(BREAKS_A_RULE);
		});
	});

	describe("any pattern of the format's shape", () => {
		it.prop([PATTERNS])(
			"passes it as it is or reports that it breaks a rule, without throwing",
			(pattern) => {
				const result = check(pattern);

				expect([{ ok: true, pattern }, BREAKS_A_RULE]).toContainEqual(result);
			},
		);
	});
});
