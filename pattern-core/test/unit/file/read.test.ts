import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	FORMAT_VERSION,
	type ReadIssue,
	type ReadResult,
	read,
	write,
} from "../../../src/index.ts";
import { PATTERNS } from "../data/arbitraries.ts";
import {
	pointer,
	pointsInto,
	WITH_ANY_VALUE,
	WITH_NON_SLUG_KEY,
	WITH_UNKNOWN_PROPERTY,
	WITHOUT_PROPERTY,
} from "../data/documents.ts";
import { EXAMPLE_FILES, exampleFilePattern } from "../data/example-files.ts";
import { bytesOf } from "./bytes.ts";

/** JSON.parse's message for text that isn't JSON, which read reports as it is. */
const parseError = (text: string): string => {
	try {
		JSON.parse(text);
	} catch (thrown) {
		if (thrown instanceof SyntaxError) {
			return thrown.message;
		}
	}
	return "";
};

/** The issues read reports: none for a pattern it reads. */
const issuesOf = (result: ReadResult): readonly ReadIssue[] => {
	if (result.ok) {
		return [];
	}
	return result.issues;
};

describe("read", () => {
	describe("a pattern of the right shape", () => {
		it.prop([PATTERNS, fc.integer({ min: 0, max: 10 })])(
			"reads back any pattern as written",
			(pattern, indent) => {
				const bytes = write(pattern, { indent });

				const result = read(bytes);

				expect(result).toEqual({ ok: true, pattern });
			},
		);

		it.each(EXAMPLE_FILES)("reads back the %s example as written", (name) => {
			const pattern = exampleFilePattern(name);
			const bytes = write(pattern);

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern });
		});
	});

	describe("bytes that aren't UTF-8 text", () => {
		it.prop([fc.uint8Array(), fc.uint8Array()])(
			"reports an encoding issue for the whole file, without throwing",
			(before, after) => {
				// 0xff is never part of UTF-8 text.
				const bytes = Uint8Array.of(...before, 0xff, ...after);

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
			},
		);
	});

	describe("text that isn't JSON", () => {
		it.prop([fc.json(), fc.constantFrom("}", "]", ",", ":", "x")])(
			"reports a JSON issue for the whole file, in JSON.parse's words, without throwing",
			(json, junk) => {
				// Nothing but whitespace can follow a whole JSON value.
				const text = `${json}${junk}`;

				const result = read(bytesOf(text));

				expect(result).toEqual({
					ok: false,
					issues: [
						{ rule: "syntax/json", message: parseError(text), path: "" },
					],
				});
			},
		);
	});

	describe("a document that isn't an object", () => {
		it.prop([
			fc
				.jsonValue()
				.filter(
					(value) =>
						typeof value !== "object" || value === null || Array.isArray(value),
				),
		])("reports the wrong shape for the whole file", (value) => {
			const bytes = bytesOf(JSON.stringify(value));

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
		it.prop([
			PATTERNS,
			fc.jsonValue().filter((value) => value !== FORMAT_VERSION),
		])("reports the version", (pattern, version) => {
			const bytes = bytesOf(JSON.stringify({ ...pattern, version }));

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
		it.prop([PATTERNS])("reports the missing version", (pattern) => {
			const { version: _, ...unversioned } = pattern;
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

	describe("a pattern without one of its properties", () => {
		it.prop([WITHOUT_PROPERTY])(
			"reports the missing property on the pattern",
			({ document, key }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `Missing the property ${JSON.stringify(key)}.`,
							path: "",
						},
					],
				});
			},
		);
	});

	describe("a pattern with a property no object of its shape has", () => {
		it.prop([WITH_UNKNOWN_PROPERTY])(
			"reports only that property, at any depth",
			({ document, key, path }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `There's no property ${JSON.stringify(key)} here.`,
							path: pointer(path, key),
						},
					],
				});
			},
		);
	});

	describe("a pattern with a record key that isn't a slug", () => {
		it.prop([WITH_NON_SLUG_KEY])(
			"reports only that key, at any depth",
			({ document, key, path }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `The key ${JSON.stringify(key)} isn't a slug: use lowercase letters and digits, in groups joined by "-".`,
							path: pointer(path, key),
						},
					],
				});
			},
		);
	});

	describe("a pattern with any value replaced by any JSON value", () => {
		it.prop([WITH_ANY_VALUE])(
			"points every issue into the file, without throwing",
			(document) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(
					issuesOf(result).filter((issue) => !pointsInto(document, issue.path)),
				).toEqual([]);
			},
		);
	});
});
