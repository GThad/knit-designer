import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { FORMAT_VERSION, read } from "../../../src/index.ts";
import {
	EXPRESSION,
	OPERATION_TIMES,
	ROW_TIMES,
} from "../../../src/model/schema/expressions.ts";
import { OPERATION } from "../../../src/model/schema/operations.ts";
import { PATTERN_SCHEMA } from "../../../src/model/schema/pattern.ts";
import { PATTERNS } from "../data/arbitraries.ts";
import {
	JSON_VALUES,
	withUnknownProperty,
} from "../data/arbitrary-modifiers.ts";
import {
	hasPlaces,
	isInObjectUnion,
	isInSharingUnion,
	isInUnion,
	isTuple,
} from "../data/schema-places.ts";
import {
	withNonObjectOfNoVariant,
	withObjectOfNoVariant,
	withObjectOfSeveralVariants,
	withoutProperty,
	withWrongTupleLength,
} from "../data/shape-changes.ts";
import { bytesOf, fileOf } from "./bytes.ts";

// read on patterns of the wrong structure: missing properties, tuples of the
// wrong length and values that fit no one variant of their union, each made
// at any place in a pattern where it applies, and the one issue read reports
// for it; and how issues' paths escape keys, and which rule comes first.

const EXPRESSION_VARIANTS =
	'a number, or an object with "perSize", or an object with "formula", or an object with "measurement", or an object with "gauge" and "of", or an object with "add", or an object with "subtract", or an object with "multiply", or an object with "divide", or an object with "round", "to" and "direction"';

const OPERATION_LISTING =
	'Expected an object with "stitch" and "yarn", or an object with "repeat" and "times", or an object with "pm", or an object with "sm", or an object with "rm", or an object with "clip", or an object with "hold" and "stitches", or an object with "resume", or an object with "pickUp", "with" and "stitches", or an object with "catch".';

const DEFINITIONS = PATTERN_SCHEMA.$defs;

/** The issue's message for a value that is no variant of each union, keyed by the union. */
const LISTINGS: ReadonlyMap<unknown, string> = new Map<unknown, string>([
	[EXPRESSION, `Expected ${EXPRESSION_VARIANTS}.`],
	[
		OPERATION_TIMES,
		`Expected ${EXPRESSION_VARIANTS}, or an object with "untilRemaining", or an object with "untilMarker" and "before".`,
	],
	[
		ROW_TIMES,
		`Expected ${EXPRESSION_VARIANTS}, or an object with "untilStitches".`,
	],
	[OPERATION, OPERATION_LISTING],
	[
		DEFINITIONS.segment.properties.rows.items,
		'Expected an object with "operations" and "short", or an object with "repeat" and "times", or an object with "cut".',
	],
	[
		DEFINITIONS.gauge.properties.needle,
		'Expected an object with "us", or an object with "metric".',
	],
	[DEFINITIONS.edgeStretch.properties.from, "Expected text, or null."],
	[DEFINITIONS.edgeStretch.properties.to, "Expected text, or null."],
]);

/** Versions other than the format's: any JSON value but it. */
const OTHER_VERSIONS = JSON_VALUES.filter((value) => value !== FORMAT_VERSION);

/** Keys with `~` or `/` in them, and the same keys as a JSON Pointer writes them. */
const ESCAPED_KEYS = fc.constantFrom(
	{ key: "unknown ~", escaped: "unknown ~0" },
	{ key: "unknown /", escaped: "unknown ~1" },
	{ key: "unknown ~1", escaped: "unknown ~01" },
	{ key: "unknown /~0", escaped: "unknown ~1~00" },
);

describe("read", () => {
	describe("a pattern with a version and a problem of shape", () => {
		it.prop([
			fc
				.tuple(PATTERNS, OTHER_VERSIONS)
				.chain(([pattern, version]) =>
					withUnknownProperty({ ...pattern, version }),
				),
		])("reports only the version", ({ document }) => {
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/version",
						message: `Only format version ${FORMAT_VERSION} can be read.`,
						path: "/version",
					},
				],
			});
		});
	});

	describe("a pattern without one of its objects' properties", () => {
		it.prop([PATTERNS.chain(withoutProperty)])(
			"reports the missing property on its object, at any depth",
			({ document, key, path }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `Missing the property ${JSON.stringify(key)}.`,
							path,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a pick-up without pickUp, its stitches a key hold has too", () => {
		it.prop([PATTERNS])(
			"reports the missing pickUp, as no other operation names more of its keys",
			(pattern) => {
				const bytes = bytesOf(
					JSON.stringify({
						...pattern,
						pieces: [
							{
								slug: "front",
								label: "",
								firstRow: "rs",
								segments: [
									{
										type: "pickUp",
										slug: "band",
										label: "",
										rows: [
											{
												operations: [
													{
														with: { stitch: "pick-up-and-knit", yarn: "main" },
														stitches: 10,
													},
												],
												short: false,
											},
										],
									},
								],
							},
						],
					}),
				);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: 'Missing the property "pickUp".',
							path: "/pieces/0/segments/0/rows/0/operations/0",
						},
					],
				});
			},
		);
	});

	describe("a pattern with a key that has ~ or / in it", () => {
		it.prop([PATTERNS, ESCAPED_KEYS])(
			"escapes them in the issue's path",
			(pattern, { key, escaped }) => {
				const bytes = bytesOf(JSON.stringify({ ...pattern, [key]: true }));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `There's no property ${JSON.stringify(key)} here.`,
							path: `/${escaped}`,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a record key that has ~ or / in it", () => {
		it.prop([PATTERNS, ESCAPED_KEYS])(
			"escapes them in the issue's path",
			(pattern, { key, escaped }) => {
				const bytes = bytesOf(
					JSON.stringify({
						...pattern,
						sizes: [
							{
								slug: "small",
								label: "",
								measurements: { [key]: { value: 1, unit: "cm" } },
							},
						],
					}),
				);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `The key ${JSON.stringify(key)} isn't a slug: use lowercase letters and digits, in groups joined by "-".`,
							path: `/sizes/0/measurements/${escaped}`,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a tuple of the wrong length", () => {
		it.prop([PATTERNS.filter(hasPlaces(isTuple)).chain(withWrongTupleLength)])(
			"reports the length expected, once, on the tuple",
			({ document, path, length }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `Expected exactly ${length} items.`,
							path,
						},
					],
				});
			},
		);
	});

	describe("a pattern with an object in a union whose keys no variant names", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isInObjectUnion)).chain(withObjectOfNoVariant),
		])(
			"reports every variant the value could be, at any depth",
			({ document, path, union }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{ rule: "format/shape", message: LISTINGS.get(union), path },
					],
				});
			},
		);
	});

	describe("a pattern with an object in a union whose one key several variants name", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isInSharingUnion)).chain(
				withObjectOfSeveralVariants,
			),
		])(
			"reports every variant the value could be, at any depth",
			({ document, path, union }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{ rule: "format/shape", message: LISTINGS.get(union), path },
					],
				});
			},
		);
	});

	describe("a pattern with a value in a union of a type no variant has", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isInUnion)).chain(withNonObjectOfNoVariant),
		])(
			"reports every variant the value could be, at any depth",
			({ document, path, union }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{ rule: "format/shape", message: LISTINGS.get(union), path },
					],
				});
			},
		);
	});
});
