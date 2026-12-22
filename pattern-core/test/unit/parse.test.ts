import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, parse } from "../../src/index.ts";

const minimal = {
	version: FORMAT_VERSION,
	construction: "flat",
	yarns: [],
	operations: [],
	pieces: [],
};

describe("parse", () => {
	it("reads a pattern whose top level has the right shape", () => {
		const result = parse(JSON.stringify(minimal));
		expect(result).toEqual({ ok: true, pattern: minimal });
	});

	it("reports text that isn't JSON, without throwing", () => {
		const result = parse("{ not json");
		expect(result.ok).toBe(false);
		expect(result.ok || result.diagnostics.map((d) => d.rule)).toEqual([
			"syntax/json",
		]);
	});

	it("reports a document that isn't an object", () => {
		const result = parse("[]");
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/shape", path: "" }),
		]);
	});

	it("refuses other format versions", () => {
		const result = parse(JSON.stringify({ ...minimal, version: 12 }));
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/version", path: "/version" }),
		]);
	});

	it("reports a wrong top-level shape with paths", () => {
		const result = parse(JSON.stringify({ ...minimal, construction: "round" }));
		expect(result.ok).toBe(false);
		expect(result.ok || result.diagnostics.map((d) => d.path)).toContain(
			"/construction",
		);
	});

	it("reports unknown top-level properties", () => {
		const result = parse(JSON.stringify({ ...minimal, notes: "hi" }));
		expect(result.ok).toBe(false);
	});
});

describe("parse on documents that can't be patterns", () => {
	it.each([
		["null", "null"],
		["a number", "42"],
		["a string", '"pattern"'],
		["a boolean", "true"],
	])("reports %s as a document that isn't an object", (_, text) => {
		const result = parse(text);
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/shape", path: "" }),
		]);
	});

	it("refuses a pattern without a version", () => {
		const { version: _, ...unversioned } = minimal;
		const result = parse(JSON.stringify(unversioned));
		expect(result.ok || result.diagnostics).toEqual([
			expect.objectContaining({ rule: "format/version", path: "/version" }),
		]);
	});
});
