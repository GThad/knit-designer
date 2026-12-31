import type { fc } from "@fast-check/vitest";
import type { Pattern } from "../../../../src/index.ts";
import type { JsonValue } from "./json.ts";
import type { Path } from "./modifiers.ts";

// Labels on the values a pattern's arbitraries generate, saying what kind of
// value each is, so that a test can change a value of a kind wherever it is
// in a pattern. The arbitraries label what they make (`labelled`), and
// unwrapping a generated pattern takes the labels out into a list of nodes.
// The labels come from the arbitraries, not from the schema, so a test that
// breaks every slug still breaks one whose schema stopped requiring a slug.

/**
 * The kinds of value a pattern's arbitraries label: one for each way of
 * breaking a value, which bad-values.ts says.
 */
const KINDS = [
	"slug",
	"label",
	"description",
	"flag",
	"amount",
	"gauge-count",
	"multiple",
	"inset",
	"choice",
	"constant",
	"tag",
	"stretch-end",
	"needle",
	"expression",
	"count",
	"positive-count",
	"times",
	"operation",
	"row-entry",
	"pair",
	"list",
	"instruction-list",
	"record",
	"object",
] as const;

/** One of the {@link KINDS}. */
type Kind = (typeof KINDS)[number];

/** A value in a pattern of a kind, and the path to it. */
interface Node {
	/** The keys and indices to the value from the top. */
	readonly path: Path;
	readonly kind: Kind;
	readonly value: JsonValue;
}

/** A pattern, and where in it each value of a kind is. */
interface LabelledPattern {
	readonly pattern: Pattern;
	/**
	 * A value's node comes after the nodes inside it, and a value of several
	 * kinds has a node for each.
	 */
	readonly nodes: readonly Node[];
}

/**
 * The key a label keeps its kind under. No JSON value has a symbol key, so
 * no value the arbitraries generate is mistaken for a label.
 */
const KIND_SYMBOL = Symbol("kind");

/** A value an arbitrary labelled, as it is before unwrapping. */
interface Label<Value> {
	readonly [KIND_SYMBOL]: Kind;
	readonly value: Value;
}

/**
 * A value of type `Value` as a labelled arbitrary generates it: the same
 * shape, with labels on any of its values.
 */
type Labelled<Value> =
	| Label<Labelled<Value>>
	| (Value extends readonly (infer Item)[]
			? readonly Labelled<Item>[]
			: Value extends object
				? { readonly [Key in keyof Value]: Labelled<Value[Key]> }
				: Value);

/**
 * An arbitrary whose values are labelled with a kind, for a pattern's
 * arbitraries to build with. Its values are labels holding the values, until
 * {@link unwrapped} takes the labels out.
 *
 * @param arbitrary - The arbitrary.
 * @param kind - What kind of value the arbitrary generates.
 * @returns The arbitrary, labelling each value.
 */
function labelled<Value>(
	arbitrary: fc.Arbitrary<Value>,
	kind: Kind,
): fc.Arbitrary<Label<Value>> {
	return arbitrary.map((value) => ({ [KIND_SYMBOL]: kind, value }));
}

/** A value with its labels taken out, adding a node to `nodes` for each. */
function unwrap(
	value: Labelled<JsonValue>,
	path: Path,
	nodes: Node[],
): JsonValue {
	if (typeof value === "object" && value !== null && KIND_SYMBOL in value) {
		const inner = unwrap(value.value, path, nodes);
		nodes.push({ path, kind: value[KIND_SYMBOL], value: inner });
		return inner;
	}
	if (Array.isArray(value)) {
		return value.map((item: Labelled<JsonValue>, index) =>
			unwrap(item, [...path, index], nodes),
		);
	}
	if (typeof value === "object" && value !== null) {
		// Object.fromEntries makes every key its own, even `__proto__`.
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [
				key,
				unwrap(item, [...path, key], nodes),
			]),
		);
	}
	return value;
}

/**
 * A pattern from labelled arbitraries, with its labels taken out.
 *
 * @param labelledValue - A value of a pattern arbitrary built with {@link labelled}.
 * @returns The pattern, and its nodes.
 */
function unwrapped(labelledValue: Labelled<Pattern>): LabelledPattern {
	const nodes: Node[] = [];
	const value = unwrap(labelledValue, [], nodes);
	// Taking the labels out of a Labelled<Pattern> leaves a Pattern.
	return { pattern: value as Pattern, nodes };
}

/**
 * A value from labelled arbitraries, with its labels taken out, for
 * arbitraries of the same values without labels.
 *
 * @param labelledValue - A value of an arbitrary built with {@link labelled}.
 * @returns The value.
 */
function withoutLabels<Value>(labelledValue: Labelled<Value>): Value {
	// Taking the labels out of a Labelled<Value> leaves a Value.
	return unwrap(labelledValue as Labelled<JsonValue>, [], []) as Value;
}

/** A pattern's nodes of a kind. */
function nodesOf(kind: Kind, { nodes }: LabelledPattern): Node[] {
	return nodes.filter((node) => node.kind === kind);
}

/**
 * Whether a pattern has values of a kind, which a modifier of one needs: a
 * pattern has operations, say, only with rows that have them.
 *
 * @param kind - The kind of value.
 */
function hasNodes(kind: Kind) {
	return (labelledPattern: LabelledPattern): boolean =>
		nodesOf(kind, labelledPattern).length > 0;
}

export type { Kind, Label, Labelled, LabelledPattern, Node };
export { hasNodes, KINDS, labelled, nodesOf, unwrapped, withoutLabels };
