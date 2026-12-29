import type { Operation, Pattern, RowEntry } from "../model/schema/types.ts";
import type { CheckedPattern, CheckResult } from "./model/check.ts";

/**
 * The lists of a pattern's definitions that share its slugs with it and with
 * its pieces, in the schema's order.
 */
const TOP_LEVEL_LISTS = [
	"sizes",
	"gauges",
	"measurements",
	"formulas",
	"yarns",
] as const;

/**
 * A definition's slug, the set of slugs it must be unique in, and where it
 * is, as a JSON Pointer.
 */
interface Definition {
	readonly slug: string;
	readonly scope: string;
	readonly path: string;
}

/**
 * The ring markers, clips and stitch holders that `operations` place, at
 * `path`, in order, with those in operation repeats where they are.
 */
function placementsIn(
	operations: readonly Operation[],
	path: string,
	scope: string,
): Definition[] {
	return operations.flatMap((operation, index): Definition[] => {
		const at = `${path}/${index}`;
		if ("pm" in operation) {
			return [{ slug: operation.pm.slug, scope, path: `${at}/pm/slug` }];
		}
		if ("clip" in operation) {
			return [{ slug: operation.clip.slug, scope, path: `${at}/clip/slug` }];
		}
		if ("hold" in operation) {
			return [{ slug: operation.hold.slug, scope, path: `${at}/hold/slug` }];
		}
		if ("repeat" in operation) {
			return placementsIn(operation.repeat, `${at}/repeat`, scope);
		}
		return [];
	});
}

/** The placements in the rows of `entries`, at `path`, in order. */
function placementsInRows(
	entries: readonly RowEntry[],
	path: string,
	scope: string,
): Definition[] {
	return entries.flatMap((entry, index) => {
		const at = `${path}/${index}`;
		if ("operations" in entry) {
			return placementsIn(entry.operations, `${at}/operations`, scope);
		}
		if ("repeat" in entry) {
			return placementsInRows(entry.repeat, `${at}/repeat`, scope);
		}
		return [];
	});
}

/**
 * A pattern's definitions that are referred to by slug, in the schema's
 * order of the pattern's properties, whatever order the file has them in.
 *
 * @remarks
 * The pattern, its sizes, gauges, measurements, formulas, yarns and pieces
 * share one scope. In each piece, its segments have one, and the ring
 * markers, clips and stitch holders its rows place another: each placement
 * is a use of its own, so a marker taken off and placed again has a new
 * slug.
 */
function definitionsIn(pattern: Pattern): Definition[] {
	return [
		{ slug: pattern.slug, scope: "pattern", path: "/slug" },
		...TOP_LEVEL_LISTS.flatMap((list) =>
			pattern[list].map(({ slug }, index) => ({
				slug,
				scope: "pattern",
				path: `/${list}/${index}/slug`,
			})),
		),
		...pattern.pieces.flatMap((piece, index) => [
			{ slug: piece.slug, scope: "pattern", path: `/pieces/${index}/slug` },
			...piece.segments.flatMap((segment, segmentIndex) => {
				const at = `/pieces/${index}/segments/${segmentIndex}`;
				return [
					{
						slug: segment.slug,
						scope: `segments ${index}`,
						path: `${at}/slug`,
					},
					...placementsInRows(
						segment.rows,
						`${at}/rows`,
						`placements ${index}`,
					),
				];
			}),
		]),
	];
}

/**
 * Where the first slug in `pattern` already taken in its scope is, as a JSON
 * Pointer, or undefined when every slug is its own ({@link definitionsIn}).
 */
function duplicateSlugIn(pattern: Pattern): string | undefined {
	const taken = new Set<string>();
	for (const { slug, scope, path } of definitionsIn(pattern)) {
		// A space can't be in a slug, so the key is a scope's and slug's alone.
		const key = `${scope} ${slug}`;
		if (taken.has(key)) {
			return path;
		}
		taken.add(key);
	}
	return undefined;
}

/**
 * Checks a pattern against the format's rules that its shape can't say,
 * which {@link read} leaves to this: each definition that's referred to by
 * slug has a slug of its own in its scope.
 *
 * @remarks
 * Never throws. A pattern that breaks a rule comes back as one issue, at
 * the first place it breaks one. The pattern, its sizes, gauges,
 * measurements, formulas, yarns and pieces share one scope; each piece's
 * segments have one of their own, and so do the ring markers, clips and
 * stitch holders each piece places. A slug names one use of a marker or
 * holder, so one taken off and placed again needs a new slug.
 *
 * @param pattern - A pattern, as {@link read} returns it.
 * @returns The pattern, as a {@link CheckedPattern}, or the issue saying
 * which rule it breaks.
 */
export function check(pattern: Pattern): CheckResult {
	const duplicate = duplicateSlugIn(pattern);
	if (duplicate !== undefined) {
		return {
			ok: false,
			issues: [
				{
					rule: "slugs/duplicate",
					message: "Another definition already has this slug.",
					path: duplicate,
				},
			],
		};
	}
	// The pattern keeps every rule check checks, which is what the brand says.
	return { ok: true, pattern: pattern as CheckedPattern };
}
