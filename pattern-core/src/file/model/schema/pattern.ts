import Type, { type Static, type TCyclic } from "typebox";
import { Compile, type Validator } from "typebox/compile";
import {
	CLOSED,
	COMMON_DEFINITIONS,
	LABEL,
	LIST,
	MAX_AMOUNT,
	RECORD,
	SLUG,
} from "./common.ts";
import { EXPRESSION, EXPRESSION_DEFINITIONS } from "./expressions.ts";
import { FINISHING_DEFINITIONS } from "./finishing.ts";
import { OPERATION_DEFINITIONS } from "./operations.ts";
import { ROW_DEFINITIONS } from "./rows.ts";

/**
 * The version of the pattern format this library reads and writes. Files of
 * any other version are refused.
 */
const FORMAT_VERSION = 2;

/**
 * The most characters (Unicode code points) a pattern's description has:
 * about 50,000 words.
 */
const MAX_DESCRIPTION_LENGTH = 300_000;

/**
 * The most levels of arrays and objects a pattern document nests, itself
 * included. The format's own structure takes up to about 17; the rest is for
 * expressions inside expressions and repeats inside repeats.
 */
const MAX_DEPTH = 50;

/**
 * A gauge's stitches or rows: at least 1, up to {@link MAX_AMOUNT}.
 */
const GAUGE_COUNT = Type.Number({ minimum: 1, maximum: MAX_AMOUNT });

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

/**
 * The metric needle sizes the format accepts, smallest first. A size names a
 * needle as knitters do ("3.5mm"); it isn't a length to convert.
 */
const METRIC_NEEDLE_SIZES = [
	"1.25mm",
	"1.5mm",
	"1.75mm",
	"2mm",
	"2.25mm",
	"2.5mm",
	"2.75mm",
	"3mm",
	"3.25mm",
	"3.5mm",
	"3.75mm",
	"4mm",
	"4.5mm",
	"5mm",
	"5.5mm",
	"6mm",
	"6.5mm",
	"7mm",
	"7.5mm",
	"8mm",
	"9mm",
	"10mm",
	"12mm",
	"15mm",
	"19mm",
	"20mm",
	"25mm",
] as const;

const DEFINITIONS = {
	...COMMON_DEFINITIONS,
	...EXPRESSION_DEFINITIONS,
	...OPERATION_DEFINITIONS,
	...ROW_DEFINITIONS,
	...FINISHING_DEFINITIONS,
	size: Type.Object(
		{
			/** The slug the rest of the pattern refers to it by. */
			slug: SLUG,
			/** Its name, for people; empty when it has none. */
			label: LABEL,
			/** Its length for each measurement, by the measurement's slug. */
			measurements: Type.Record(SLUG, Type.Ref("length"), RECORD),
		},
		CLOSED,
	),
	gauge: Type.Object(
		{
			slug: SLUG,
			label: LABEL,
			// A needle is named in one system: US and metric sizes don't line up
			// exactly, so naming both could describe two different needles.
			needle: Type.Union([
				Type.Object(
					{ type: Type.Literal("us"), size: Type.Enum(US_NEEDLE_SIZES) },
					CLOSED,
				),
				Type.Object(
					{
						type: Type.Literal("metric"),
						size: Type.Enum(METRIC_NEEDLE_SIZES),
					},
					CLOSED,
				),
			]),
			// At least 1, and not only whole: a gauge such as 18.5 stitches in
			// 10 cm is common.
			stitches: GAUGE_COUNT,
			width: Type.Ref("length"),
			rows: GAUGE_COUNT,
			height: Type.Ref("length"),
		},
		CLOSED,
	),
	formula: Type.Object(
		{ slug: SLUG, label: LABEL, expression: EXPRESSION },
		CLOSED,
	),
	// A yarn's color is its colorway's name, as its maker gives it, so text
	// like a label.
	yarn: Type.Object({ slug: SLUG, label: LABEL, color: LABEL }, CLOSED),
	pattern: Type.Object(
		{
			version: Type.Literal(FORMAT_VERSION),
			slug: SLUG,
			label: LABEL,
			description: Type.String({ maxLength: MAX_DESCRIPTION_LENGTH }),
			// At least one: a pattern made in one size has that one size.
			sizes: Type.Array(Type.Ref("size"), { ...LIST, minItems: 1 }),
			gauges: Type.Array(Type.Ref("gauge"), LIST),
			measurements: Type.Array(Type.Ref("definition"), LIST),
			formulas: Type.Array(Type.Ref("formula"), LIST),
			construction: Type.Literal("flat"),
			yarns: Type.Array(Type.Ref("yarn"), LIST),
			pieces: Type.Array(Type.Ref("piece"), LIST),
			finishing: Type.Array(Type.Ref("seam"), LIST),
		},
		CLOSED,
	),
};

/**
 * The JSON Schema of a whole pattern document: reading checks files against
 * it, and writing orders keys by it.
 */
const PATTERN_SCHEMA = Type.Cyclic(DEFINITIONS, "pattern");

/**
 * Checks a value against the pattern schema. Compiled once, when this module
 * loads: interpreting the recursive schema on every check is far slower.
 */
const PATTERN_VALIDATOR: Validator<
	Record<never, never>,
	typeof PATTERN_SCHEMA
> = Compile(PATTERN_SCHEMA);

/** Makes every property and array of a type read-only, at every depth. */
type DeepReadonly<Value> = Value extends object
	? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
	: Value;

/**
 * The static type of one of the format's definitions, read-only at every
 * depth.
 *
 * @typeParam Name - The definition's name.
 */
export type Infer<Name extends keyof typeof DEFINITIONS> = DeepReadonly<
	Static<TCyclic<typeof DEFINITIONS, Name>>
>;

export type { DeepReadonly };
export {
	FORMAT_VERSION,
	MAX_DEPTH,
	MAX_DESCRIPTION_LENGTH,
	METRIC_NEEDLE_SIZES,
	PATTERN_SCHEMA,
	PATTERN_VALIDATOR,
	US_NEEDLE_SIZES,
};
