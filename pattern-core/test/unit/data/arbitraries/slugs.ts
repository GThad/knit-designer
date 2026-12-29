import { fc } from "@fast-check/vitest";
import type { Pattern } from "../../../../src/index.ts";
import { MAX_SLUG_LENGTH } from "../../../../src/model/schema/common.ts";
import { isObject, type JsonValue } from "./json.ts";
import {
	type Modified,
	modified,
	modifiedAt,
	type Path,
	replacingBy,
} from "./modifiers.ts";
import { PATTERNS } from "./patterns.ts";

// The slugs of a pattern's definitions, which the format requires to be
// unique in their scope: the pattern's, its sizes', gauges', measurements',
// formulas', yarns' and pieces' across all of them; each piece's segments'
// within it; and the ring markers, clips and stitch holders each piece's
// rows place, within it. check checks them; read doesn't, so PATTERNS can
// take a slug twice, and UNIQUE_SLUG_PATTERNS are PATTERNS with a slug
// already taken in its scope renamed. The modifiers here copy one
// definition's slug onto another, making it taken twice or, between scopes,
// not; placements.ts adds placements to a pattern's rows.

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

/** The keys of the operations that place a definition: a ring marker, a clip and a stitch holder. */
const PLACEMENTS = ["pm", "clip", "hold"] as const;

/** One of the {@link PLACEMENTS}. */
type Placement = (typeof PLACEMENTS)[number];

/** What a definition is: in one of the {@link DEFINITION_LISTS}, a segment, or placed. */
type DefinitionKind =
	(typeof DEFINITION_LISTS)[number] | "segments" | Placement;

/**
 * What a scope's slugs are: the pattern's and its definition lists', a
 * piece's segments', or the ring markers', clips' and stitch holders' a
 * piece places.
 */
type ScopeKind = "pattern" | "segments" | "placements";

/** A definition's slug: what kind of definition it is, and where. */
interface Slugged {
	readonly kind: DefinitionKind;
	readonly path: Path;
}

/** Slugs that must each be unique among them. */
interface Scope {
	readonly kind: ScopeKind;
	/** In the order check takes them. */
	readonly slugs: readonly Slugged[];
}

/**
 * Every pair of definition lists, the earlier first, a list paired with
 * itself included: there is only one pattern, so it isn't.
 */
const DEFINITION_LIST_PAIRS = DEFINITION_LISTS.flatMap((earlier, index) =>
	DEFINITION_LISTS.slice(index)
		.filter((later) => later !== "pattern")
		.map((later) => [earlier, later] as const),
);

/**
 * Every pair of placements, in either order, as a piece's rows can place
 * them in either.
 */
const PLACEMENT_PAIRS = PLACEMENTS.flatMap((earlier) =>
	PLACEMENTS.map((later) => [earlier, later] as const),
);

/** Every pair of kinds of scope but the pattern's with itself, of which there is one. */
const SCOPE_PAIRS = (["pattern", "segments", "placements"] as const).flatMap(
	(from, index, kinds) =>
		kinds
			.filter((to) => index > 0 || to !== "pattern")
			.map((to) => [from, to] as const),
);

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

/** The slug at `path` in `pattern`. */
function slugAt(pattern: Pattern, path: Path): string {
	// A slug path leads to a slug.
	return valueAt(pattern, path) as string;
}

/** The placements in `value`, at `path`, in order. */
function placementsIn(value: JsonValue, path: Path): Slugged[] {
	if (Array.isArray(value)) {
		return value.flatMap((item: JsonValue, index) =>
			placementsIn(item, [...path, index]),
		);
	}
	if (!isObject(value)) {
		return [];
	}
	return Object.entries(value).flatMap(([key, item]) => {
		const placement = PLACEMENTS.find((each) => each === key);
		if (placement !== undefined && isObject(item)) {
			return [{ kind: placement, path: [...path, key, "slug"] }];
		}
		return placementsIn(item, [...path, key]);
	});
}

/** Every scope in a pattern: the pattern's, then each piece's segments' and placements'. */
function scopesIn(pattern: Pattern): Scope[] {
	return [
		{
			kind: "pattern",
			slugs: DEFINITION_LISTS.flatMap((kind): Slugged[] => {
				if (kind === "pattern") {
					return [{ kind, path: ["slug"] }];
				}
				return pattern[kind].map((_, index) => ({
					kind,
					path: [kind, index, "slug"],
				}));
			}),
		},
		...pattern.pieces.flatMap((piece, index): Scope[] => [
			{
				kind: "segments",
				slugs: piece.segments.map((_, segment) => ({
					kind: "segments",
					path: ["pieces", index, "segments", segment, "slug"],
				})),
			},
			{
				kind: "placements",
				slugs: placementsIn(piece.segments, ["pieces", index, "segments"]),
			},
		]),
	];
}

/** Every slug in a pattern's scopes. */
function slugsIn(pattern: Pattern): Set<string> {
	return new Set(
		scopesIn(pattern).flatMap(({ slugs }) =>
			slugs.map(({ path }) => slugAt(pattern, path)),
		),
	);
}

/**
 * Copies of the slug of a definition of kind `earlier` onto one of kind
 * `later` after it in the same scope, which makes the later one's slug
 * taken twice.
 */
function copiesWithin(earlier: DefinitionKind, later: DefinitionKind): Copies {
	return (pattern) =>
		scopesIn(pattern).flatMap(({ slugs }) =>
			slugs.flatMap((to, index) => {
				if (to.kind !== later) {
					return [];
				}
				return slugs
					.slice(0, index)
					.filter((from) => from.kind === earlier)
					.map((from) => ({ from: from.path, to: to.path }));
			}),
		);
}

/**
 * Copies of the slug of a definition in a scope of kind `from` onto one in
 * another scope, of kind `to`, that has no definition of that slug, so that
 * every scope's slugs stay unique.
 */
function copiesAcross(from: ScopeKind, to: ScopeKind): Copies {
	return (pattern) => {
		const scopes = scopesIn(pattern);
		return scopes
			.filter((target) => target.kind === to)
			.flatMap((target) => {
				const taken = new Set(
					target.slugs.map(({ path }) => slugAt(pattern, path)),
				);
				return scopes
					.filter((source) => source !== target && source.kind === from)
					.flatMap(({ slugs }) => slugs)
					.filter(({ path }) => !taken.has(slugAt(pattern, path)))
					.flatMap((source) =>
						target.slugs.map((each) => ({
							from: source.path,
							to: each.path,
						})),
					);
			});
	};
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
					fc.constant(replacingBy(slugAt(pattern, from))),
				),
			);
}

/** The `-`s a slug cut short can end in, which a slug can't. */
const TRAILING_DASHES = /-+$/u;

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
 * A pattern with each slug unique in its scope: a slug already taken in its
 * scope is renamed with {@link freshSlug}, to a slug taken in none.
 */
function withUniqueSlugs(pattern: Pattern): Pattern {
	const used = slugsIn(pattern);
	const renamings = scopesIn(pattern).flatMap(({ slugs }) => {
		const taken = new Set<string>();
		return slugs.flatMap(({ path }) => {
			const slug = slugAt(pattern, path);
			if (!taken.has(slug)) {
				taken.add(slug);
				return [];
			}
			const fresh = freshSlug(slug, used);
			taken.add(fresh);
			used.add(fresh);
			return [{ path, fresh }];
		});
	});
	// Renaming slugs leaves a pattern.
	return renamings.reduce<JsonValue>(
		(document, { path, fresh }) => modified(document, path, replacingBy(fresh)),
		pattern,
	) as Pattern;
}

/** Any pattern the format allows whose slugs are each unique in their scope: what check passes. */
const UNIQUE_SLUG_PATTERNS: fc.Arbitrary<Pattern> =
	PATTERNS.map(withUniqueSlugs);

export type { Placement };
export {
	copiesAcross,
	copiesWithin,
	DEFINITION_LIST_PAIRS,
	freshSlug,
	hasSlugCopies,
	PLACEMENT_PAIRS,
	SCOPE_PAIRS,
	slugsIn,
	UNIQUE_SLUG_PATTERNS,
	withSlugCopied,
};
