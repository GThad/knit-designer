import { fc } from "@fast-check/vitest";
import type { Pattern } from "../../../../src/index.ts";
import { isObject, type JsonValue } from "./json.ts";
import { PATTERNS } from "./patterns.ts";

// Arbitraries of JSON texts: the ways to write a value that JSON.parse reads
// back as the same value, as a person or another tool might write a file,
// and patterns in them.

/** JSON's whitespace between tokens: none, or a few spaces, tabs and line ends (LF, CRLF or CR). */
const WHITESPACE = fc
	.array(fc.constantFrom(" ", "\t", "\n", "\r\n", "\r"), { maxLength: 3 })
	.map((parts) => parts.join(""));

/** The byte order mark, which some tools start a UTF-8 file with. */
const BOM = "﻿";

/**
 * A number as `toExponential` writes it, with the fewest digits that read
 * back as it: `-1.25e+2`.
 */
const EXPONENTIAL =
	/^(?<sign>-?)(?<lead>\d)(?:\.(?<rest>\d+))?e(?<exponent>[+-]\d+)$/u;

/** A number's sign, and its value without it as digits × 10^exponent. */
interface Decimal {
	readonly sign: string;
	readonly digits: string;
	readonly exponent: number;
}

/** A finite number as a decimal, with the fewest digits that read back as it. */
function decimalOf(number: number): Decimal {
	const groups = EXPONENTIAL.exec(number.toExponential())?.groups;
	if (groups === undefined) {
		throw new Error(`${number} isn't a finite number`);
	}
	const { sign = "", lead = "", rest = "", exponent = "" } = groups;
	return {
		sign,
		digits: `${lead}${rest}`,
		exponent: Number(exponent) - rest.length,
	};
}

/**
 * The ways to write a number that read back as it: with trailing zeros, the
 * decimal point anywhere among its digits, and an exponent that makes up for
 * where the point is (`1`, `1.0`, `0.1e1`, `10E-1`, `1e+00`). A negative zero
 * is written as 0, as JSON.stringify writes it.
 */
function numberSpellings(number: number): fc.Arbitrary<string> {
	const { sign, digits, exponent } = decimalOf(number);
	// A zero's digits are all zeros, so only one may come before the point:
	// JSON allows no leading zeros.
	let maxWholeDigits = digits.length + 2;
	if (number === 0) {
		maxWholeDigits = 1;
	}
	return fc
		.record({
			trailingZeros: fc.integer({ min: 0, max: 2 }),
			wholeDigits: fc.integer({ min: 0, max: maxWholeDigits }),
			e: fc.constantFrom("e", "E"),
			plus: fc.constantFrom("", "+"),
			exponentZeros: fc.integer({ min: 0, max: 2 }),
			writesZeroExponent: fc.boolean(),
		})
		.map(
			({
				trailingZeros,
				wholeDigits,
				e,
				plus,
				exponentZeros,
				writesZeroExponent,
			}) => {
				const padded = `${digits}${"0".repeat(trailingZeros)}`;
				const point = Math.min(wholeDigits, padded.length);
				const whole = padded.slice(0, point) || "0";
				let fraction = padded.slice(point);
				if (fraction !== "") {
					fraction = `.${fraction}`;
				}
				const written = exponent - trailingZeros + (padded.length - point);
				let exponentText = "";
				if (written !== 0 || writesZeroExponent) {
					let exponentSign: string = plus;
					if (written < 0) {
						exponentSign = "-";
					}
					exponentText = `${e}${exponentSign}${"0".repeat(exponentZeros)}${Math.abs(written)}`;
				}
				return `${sign}${whole}${fraction}${exponentText}`;
			},
		);
}

/** The characters JSON has a short escape for, besides `\uXXXX`, by code unit. */
const SHORT_ESCAPES: ReadonlyMap<number, string> = new Map([
	[0x22, '\\"'],
	[0x5c, "\\\\"],
	[0x2f, "\\/"],
	[0x08, "\\b"],
	[0x0c, "\\f"],
	[0x0a, "\\n"],
	[0x0d, "\\r"],
	[0x09, "\\t"],
]);

/** Every UTF-16 code unit's `\uXXXX` escape, its hex digits in lowercase, by code unit. */
const LOWERCASE_ESCAPES: readonly string[] = Array.from(
	{ length: 0x1_00_00 },
	(_, unit) => `\\u${unit.toString(16).padStart(4, "0")}`,
);

/** Every UTF-16 code unit's `\uXXXX` escape, its hex digits in uppercase, by code unit. */
const UPPERCASE_ESCAPES: readonly string[] = LOWERCASE_ESCAPES.map(
	(lowercase) => `\\u${lowercase.slice(2).toUpperCase()}`,
);

function isHighSurrogate(unit: number): boolean {
	return unit >= 0xd8_00 && unit <= 0xdb_ff;
}

function isLowSurrogate(unit: number): boolean {
	return unit >= 0xdc_00 && unit <= 0xdf_ff;
}

/**
 * Whether a character, given by its first code unit, can be itself in a JSON
 * string in a UTF-8 file: JSON allows a lone surrogate as itself, but UTF-8
 * can't encode one.
 */
function writableAsItself(unit: number, paired: boolean): boolean {
	const loneSurrogate =
		!paired && (isHighSurrogate(unit) || isLowSurrogate(unit));
	return !(loneSurrogate || unit < 0x20 || unit === 0x22 || unit === 0x5c);
}

/**
 * How many code units the character at an index has: 2 for a surrogate pair,
 * which is one character, and otherwise 1.
 */
function widthAt(string: string, index: number): 1 | 2 {
	if (
		isHighSurrogate(string.charCodeAt(index)) &&
		isLowSurrogate(string.charCodeAt(index + 1))
	) {
		return 2;
	}
	return 1;
}

/**
 * One of the ways to write a character in a JSON string, picked by a choice
 * of any size: as itself, where it can be, as a short escape, where it has
 * one, or as its code units escaped, in lowercase or uppercase hex. A
 * surrogate pair is written as itself or with both its code units escaped,
 * as half of it alone isn't UTF-8.
 */
function characterSpelling(character: string, choice: number): string {
	const unit = character.charCodeAt(0);
	const asItself = writableAsItself(unit, character.length === 2);
	const short = SHORT_ESCAPES.get(unit);
	const way = choice % (2 + Number(asItself) + Number(short !== undefined));
	if (way === 2 && asItself) {
		return character;
	}
	if (way >= 2 && short !== undefined) {
		return short;
	}
	let escapes = LOWERCASE_ESCAPES;
	if (way === 1) {
		escapes = UPPERCASE_ESCAPES;
	}
	let escaped = "";
	for (let offset = 0; offset < character.length; offset += 1) {
		escaped += escapes[character.charCodeAt(offset)];
	}
	return escaped;
}

/**
 * The most spelling choices one string's characters take turns with: a
 * description can be hundreds of thousands of characters, too many to choose
 * for one by one in a property's time.
 */
const MAX_STRING_CHOICES = 100;

/**
 * The ways to write a string in JSON, each character spelled any of its
 * ways. Only the spelling picked for each character is worked out, as a
 * string can have hundreds of thousands of them.
 */
function stringSpellings(string: string): fc.Arbitrary<string> {
	const choiceCount = Math.min(string.length, MAX_STRING_CHOICES);
	return fc
		.array(fc.nat(), { minLength: choiceCount, maxLength: choiceCount })
		.map((choices) => {
			let written = "";
			let characters = 0;
			for (let index = 0; index < string.length; ) {
				const width = widthAt(string, index);
				written += characterSpelling(
					string.slice(index, index + width),
					choices[characters % choiceCount] ?? 0,
				);
				characters += 1;
				index += width;
			}
			return `"${written}"`;
		});
}

/** A value spelled with whitespace around it, as an array's item or an object's key or value is. */
function spaced(spelling: fc.Arbitrary<string>): fc.Arbitrary<string> {
	return fc
		.tuple(WHITESPACE, spelling, WHITESPACE)
		.map((parts) => parts.join(""));
}

/** The text between an array's or object's brackets: its parts, or whitespace if it has none. */
function contents(
	parts: fc.Arbitrary<string>[],
): fc.Arbitrary<readonly string[]> {
	if (parts.length === 0) {
		return WHITESPACE.map((space) => [space]);
	}
	return fc.tuple(...parts);
}

function valueSpellings(value: JsonValue): fc.Arbitrary<string> {
	if (value === null || typeof value === "boolean") {
		return fc.constant(String(value));
	}
	if (typeof value === "number") {
		return numberSpellings(value);
	}
	if (typeof value === "string") {
		return stringSpellings(value);
	}
	if (isObject(value)) {
		const members = Object.entries(value).map(([key, item]) =>
			fc
				.tuple(spaced(stringSpellings(key)), spaced(valueSpellings(item)))
				.map(([keyText, itemText]) => `${keyText}:${itemText}`),
		);
		// JSON.parse makes the same object of the keys in any order.
		return fc
			.shuffledSubarray(members, {
				minLength: members.length,
				maxLength: members.length,
			})
			.chain(contents)
			.map((parts) => `{${parts.join(",")}}`);
	}
	return contents(value.map((item) => spaced(valueSpellings(item)))).map(
		(parts) => `[${parts.join(",")}]`,
	);
}

/**
 * Any JSON text of a value: with any whitespace between its tokens, its
 * objects' keys in any order, its numbers and strings spelled any way that
 * reads back as them, and sometimes a byte order mark first, which read's
 * UTF-8 decoder drops. JSON.parse reads each back as the value, but for the
 * order of its keys and a negative zero, which is written as 0.
 */
function spellings(value: JsonValue): fc.Arbitrary<string> {
	return fc
		.tuple(fc.constantFrom("", BOM), spaced(valueSpellings(value)))
		.map((parts) => parts.join(""));
}

/** Any pattern, and any JSON text of it. */
const SPELLED_PATTERNS: fc.Arbitrary<[Pattern, string]> = PATTERNS.chain(
	(pattern) => fc.tuple(fc.constant(pattern), spellings(pattern)),
);

export { SPELLED_PATTERNS };
