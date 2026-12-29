import { fc } from "@fast-check/vitest";
import type { Pattern } from "../../../../src/index.ts";
import { MAX_SLUG_LENGTH } from "../../../../src/model/schema/common.ts";
import type { JsonValue } from "./json.ts";
import type { LabelledPattern } from "./labels.ts";
import {
	type Modified,
	modifiedAt,
	type Path,
	replacingBy,
} from "./modifiers.ts";

// The slugs of a pattern's definitions, which the format requires to be
// unique: the pattern's, its sizes', gauges', measurements', formulas',
// yarns' and pieces' across all of them, and each piece's segments' within
// it. Generated patterns are made unique by renaming a slug already taken
// (`withUniqueSlugs`); the modifiers here copy one definition's slug onto
// another, making it taken twice or, between scopes, not.

/** The pattern itself, and the lists of definitions that share its slugs, in the schema's order. */
const DEFINITION_LISTS = [
	"pattern",
	"sizes",
	"gauges",
	"measurements",
	"formulas",
	"yarns",
	"pieces",
] as const;

/** One of the {@link DEFINITION_LISTS}. */
type DefinitionList = (typeof DEFINITION_LISTS)[number];

/**
 * Every pair of definition lists, the earlier first, a list paired with
 * itself included: there is only one pattern, so it isn't.
 */
const DEFINITION_LIST_PAIRS: readonly (readonly [
	DefinitionList,
	DefinitionList,
])[] = DEFINITION_LISTS.flatMap((earlier, index) =>
	DEFINITION_LISTS.slice(index)
		.filter((later) => later !== "pattern")
		.map((later) => [earlier, later] as const),
);

/** The `-`s a slug cut short can end in, which a slug can't. */
const TRAILING_DASHES = /-+$/u;

/** A copy of the slug at `from` onto the definition whose slug is at `to`. */
interface SlugCopy {
	readonly from: Path;
	readonly to: Path;
}

/** Makes the copies of slugs a pattern allows for, to modify it by one. */
type Copies = (pattern: Pattern) => readonly SlugCopy[];

/** The value at `path` in `value`. */
function valueAt(value: JsonValue, path: Path): JsonValue {
	let current: JsonValue = value;
	for (const key of path) {
		// A path in a document only goes through its arrays and objects.
		current = (current as Record<string | number, JsonValue>)[key] as JsonValue;
	}
	return current;
}

/** The paths to the slugs of a list's definitions, or to the pattern's own. */
function slugPathsIn(pattern: Pattern, list: DefinitionList): Path[] {
	if (list === "pattern") {
		return [["slug"]];
	}
	return pattern[list].map((_, index) => [list, index, "slug"]);
}

/** The paths to the slugs of each piece's segments, by piece. */
function segmentSlugPathsIn(pattern: Pattern): Path[][] {
	return pattern.pieces.map((piece, index) =>
		piece.segments.map((_, segment) => [
			"pieces",
			index,
			"segments",
			segment,
			"slug",
		]),
	);
}

/**
 * Copies of the slug of a definition in `earlier` onto one in `later` that
 * comes after it, which makes the later one's slug taken.
 */
function earlierSlugCopies(
	earlier: DefinitionList,
	later: DefinitionList,
): Copies {
	return (pattern) => {
		const froms = slugPathsIn(pattern, earlier);
		return slugPathsIn(pattern, later).flatMap((to, toIndex) =>
			froms
				.filter((_, fromIndex) => earlier !== later || fromIndex < toIndex)
				.map((from) => ({ from, to })),
		);
	};
}

/** Copies of a segment's slug onto a later segment of the same piece. */
function earlierSegmentSlugCopies(pattern: Pattern): readonly SlugCopy[] {
	return segmentSlugPathsIn(pattern).flatMap((paths) =>
		paths.flatMap((to, toIndex) =>
			paths.slice(0, toIndex).map((from) => ({ from, to })),
		),
	);
}

/**
 * Copies of the slug at one of `froms` onto a segment whose piece has no
 * other segment of that slug, so that its segments' slugs stay unique.
 */
function copiesOntoSegments(
	pattern: Pattern,
	froms: (piece: number) => readonly Path[],
): readonly SlugCopy[] {
	return segmentSlugPathsIn(pattern).flatMap((paths, piece) =>
		paths.flatMap((to) =>
			froms(piece)
				.filter((from) => {
					const slug = valueAt(pattern, from);
					return paths.every(
						(other) => other === to || valueAt(pattern, other) !== slug,
					);
				})
				.map((from) => ({ from, to })),
		),
	);
}

/** Copies of a segment's slug onto a segment of another piece. */
function otherPieceSegmentSlugCopies(pattern: Pattern): readonly SlugCopy[] {
	const byPiece = segmentSlugPathsIn(pattern);
	return copiesOntoSegments(pattern, (piece) =>
		byPiece.filter((_, other) => other !== piece).flat(),
	);
}

/** Copies of the slug of the pattern or one of its definition lists' onto a segment. */
function topLevelSlugCopiesOntoSegments(pattern: Pattern): readonly SlugCopy[] {
	const froms = DEFINITION_LISTS.flatMap((list) => slugPathsIn(pattern, list));
	return copiesOntoSegments(pattern, () => froms);
}

/** Whether a pattern allows for any of the copies `copies` makes. */
function hasSlugCopies(copies: Copies) {
	return (pattern: Pattern): boolean => copies(pattern).length > 0;
}

/**
 * The pattern with one of the copies `copies` makes, which it must allow
 * for, done: the path is the slug's that was copied onto.
 */
function withSlugCopied(copies: Copies) {
	return (pattern: Pattern): fc.Arbitrary<Modified> =>
		fc
			.constantFrom(...copies(pattern))
			.chain(({ from, to }) =>
				modifiedAt(pattern, [{ path: to }], () =>
					fc.constant(replacingBy(valueAt(pattern, from))),
				),
			);
}

/**
 * The slug `slug` with `-2`, `-3` and so on after it, the first not in
 * `taken`, cut short to stay a slug no longer than the format allows.
 */
function freshSlug(slug: string, taken: ReadonlySet<string>): string {
	// Room for a `-` and seven digits, more renamings than a pattern has slugs.
	const stem = slug.slice(0, MAX_SLUG_LENGTH - 8).replace(TRAILING_DASHES, "");
	let number = 2;
	while (taken.has(`${stem}-${number}`)) {
		number += 1;
	}
	return `${stem}-${number}`;
}

/**
 * A generated pattern with each slug the format requires to be unique, in
 * its scope, made so: a slug already taken in it is renamed with
 * {@link freshSlug}. Its nodes' values are the renamed pattern's.
 */
function withUniqueSlugs({ pattern, nodes }: LabelledPattern): LabelledPattern {
	// Every slug in a scope, so a renamed one is taken in none.
	const used = new Set<string>();
	/** Gives each slug in a scope: itself the first time, then a fresh one. */
	function scope() {
		const taken = new Set<string>();
		return (slug: string): string => {
			let unique = slug;
			if (taken.has(slug)) {
				unique = freshSlug(slug, used);
			}
			taken.add(unique);
			used.add(unique);
			return unique;
		};
	}
	for (const paths of [
		...DEFINITION_LISTS.map((list) => slugPathsIn(pattern, list)),
		...segmentSlugPathsIn(pattern),
	]) {
		for (const path of paths) {
			used.add(valueAt(pattern, path) as string);
		}
	}
	const topLevel = scope();
	const renamed: Pattern = {
		...pattern,
		slug: topLevel(pattern.slug),
		sizes: pattern.sizes.map((size) => ({
			...size,
			slug: topLevel(size.slug),
		})),
		gauges: pattern.gauges.map((gauge) => ({
			...gauge,
			slug: topLevel(gauge.slug),
		})),
		measurements: pattern.measurements.map((measurement) => ({
			...measurement,
			slug: topLevel(measurement.slug),
		})),
		formulas: pattern.formulas.map((formula) => ({
			...formula,
			slug: topLevel(formula.slug),
		})),
		yarns: pattern.yarns.map((yarn) => ({
			...yarn,
			slug: topLevel(yarn.slug),
		})),
		pieces: pattern.pieces.map((piece) => {
			const slug = topLevel(piece.slug);
			const segment = scope();
			return {
				...piece,
				slug,
				segments: piece.segments.map((each) => ({
					...each,
					slug: segment(each.slug),
				})),
			};
		}),
	};
	return {
		pattern: renamed,
		nodes: nodes.map((node) => ({
			...node,
			value: valueAt(renamed, node.path),
		})),
	};
}

export {
	DEFINITION_LIST_PAIRS,
	earlierSegmentSlugCopies,
	earlierSlugCopies,
	hasSlugCopies,
	otherPieceSegmentSlugCopies,
	topLevelSlugCopiesOntoSegments,
	withSlugCopied,
	withUniqueSlugs,
};
