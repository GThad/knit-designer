import { describe, expect, it } from "vitest";
import { read } from "../../src/index.ts";
import { bytesOf } from "./bytes.ts";
import { EMPTY } from "./patterns.ts";

describe("read", () => {
	describe("a pattern of the right shape", () => {
		it("reads it", () => {
			const bytes = bytesOf(JSON.stringify(EMPTY));

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern: EMPTY });
		});
	});

	describe("bytes that aren't UTF-8 text", () => {
		it("reports an encoding issue for the whole file, without throwing", () => {
			const bytes = Uint8Array.of(0x7b, 0xff, 0x7d);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					expect.objectContaining({ rule: "syntax/encoding", path: "" }),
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
				issues: [expect.objectContaining({ rule: "syntax/json", path: "" })],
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
				issues: [expect.objectContaining({ rule: "format/shape", path: "" })],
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
					expect.objectContaining({ rule: "format/version", path: "/version" }),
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
					expect.objectContaining({ rule: "format/version", path: "/version" }),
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
				issues: expect.arrayContaining([
					expect.objectContaining({
						rule: "format/shape",
						path: "/construction",
					}),
				]),
			});
		});
	});

	describe("a property the schema doesn't have", () => {
		it("reports the wrong shape at the property's path", () => {
			const bytes = bytesOf(JSON.stringify({ ...EMPTY, notes: "hi" }));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: expect.arrayContaining([
					expect.objectContaining({ rule: "format/shape", path: "/notes" }),
				]),
			});
		});
	});
});
