import { describe, expect, it } from "vitest";
import { dependentsOf } from "../../src/dependents.ts";

const SOURCES = new Map([
	["pkg/src/leaf.ts", "export const leaf = 1;"],
	[
		"pkg/src/mid.ts",
		'import { leaf } from "./leaf.ts";\nexport const mid = leaf;',
	],
	[
		"pkg/src/index.ts",
		'export { mid } from "./mid.ts";\nexport * from "./leaf.ts";',
	],
	["pkg/test/unit/mid.test.ts", 'import { mid } from "../../src/mid.ts";'],
	["app/src/main.ts", 'import { mid } from "@scope/pkg";\nimport "left-pad";'],
	["app/src/lazy.ts", 'const m = await import("../../pkg/src/leaf.ts");'],
]);
const ENTRIES = new Map([["@scope/pkg", "pkg/src/index.ts"]]);

describe("dependentsOf", () => {
	describe("given a file that others import directly and through other files", () => {
		it("counts source and test dependents separately", () => {
			expect(
				dependentsOf(SOURCES, ENTRIES, ["pkg/src/leaf.ts", "pkg/src/mid.ts"]),
			).toEqual([
				{ file: "pkg/src/leaf.ts", sourceDependents: 4, testDependents: 1 },
				{ file: "pkg/src/mid.ts", sourceDependents: 2, testDependents: 1 },
			]);
		});
	});

	describe("given a file that nothing imports", () => {
		it("counts none", () => {
			expect(dependentsOf(SOURCES, ENTRIES, ["app/src/main.ts"])).toEqual([
				{ file: "app/src/main.ts", sourceDependents: 0, testDependents: 0 },
			]);
		});
	});

	describe("given a file that isn't on the base branch", () => {
		it("leaves it out", () => {
			expect(dependentsOf(SOURCES, ENTRIES, ["pkg/src/new.ts"])).toEqual([]);
		});
	});

	describe("given files that import each other", () => {
		it("counts each once, and not the file itself", () => {
			const cycle = new Map([
				["a.ts", 'import "./b.ts";'],
				["b.ts", 'import "./a.ts";'],
			]);

			expect(dependentsOf(cycle, new Map(), ["a.ts"])).toEqual([
				{ file: "a.ts", sourceDependents: 1, testDependents: 0 },
			]);
		});
	});
});
