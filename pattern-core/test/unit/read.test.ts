import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, type Pattern, read, write } from "../../src/index.ts";
import { bytesOf } from "./bytes.ts";
import { EXAMPLES, examplePattern } from "./examples.ts";
import { across, EMPTY, k, swatch } from "./patterns.ts";

/** Valid patterns, by what they are. */
const VALID: readonly (readonly [string, Pattern])[] = [
	["an empty pattern", EMPTY],
	["a swatch", swatch([{ operations: [across(k)], short: false }])],
	...EXAMPLES.map(
		(name) => [`the ${name} example`, examplePattern(name)] as const,
	),
];

describe("read", () => {
	describe("a pattern of the right shape", () => {
		it.each(VALID)("reads back %s as written", (_, pattern) => {
			const bytes = write(pattern);

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern });
		});
	});

	describe("bytes that aren't UTF-8 text", () => {
		it("reports an encoding issue for the whole file, without throwing", () => {
			const bytes = Uint8Array.of(0x7b, 0xff, 0x7d);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "syntax/encoding",
						message: "The file isn't UTF-8 text.",
						path: "",
					},
				],
			});
		});
	});

	describe("text that isn't JSON", () => {
		it("reports a JSON issue for the whole file, without throwing", () => {
			const bytes = bytesOf("{ not json");

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "syntax/json",
						// JSON.parse's own message, as Node (pinned in .nvmrc) words it.
						message:
							"Expected property name or '}' in JSON at position 2 (line 1 column 3)",
						path: "",
					},
				],
			});
		});
	});

	describe("a document that isn't an object", () => {
		it.each([
			["an array", "[]"],
			["null", "null"],
			["a number", "42"],
			["a string", '"pattern"'],
			["a boolean", "true"],
		])("reports %s as the wrong shape for the whole file", (_, text) => {
			const bytes = bytesOf(text);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: "A pattern must be a JSON object.",
						path: "",
					},
				],
			});
		});
	});

	describe("a pattern of another format version", () => {
		it("reports the version", () => {
			const bytes = bytesOf(JSON.stringify({ ...EMPTY, version: 12 }));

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

	describe("a pattern without a version", () => {
		it("reports the missing version", () => {
			const { version: _, ...unversioned } = EMPTY;
			const bytes = bytesOf(JSON.stringify(unversioned));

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

	describe("a property with a value the schema doesn't allow", () => {
		it("reports the wrong shape at the property's path", () => {
			const bytes = bytesOf(
				JSON.stringify({ ...EMPTY, construction: "round" }),
			);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'Expected "flat".',
						path: "/construction",
					},
				],
			});
		});
	});

	describe("a property the schema doesn't have", () => {
		it("reports the wrong shape at the property's path", () => {
			const bytes = bytesOf(JSON.stringify({ ...EMPTY, notes: "hi" }));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'There\'s no property "notes" here.',
						path: "/notes",
					},
				],
			});
		});
	});

	describe("a property whose name has a / or ~ in it", () => {
		it("escapes the name in the issue's path", () => {
			const bytes = bytesOf(JSON.stringify({ ...EMPTY, "a/b~c": 1 }));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'There\'s no property "a/b~c" here.',
						path: "/a~1b~0c",
					},
				],
			});
		});
	});

	describe("a slug that isn't lowercase letters and digits joined by -", () => {
		it("reports what a slug must be", () => {
			const bytes = bytesOf(JSON.stringify({ ...EMPTY, slug: "Bad Slug" }));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message:
							'Expected a slug: lowercase letters and digits, in groups joined by "-".',
						path: "/slug",
					},
				],
			});
		});
	});
});
