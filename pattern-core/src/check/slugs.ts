import type { Pattern, RowEntry } from "../model/schema/types.ts";
import { operationsIn, rowEntriesIn } from "./utils.ts";

// Each definition's slug is its own in its scope.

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
 * The ring markers, clips and stitch holders placed in the rows of
 * `entries`, at `path`, in order, with those in repeats where they are.
 */
function placementsIn(
	entries: readonly RowEntry[],
	path: string,
	scope: string,
): Definition[] {
	return rowEntriesIn(entries, path).flatMap(({ value: entry, path: at }) => {
		if (!("operations" in entry)) {
			return [];
		}
		return operationsIn(entry.operations, `${at}/operations`).flatMap(
			({ value: operation, path: operationAt }): Definition[] => {
				if ("pm" in operation) {
					return [
						{ slug: operation.pm.slug, scope, path: `${operationAt}/pm/slug` },
					];
				}
				if ("clip" in operation) {
					return [
						{
							slug: operation.clip.slug,
							scope,
							path: `${operationAt}/clip/slug`,
						},
					];
				}
				if ("hold" in operation) {
					return [
						{
							slug: operation.hold.slug,
							scope,
							path: `${operationAt}/hold/slug`,
						},
					];
				}
				return [];
			},
		);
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
					...placementsIn(segment.rows, `${at}/rows`, `placements ${index}`),
				];
			}),
		]),
	];
}

/**
 * Where the first slug in `pattern` already taken in its scope is, as a JSON
 * Pointer, or undefined when every slug is its own ({@link definitionsIn}).
 */
export function duplicateSlugIn(pattern: Pattern): string | undefined {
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
