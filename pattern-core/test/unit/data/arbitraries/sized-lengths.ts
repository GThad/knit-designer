import { fc } from "@fast-check/vitest";
import { LENGTH_UNITS } from "../../../../src/file/model/schema/common.ts";
import type { Expression, Length, Pattern } from "../../../../src/index.ts";
import {
	checked,
	L_PATTERNS_IN_A_SIZE,
	LENGTHS,
	type SizedGiven,
	slugsOutside,
	withEachSize,
} from "./expressions.ts";
import { slugsIn } from "./slugs.ts";

// Patterns in one of their sizes, from L_PATTERNS_IN_A_SIZE, with a length
// their expressions can refer to: a measurement the size gives, or a gauge's
// width or height.

/** Millimetres in each unit: 1 in is 25.4 mm by definition. */
const MILLIMETRES: Readonly<Record<Length["unit"], number>> = {
	mm: 1,
	cm: 10,
	in: 25.4,
};

/** A pattern in one of its sizes, and two references to the same length in it. */
interface LengthInTwoUnits {
	readonly given: SizedGiven;
	/** A reference to one of the lengths the pattern had. */
	readonly length: Expression;
	/** A reference to a measurement of the same length, in another unit. */
	readonly sameLength: Expression;
}

/** A length, as an expression that refers to it, and the length itself. */
interface LengthReference {
	readonly expression: Expression;
	readonly length: Length;
}

/** The lengths a pattern's expressions can refer to in one of its sizes. */
function lengthsIn({ pattern, size }: SizedGiven): LengthReference[] {
	const measured = pattern.sizes.find(
		({ slug }) => slug === size,
	)?.measurements;
	return [
		...Object.entries(measured ?? {}).map(([slug, length]) => ({
			expression: { type: "measurement", slug } as const,
			length,
		})),
		...pattern.gauges.flatMap((gauge) => [
			{
				expression: { type: "gauge", slug: gauge.slug, of: "width" } as const,
				length: gauge.width,
			},
			{
				expression: { type: "gauge", slug: gauge.slug, of: "height" } as const,
				length: gauge.height,
			},
		]),
	];
}

/** The same length, written in each of the other units. */
function inAnotherUnit({ value, unit }: Length): fc.Arbitrary<Length> {
	return fc
		.constantFrom(...LENGTH_UNITS.filter((other) => other !== unit))
		.map((other) => ({
			value: (value * MILLIMETRES[unit]) / MILLIMETRES[other],
			unit: other,
		}));
}

/**
 * A pattern with a measurement added: `inSize` in the given size, and
 * `elsewhere` in its other sizes.
 */
function withMeasurement(
	{ pattern, size }: SizedGiven,
	slug: string,
	inSize: Length,
	elsewhere: Length,
): Pattern {
	return {
		...pattern,
		sizes: withEachSize(pattern.sizes, (entry) => {
			if (entry.slug === size) {
				return {
					...entry,
					measurements: { ...entry.measurements, [slug]: inSize },
				};
			}
			return {
				...entry,
				measurements: { ...entry.measurements, [slug]: elsewhere },
			};
		}),
		measurements: [...pattern.measurements, { slug, label: "" }],
	};
}

/**
 * A pattern in one of its sizes, one of the lengths it has, and a measurement
 * added to it that is the same length in another unit in that size, and any
 * length in its other sizes.
 */
const PATTERNS_WITH_A_LENGTH_IN_TWO_UNITS: fc.Arbitrary<LengthInTwoUnits> =
	L_PATTERNS_IN_A_SIZE.filter((given) => lengthsIn(given).length > 0).chain(
		(given) =>
			fc
				.record({
					reference: fc.constantFrom(...lengthsIn(given)),
					slug: slugsOutside([...slugsIn(given.pattern)]),
					otherSizes: LENGTHS,
				})
				.chain(({ reference, slug, otherSizes }) =>
					inAnotherUnit(reference.length).map((sameLength) => ({
						given: {
							...given,
							pattern: checked(
								withMeasurement(given, slug, sameLength, otherSizes),
							),
						},
						length: reference.expression,
						sameLength: { type: "measurement", slug } as const,
					})),
				),
	);

/** A pattern in one of its sizes, and a reference to a length it has. */
const PATTERNS_WITH_A_LENGTH = L_PATTERNS_IN_A_SIZE.filter(
	(given) => lengthsIn(given).length > 0,
).chain((given) =>
	fc.record({
		given: fc.constant(given),
		length: fc
			.constantFrom(...lengthsIn(given))
			.map(({ expression }) => expression),
	}),
);

export { PATTERNS_WITH_A_LENGTH, PATTERNS_WITH_A_LENGTH_IN_TWO_UNITS };
