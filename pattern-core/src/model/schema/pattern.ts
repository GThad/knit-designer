import Type, { type Static } from "typebox";
import { CLOSED, COMMON_DEFINITIONS, label, slug } from "./common.ts";
import { EXPRESSION_DEFINITIONS, expression } from "./expressions.ts";
import { FINISHING_DEFINITIONS } from "./finishing.ts";
import { OPERATION_DEFINITIONS } from "./operations.ts";
import { ROW_DEFINITIONS } from "./rows.ts";
import { STITCH_DEFINITIONS } from "./stitches.ts";

/**
 * The version of the pattern format this library reads and writes. Files of
 * any other version are refused.
 */
const FORMAT_VERSION = 1;

/** The US needle sizes the format accepts, smallest first. */
const US_NEEDLE_SIZES = [
	"0000",
	"000",
	"00",
	"0",
	"1",
	"1.5",
	"2",
	"2.5",
	"3",
	"4",
	"5",
	"6",
	"7",
	"8",
	"9",
	"10",
	"10.5",
	"10.75",
	"11",
	"13",
	"15",
	"17",
	"19",
	"35",
	"50",
] as const;

const DEFINITIONS = {
	...COMMON_DEFINITIONS,
	...EXPRESSION_DEFINITIONS,
	...OPERATION_DEFINITIONS,
	...STITCH_DEFINITIONS,
	...ROW_DEFINITIONS,
	...FINISHING_DEFINITIONS,
	size: Type.Object(
		{
			slug: slug(),
			label: label(),
			measurements: Type.Optional(Type.Record(slug(), Type.Ref("length"))),
		},
		CLOSED,
	),
	gauge: Type.Object(
		{
			slug: slug(),
			label: label(),
			needle: Type.Object(
				{
					metric: Type.Optional(Type.Ref("length")),
					us: Type.Optional(Type.Enum(US_NEEDLE_SIZES)),
				},
				CLOSED,
			),
			stitches: Type.Number({ exclusiveMinimum: 0 }),
			width: Type.Ref("length"),
			rows: Type.Number({ exclusiveMinimum: 0 }),
			height: Type.Ref("length"),
		},
		CLOSED,
	),
	formula: Type.Object(
		{ slug: slug(), label: label(), expression: expression() },
		CLOSED,
	),
	yarn: Type.Object(
		{ slug: slug(), label: label(), color: Type.Optional(Type.String()) },
		CLOSED,
	),
	pattern: Type.Object(
		{
			version: Type.Literal(FORMAT_VERSION),
			slug: Type.Optional(slug()),
			label: label(),
			description: Type.Optional(Type.String()),
			sizes: Type.Optional(Type.Array(Type.Ref("size"))),
			gauges: Type.Optional(Type.Array(Type.Ref("gauge"))),
			measurements: Type.Optional(Type.Array(Type.Ref("definition"))),
			formulas: Type.Optional(Type.Array(Type.Ref("formula"))),
			construction: Type.Literal("flat"),
			firstRow: Type.Optional(Type.Enum(["rs", "ws"])),
			yarns: Type.Array(Type.Ref("yarn")),
			operations: Type.Array(Type.Ref("operation")),
			pieces: Type.Array(Type.Ref("piece")),
			seamMethods: Type.Optional(Type.Array(Type.Ref("seamMethod"))),
			finishing: Type.Optional(Type.Array(Type.Ref("seam"))),
		},
		CLOSED,
	),
};

/** The name of one of the format's definitions. */
type DefinitionName = keyof typeof DEFINITIONS;

/**
 * The schema of one definition, with every reference it makes resolvable.
 *
 * @param name - The definition's name.
 * @returns A schema of the definition that carries all the others in `$defs`.
 */
const schemaOf = <const Name extends DefinitionName>(name: Name) =>
	Type.Cyclic(DEFINITIONS, name);

/**
 * The JSON Schema of a whole pattern document: reading checks files against
 * it, and writing orders keys by it.
 */
const PATTERN_SCHEMA = schemaOf("pattern");

/** Makes every property and array of a type read-only, at every depth. */
type DeepReadonly<Value> = Value extends object
	? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
	: Value;

/**
 * The static type of one definition, read-only at every depth.
 *
 * @typeParam Name - The definition's name.
 */
export type Infer<Name extends DefinitionName> = DeepReadonly<
	Static<ReturnType<typeof schemaOf<Name>>>
>;

export type { DeepReadonly, DefinitionName };
export { FORMAT_VERSION, PATTERN_SCHEMA };
