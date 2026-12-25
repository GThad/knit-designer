import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, read } from "../../src/index.ts";
import { bytesOf } from "./bytes.ts";

const minimal = {
	version: FORMAT_VERSION,
	construction: "flat",
	yarns: [],
	operations: [],
	pieces: [],
};

describe("read", () => {
	it("reads a pattern whose top level has the right shape", () => {
		const result = read(bytesOf(JSON.stringify(minimal)));
		expect(result).toEqual({ ok: true, pattern: minimal });
	});

	it("reports text that isn't JSON, without throwing", () => {
		const result = read(bytesOf("{ not json"));
		expect(result.ok).toBe(false);
		expect(result.ok || result.diagnostics.map((d) => d.rule)).toEqual([
			"syntax/json",
		]);
	});

	it("reports bytes that aren't UTF-8 text, without throwing", () => {
		const result = read(Uint8Array.of(0x7b, 0xff, 0x7d));
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "syntax/encoding", path: "" }),
		]);
	});

	it("reports a document that isn't an object", () => {
		const result = read(bytesOf("[]"));
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/shape", path: "" }),
		]);
	});

	it("refuses other format versions", () => {
		const result = read(bytesOf(JSON.stringify({ ...minimal, version: 12 })));
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/version", path: "/version" }),
		]);
	});

	it("reports a wrong top-level shape with paths", () => {
		const result = read(
			bytesOf(JSON.stringify({ ...minimal, construction: "round" })),
		);
		expect(result.ok).toBe(false);
		expect(result.ok || result.diagnostics.map((d) => d.path)).toContain(
			"/construction",
		);
	});

	it("reports unknown top-level properties", () => {
		const result = read(bytesOf(JSON.stringify({ ...minimal, notes: "hi" })));
		expect(result.ok).toBe(false);
	});
});

describe("read on documents that can't be patterns", () => {
	it.each([
		["null", "null"],
		["a number", "42"],
		["a string", '"pattern"'],
		["a boolean", "true"],
	])("reports %s as a document that isn't an object", (_, text) => {
		const result = read(bytesOf(text));
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/shape", path: "" }),
		]);
	});

	it("refuses a pattern without a version", () => {
		const { version: _, ...unversioned } = minimal;
		const result = read(bytesOf(JSON.stringify(unversioned)));
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/version", path: "/version" }),
		]);
	});
});
