import { describe, expect, it } from "vitest";
import {
	FORMAT_VERSION,
	type Pattern,
	read,
	write,
} from "../../../src/index.ts";
import { EXAMPLE_FILES, exampleFilePattern } from "../data/example-files.ts";
import { EMPTY, SWATCH } from "../data/patterns.ts";
import { bytesOf } from "./bytes.ts";

/** Valid patterns, by what they are. */
const VALID: readonly (readonly [string, Pattern])[] = [
	["an empty pattern", EMPTY],
	["a swatch", SWATCH],
	...EXAMPLE_FILES.map(
		(name) => [`the ${name} example`, exampleFilePattern(name)] as const,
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
});
