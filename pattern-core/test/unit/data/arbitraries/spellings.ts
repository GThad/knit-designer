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

/** The escapes JSON has a short form for, besides `\uXXXX`. */
const SHORT_ESCAPES: { readonly [character: string]: string } = {
	'"': '\\"',
	"\\": "\\\\",
	"/": "\\/",
	"\b": "\\b",
	"\f": "\\f",
	"\n": "\\n",
	"\r": "\\r",
	"\t": "\\t",
};

/** A UTF-16 code unit as `\uXXXX`, its hex digits in either case. */
function unicodeEscapes(unit: number): fc.Arbitrary<string> {
	const hex = unit.toString(16).padStart(4, "0");
	return fc.constantFrom(`\\u${hex.toLowerCase()}`, `\\u${hex.toUpperCase()}`);
}

/** Whether a character can be itself in a JSON string, in a UTF-8 file. */
function writableAsItself(character: string): boolean {
	const codePoint = character.codePointAt(0) ?? 0;
	const loneSurrogate =
		character.length === 1 && codePoint >= 0xd8_00 && codePoint <= 0xdf_ff;
	// JSON allows a lone surrogate as itself, but UTF-8 can't encode one.
	return !(
		loneSurrogate ||
		codePoint < 0x20 ||
		character === '"' ||
		character === "\\"
	);
}

/**
 * The ways to write a character in a JSON string: as itself, where it can
 * be, a short escape, where it has one, or its code units escaped.
 */
function characterSpellings(character: string): fc.Arbitrary<string> {
	const units = Array.from({ length: character.length }, (_, index) =>
		character.charCodeAt(index),
	);
	const ways = [
		fc.tuple(...units.map(unicodeEscapes)).map((escapes) => escapes.join("")),
	];
	if (writableAsItself(character)) {
		ways.push(fc.constant(character));
	}
	const short = SHORT_ESCAPES[character];
	if (short !== undefined) {
		ways.push(fc.constant(short));
	}
	return fc.oneof(...ways);
}

function stringSpellings(string: string): fc.Arbitrary<string> {
	return fc
		.tuple(...Array.from(string, characterSpellings))
		.map((characters) => `"${characters.join("")}"`);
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
