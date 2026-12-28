import type { fc } from "@fast-check/vitest";
import type { Pattern } from "../../../src/index.ts";
import { type Json, pointer, type Step } from "./arbitrary-modifiers.ts";

// Labels on the values a pattern's arbitraries generate, saying what kind of
// value each is, so that a test can change a value of a kind wherever it is
// in a pattern. The arbitraries label what they make (`labelled`), and
// unwrapping a generated pattern takes the labels out into a list of places.
// The labels come from the arbitraries, not from the schema, so a test that
// breaks every slug still breaks one whose schema stopped requiring a slug.

/**
 * The kinds of value a pattern's arbitraries label: one for each way of
 * breaking a value, which shape-changes.ts says.
 */
const KINDS = [
	"slug",
	"text",
	"flag",
	"positive number",
	"count",
	"choice",
	"constant",
	"stretch end",
	"needle",
	"expression",
	"times",
	"operation",
	"row entry",
	"pair",
	"list",
	"record",
	"object",
] as const;

/** One of the {@link KINDS}. */
type Kind = (typeof KINDS)[number];

/** A value in a pattern of a kind. */
interface Place {
	/** The keys and indices to the value from the top. */
	readonly steps: readonly Step[];
	/** The JSON Pointer to the value. */
	readonly path: string;
	readonly kind: Kind;
	readonly value: Json;
}

/** A pattern, and where in it each value of a kind is. */
interface LabelledPattern {
	readonly pattern: Pattern;
	/** In document order; a value of several kinds has a place for each. */
	readonly places: readonly Place[];
}

/** A value an arbitrary labelled, as it is before unwrapping. */
class Label {
	readonly kind: Kind;
	readonly value: unknown;

	constructor(kind: Kind, value: unknown) {
		this.kind = kind;
		this.value = value;
	}
}

/**
 * An arbitrary whose values are labelled with a kind, for a pattern's
 * arbitraries to build with. Its values are labels holding the values, not
 * the values themselves, until {@link unwrapped} takes the labels out; the
 * type says they are values so that the arbitraries built of it keep their
 * types.
 *
 * @param kind - What kind of value the arbitrary generates.
 * @param arbitrary - The arbitrary.
 * @returns The arbitrary, labelling each value.
 */
function labelled<Value>(
	kind: Kind,
	arbitrary: fc.Arbitrary<Value>,
): fc.Arbitrary<Value> {
	return arbitrary.map((value) => new Label(kind, value) as Value);
}

/** A value with its labels taken out, and where each was. */
function unwrap(
	value: unknown,
	steps: readonly Step[],
	path: string,
): { readonly value: Json; readonly places: Place[] } {
	if (value instanceof Label) {
		const inner = unwrap(value.value, steps, path);
		return {
			value: inner.value,
			places: [
				{ steps, path, kind: value.kind, value: inner.value },
				...inner.places,
			],
		};
	}
	if (Array.isArray(value)) {
		const items = value.map((item: unknown, index) =>
			unwrap(item, [...steps, index], pointer(path, index)),
		);
		return {
			value: items.map((item) => item.value),
			places: items.flatMap((item) => item.places),
		};
	}
	if (typeof value === "object" && value !== null) {
		const entries = Object.entries(value).map(
			([key, item]) =>
				[key, unwrap(item, [...steps, key], pointer(path, key))] as const,
		);
		return {
			// Object.fromEntries makes every key its own, even `__proto__`.
			value: Object.fromEntries(
				entries.map(([key, item]) => [key, item.value]),
			),
			places: entries.flatMap(([, item]) => item.places),
		};
	}
	// The arbitraries make only JSON values, so what's left is one.
	return { value: value as Json, places: [] };
}

/**
 * A pattern from labelled arbitraries, with its labels taken out.
 *
 * @param labelledValue - A value of a pattern arbitrary built with {@link labelled}.
 * @returns The pattern, and its places.
 */
function unwrapped(labelledValue: Pattern): LabelledPattern {
	const { value, places } = unwrap(labelledValue, [], "");
	// Taking the labels out leaves the values the arbitraries' types say.
	return { pattern: value as Pattern, places };
}

/** A pattern's places of a kind. */
function placesOf(kind: Kind, { places }: LabelledPattern): Place[] {
	return places.filter((place) => place.kind === kind);
}

/**
 * Whether a pattern has values of a kind, which a change to one needs: a
 * pattern has operations, say, only with rows that have them.
 *
 * @param kind - The kind of value.
 * @param atLeast - How many it needs.
 */
function hasPlaces(kind: Kind, atLeast = 1) {
	return (labelledPattern: LabelledPattern): boolean =>
		placesOf(kind, labelledPattern).length >= atLeast;
}

export type { Kind, LabelledPattern };
export { hasPlaces, KINDS, labelled, placesOf, unwrapped };
