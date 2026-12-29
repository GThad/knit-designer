import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { REFERRED_KINDS } from "../../../src/check/model/references.ts";
import { type CheckResult, check, type Pattern } from "../../../src/index.ts";
import type { Path } from "../data/arbitraries/modifiers.ts";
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
	UNIQUE_SLUG_PATTERNS,
	withSlugCopied,
} from "../data/arbitraries/slugs.ts";
import { EXAMPLE_FILE_PATTERNS } from "../data/example-files.ts";
import { EMPTY_PATTERN, FORMULA } from "../data/values.ts";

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
				path: pointerTo(path),
			},
		],
	};
}

/** The path `path`, as a JSON Pointer; no key in a pattern has a `~` or `/`. */
function pointerTo(path: Path): string {
	return `/${path.join("/")}`;
}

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
		const copies = copiesWithin("segments", "segments");
		it.prop([
			UNIQUE_SLUG_PATTERNS.filter(hasSlugCopies(copies)).chain(
				withSlugCopied(copies),
			),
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
	// each pattern has the two added to each piece, anywhere in its rows.
	describe.each(PLACEMENT_PAIRS)(
		'a pattern placing a "%s" whose slug a "%s" placed after it in the same piece has too',
		(earlier, later) => {
			const copies = copiesWithin(earlier, later);
			it.prop([
				UNIQUE_SLUG_PATTERNS.chain(withPlacements([earlier, later]))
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

	// Slugs in different scopes can be the same. One property for each pair
	// of kinds of scope, so every pair is tried on every run; each pattern has
	// a ring marker added to each piece, for its placements' scope to have one.
	describe.each(SCOPE_PAIRS)(
		"a pattern with a slug from a scope of %s on a definition in another, of %s",
		(from, to) => {
			const copies = copiesAcross(from, to);
			it.prop([
				UNIQUE_SLUG_PATTERNS.chain(withPlacements(["pm"]))
					.filter(hasSlugCopies(copies))
					.chain(withSlugCopied(copies)),
			])("reports no slug taken twice", ({ document }) => {
				const result = check(document as Pattern);

				// A passed pattern has no issues. The copy can rename a definition
				// that's referred to, so the pattern can have issues of other rules.
				const { issues } = { issues: [], ...result };
				expect(issues.map(({ rule }) => rule)).not.toContain("slugs/duplicate");
			});
		},
	);

	// One property for each kind of definition, so each is tried on every run.
	describe.each(REFERRED_KINDS)(
		"a pattern with a reference to a %s it doesn't define",
		(kind) => {
			it.prop([withUndefinedReference(kind)])(
				"reports the reference, at its slug",
				({ pattern, path, slug }) => {
					const result = check(pattern);

					expect(result).toEqual({
						ok: false,
						issues: [
							{
								rule: "references/undefined",
								message: `The pattern defines no ${kind} "${slug}".`,
								path: pointerTo([...path, kind]),
							},
						],
					});
				},
			);
		},
	);

	describe("a pattern with a formula that refers to itself", () => {
		it.prop([withLoopOfFormulas(1)])(
			"reports the reference",
			({ pattern, slugs: [slug] }) => {
				const result = check(pattern);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "references/loop",
							message: `This makes the formula "${slug}" refer back to itself.`,
							path: `/formulas/${pattern.formulas.length - 1}/expression/formula`,
						},
					],
				});
			},
		);
	});

	describe("a pattern with two formulas that refer to each other", () => {
		it.prop([withLoopOfFormulas(2)])(
			"reports the later one's reference to the earlier, which closes the loop",
			({ pattern, slugs: [earlier] }) => {
				const result = check(pattern);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "references/loop",
							message: `This makes the formula "${earlier}" refer back to itself.`,
							path: `/formulas/${pattern.formulas.length - 1}/expression/formula`,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a perSize without an entry for one of its sizes", () => {
		it.prop([PATTERNS_WITH_A_PER_SIZE_WITHOUT_A_SIZE])(
			"reports the size missing, at the perSize",
			({ pattern, path, size }) => {
				const result = check(pattern);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "perSize/missing",
							message: `This perSize has no entry for the size "${size}".`,
							path: pointerTo([...path, "perSize"]),
						},
					],
				});
			},
		);
	});

	describe("a pattern with a perSize with an entry for a size it doesn't have", () => {
		it.prop([PATTERNS_WITH_A_PER_SIZE_FOR_A_SIZE_THEY_LACK])(
			"reports the entry",
			({ pattern, path, size }) => {
				const result = check(pattern);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "perSize/undefined",
							message: `The pattern has no size "${size}".`,
							path: pointerTo([...path, "perSize", size]),
						},
					],
				});
			},
		);
	});

	describe("a pattern with a size that doesn't give one of its measurements", () => {
		it.prop([PATTERNS_WITH_A_SIZE_WITHOUT_A_MEASUREMENT])(
			"reports the measurement missing, at the size's measurements",
			({ pattern, index, slug }) => {
				const result = check(pattern);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "measurements/missing",
							message: `This size doesn't give the measurement "${slug}".`,
							path: `/sizes/${index}/measurements`,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a size that gives a measurement it doesn't define", () => {
		it.prop([PATTERNS_WITH_A_SIZE_GIVING_AN_UNDEFINED_MEASUREMENT])(
			"reports the measurement",
			({ pattern, index, slug }) => {
				const result = check(pattern);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "measurements/undefined",
							message: `The pattern defines no measurement "${slug}".`,
							path: `/sizes/${index}/measurements/${slug}`,
						},
					],
				});
			},
		);
	});

	describe("a pattern with several references that lead nowhere", () => {
		it("reports each, in document order", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				sizes: [
					{
						slug: "s",
						label: "",
						measurements: { chest: { value: 90, unit: "cm" } },
					},
					{ slug: "t", label: "", measurements: {} },
				],
				formulas: [
					{
						...FORMULA,
						expression: {
							add: [{ formula: "nope" }, { gauge: "none", of: "width" }],
						},
					},
				],
				pieces: [
					{
						slug: "body",
						label: "",
						firstRow: "rs",
						segments: [
							{
								type: "castOn",
								slug: "cast-on",
								label: "",
								rows: [
									{
										repeat: [],
										times: {
											round: { perSize: { s: { formula: "gone" }, m: 1 } },
											to: 1,
											direction: "nearest",
										},
									},
								],
							},
						],
					},
				],
			};

			const result = check(pattern);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "measurements/undefined",
						message: 'The pattern defines no measurement "chest".',
						path: "/sizes/0/measurements/chest",
					},
					{
						rule: "references/undefined",
						message: 'The pattern defines no formula "nope".',
						path: "/formulas/0/expression/add/0/formula",
					},
					{
						rule: "references/undefined",
						message: 'The pattern defines no gauge "none".',
						path: "/formulas/0/expression/add/1/gauge",
					},
					{
						rule: "perSize/missing",
						message: 'This perSize has no entry for the size "t".',
						path: "/pieces/0/segments/0/rows/0/times/round/perSize",
					},
					{
						rule: "references/undefined",
						message: 'The pattern defines no formula "gone".',
						path: "/pieces/0/segments/0/rows/0/times/round/perSize/s/formula",
					},
					{
						rule: "perSize/undefined",
						message: 'The pattern has no size "m".',
						path: "/pieces/0/segments/0/rows/0/times/round/perSize/m",
					},
				],
			});
		});
	});

	describe("a pattern with a slug taken twice and a reference that leads nowhere", () => {
		it("reports only the slug taken twice", () => {
			const pattern: Pattern = {
				...EMPTY_PATTERN,
				slug: "a",
				formulas: [{ slug: "a", label: "", expression: { formula: "nope" } }],
			};

			const result = check(pattern);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "slugs/duplicate",
						message: "Another definition already has this slug.",
						path: "/formulas/0/slug",
					},
				],
			});
		});
	});

	describe("any pattern of the format's shape", () => {
		it.prop([PATTERNS])(
			"passes it as it is or reports issues, without throwing",
			(pattern) => {
				const result = check(pattern);

				expect([
					{ ok: true, pattern },
					{ ok: false, issues: expect.any(Array) },
				]).toContainEqual(result);
			},
		);
	});
});
