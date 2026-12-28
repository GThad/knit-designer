import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { read, SEAM_METHODS, STITCHES } from "../../../src/index.ts";
import { LENGTH_UNITS, SIDES } from "../../../src/model/schema/common.ts";
import {
	GAUGE_QUANTITIES,
	ROUNDING_DIRECTIONS,
} from "../../../src/model/schema/expressions.ts";
import { EDGES } from "../../../src/model/schema/finishing.ts";
import {
	METRIC_NEEDLE_SIZES,
	US_NEEDLE_SIZES,
} from "../../../src/model/schema/pattern.ts";
import { SEGMENT_TYPES } from "../../../src/model/schema/rows.ts";
import { PATTERNS } from "../data/arbitraries.ts";
import { hasPlaces, isBounded, isEnumerated } from "../data/schema-places.ts";
import {
	hasMistakables,
	type Mistake,
	withConstantOfWrongType,
	withNonSlug,
	withNumberOutOfRange,
	withSeveralMistakes,
	withValueOutsideEnum,
	withWrongConstant,
	withWrongType,
} from "../data/shape-changes.ts";
import { fileOf } from "./bytes.ts";

// read on patterns with a value of the wrong shape: each way the format's
// schema allows a value to be wrong, made at any place in a pattern where it
// applies, and the one issue read reports for it.

const SLUG_MESSAGE =
	'Expected a slug: lowercase letters and digits, in groups joined by "-".';

/** How issues name each JSON type a value is expected to have. */
const TYPE_WORDS: Readonly<Record<string, string>> = {
	number: "a number",
	integer: "a whole number",
	string: "text",
	boolean: "true or false",
	object: "an object",
	array: "an array",
};

/** The values each property that is one of a list of values allows, by its key. */
const ENUMS: Readonly<Record<string, readonly string[]>> = {
	stitch: STITCHES,
	method: SEAM_METHODS,
	firstRow: SIDES,
	unit: LENGTH_UNITS,
	edge: EDGES,
	type: SEGMENT_TYPES,
	of: GAUGE_QUANTITIES,
	direction: ROUNDING_DIRECTIONS,
	us: US_NEEDLE_SIZES,
	metric: METRIC_NEEDLE_SIZES,
};

/** What an issue says a list of values allows: the one value, or one of them. */
function allowed(values: readonly string[] = []): string {
	const quoted = values.map((value) => JSON.stringify(value));
	if (quoted.length === 1) {
		return `Expected ${quoted.join("")}.`;
	}
	return `Expected one of ${quoted.join(", ")}.`;
}

/** What an issue says of a number below its bound: above an exclusive one, or at least an inclusive one. */
function boundMessage({
	exclusiveMinimum,
	minimum,
}: {
	readonly exclusiveMinimum?: number;
	readonly minimum?: number;
}): string {
	if (exclusiveMinimum !== undefined) {
		return `Expected a number greater than ${exclusiveMinimum}.`;
	}
	return `Expected a number of at least ${minimum}.`;
}

/** The issue's message for each mistake {@link withSeveralMistakes} makes. */
const MISTAKE_MESSAGES: { readonly [M in Mistake]: string } = {
	slug: SLUG_MESSAGE,
	notPositive: "Expected a number greater than 0.",
};

describe("read", () => {
	describe("a pattern with a value of the wrong JSON type", () => {
		it.prop([PATTERNS.chain(withWrongType)])(
			"reports the type expected, at any depth",
			({ document, place }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `Expected ${TYPE_WORDS[place.schema.type ?? ""]}.`,
							path: place.path,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a value outside its list of values", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isEnumerated)).chain(withValueOutsideEnum),
		])("reports the values allowed, at any depth", ({ document, place }) => {
			const bytes = fileOf(document);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: allowed(ENUMS[String(place.steps.at(-1))]),
						path: place.path,
					},
				],
			});
		});
	});

	describe("a pattern with a construction other than flat", () => {
		it.prop([PATTERNS.chain(withWrongConstant)])(
			"reports the one construction allowed",
			({ document, place }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: 'Expected "flat".',
							path: place.path,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a construction that isn't text", () => {
		it.prop([PATTERNS.chain(withConstantOfWrongType)])(
			"reports the one construction allowed, once",
			({ document, place }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: 'Expected "flat".',
							path: place.path,
						},
					],
				});
			},
		);
	});

	describe("a pattern with a number below its lower bound", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isBounded)).chain(withNumberOutOfRange),
		])("reports the bound, at any depth", ({ document, place }) => {
			const bytes = fileOf(document);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: boundMessage(place.schema),
						path: place.path,
					},
				],
			});
		});
	});

	describe("a pattern with text that isn't a slug where a slug goes", () => {
		it.prop([PATTERNS.chain(withNonSlug)])(
			"reports that it isn't a slug, at any depth",
			({ document, place }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{ rule: "format/shape", message: SLUG_MESSAGE, path: place.path },
					],
				});
			},
		);
	});

	describe("a pattern with several mistakes", () => {
		it.prop([PATTERNS.filter(hasMistakables).chain(withSeveralMistakes)])(
			"reports each once, in the order they are in the pattern",
			({ document, mistakes }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: mistakes.map(({ mistake, path }) => ({
						rule: "format/shape",
						message: MISTAKE_MESSAGES[mistake],
						path,
					})),
				});
			},
		);
	});
});
