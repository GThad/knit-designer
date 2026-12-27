import { describe, expect, it } from "vitest";
import {
	exportedNames,
	factsOf,
	hardFlags,
	signalsOf,
	softFlags,
} from "../../src/flags.ts";
import type { ChangedFile } from "../../src/model/signals.ts";

/** A modified file with a patch, which the tests change as they need. */
const changed = (filename: string): ChangedFile => ({
	filename,
	previousFilename: filename,
	status: "modified",
	additions: 1,
	deletions: 1,
	patch: "@@ -1 +1 @@\n-old\n+new",
});

describe("hardFlags", () => {
	describe("given a deleted test file", () => {
		it("gives the reason", () => {
			const file = {
				...changed("pattern-core/test/unit/read.test.ts"),
				status: "removed",
			};

			expect(hardFlags([file])).toEqual([
				"It deletes the test file pattern-core/test/unit/read.test.ts.",
			]);
		});
	});

	describe("given a deleted file outside the tests", () => {
		it("gives no reason", () => {
			const file = {
				...changed("pattern-core/src/old.ts"),
				status: "removed",
			};

			expect(hardFlags([file])).toEqual([]);
		});
	});

	describe("given a modified file without a patch", () => {
		it("gives the reason", () => {
			const file = {
				...changed("assets/logo.png"),
				additions: 0,
				deletions: 0,
				patch: null,
			};

			expect(hardFlags([file])).toEqual([
				"It changes assets/logo.png, whose changes can't be inspected (binary, generated or too large).",
			]);
		});
	});

	describe("given a file renamed without any change", () => {
		it("gives no reason, as there is nothing to inspect", () => {
			const file = {
				filename: "pattern-core/src/b.ts",
				previousFilename: "pattern-core/src/a.ts",
				status: "renamed",
				additions: 0,
				deletions: 0,
				patch: null,
			};

			expect(hardFlags([file])).toEqual([]);
		});
	});

	describe("given files with patches that change code", () => {
		it("gives no reason", () => {
			const file = changed("pattern-core/src/read.ts");

			expect(hardFlags([file])).toEqual([]);
		});
	});
});

describe("softFlags", () => {
	describe("given an added suppression", () => {
		it("flags the file", () => {
			const file = {
				...changed("knit-designer-desktop/src/renderer/app.tsx"),
				patch:
					"@@ -1 +1 @@\n-const a = 1;\n+// biome-ignore lint/style/useConst: x\n+let a = 1;",
			};

			expect(softFlags([file], [])).toEqual([
				{
					flag: "A suppression of lint or type checks is added",
					files: ["knit-designer-desktop/src/renderer/app.tsx"],
					matches: [],
				},
			]);
		});
	});

	describe("given a removed suppression", () => {
		it("flags nothing", () => {
			const file = {
				...changed("knit-designer-desktop/src/renderer/app.tsx"),
				patch: "@@ -1 +1 @@\n-// @ts-ignore\n-let a = 1;\n+const a = 1;",
			};

			expect(softFlags([file], [])).toEqual([]);
		});
	});

	describe("given an added skipped test", () => {
		it("flags the file", () => {
			const file = {
				...changed("pattern-core/test/unit/read.test.ts"),
				patch:
					'@@ -1 +1 @@\n-  it("reads", () => {})\n+  it.skip("reads", () => {})',
			};

			expect(softFlags([file], [])).toEqual([
				{
					flag: "A test is skipped, focused or marked as todo",
					files: ["pattern-core/test/unit/read.test.ts"],
					matches: [],
				},
			]);
		});
	});

	describe("given added dynamic markup", () => {
		it("flags the file", () => {
			const file = {
				...changed("knit-designer-desktop/src/renderer/app.tsx"),
				patch: "@@ -1 +1 @@\n+element.innerHTML = html;",
			};

			expect(softFlags([file], [])).toEqual([
				{
					flag: "Dynamic code or markup is added",
					files: ["knit-designer-desktop/src/renderer/app.tsx"],
					matches: [],
				},
			]);
		});
	});

	describe("given an added network request", () => {
		it("flags the source file, and not a test of the same", () => {
			const patch =
				'@@ -1 +1 @@\n+const r = await fetch("https://example.com");';
			const source = {
				...changed("knit-designer-desktop/src/renderer/api.ts"),
				patch,
			};
			const test = {
				...changed("knit-designer-desktop/test/unit/api.test.ts"),
				patch,
			};

			expect(softFlags([source, test], [])).toEqual([
				{
					flag: "An API that reaches outside the code is added (network, file system, process, storage, Electron, dynamic import)",
					files: ["knit-designer-desktop/src/renderer/api.ts"],
					matches: [],
				},
			]);
		});
	});

	describe("given prose that mentions fetch in a Markdown file", () => {
		it("flags nothing, as it isn't code", () => {
			const file = {
				...changed("pattern-core/README.md"),
				patch: "@@ -1 +1 @@\n+Call fetch( ) to get it.",
			};

			expect(softFlags([file], [])).toEqual([]);
		});
	});

	describe("given a changed line that mentions an exported name", () => {
		it("flags the file, with the names", () => {
			const file = {
				...changed("pattern-core/src/file/read.ts"),
				patch:
					"@@ -1 +1 @@\n-export const read = (text: string) => parse(text);\n+export const read = (text: string, strict: boolean) => parse(text);",
			};

			expect(softFlags([file], ["read", "write", "Pattern"])).toEqual([
				{
					flag: "A changed line mentions a name that pattern-core exports",
					files: ["pattern-core/src/file/read.ts"],
					matches: ["read"],
				},
				{
					flag: "A file of the pattern file format's schema or reading and writing changes",
					files: ["pattern-core/src/file/read.ts"],
					matches: [],
				},
			]);
		});
	});

	describe("given an exported name mentioned in a file outside pattern-core", () => {
		it("flags nothing", () => {
			const file = {
				...changed("knit-designer-desktop/src/renderer/app.tsx"),
				patch: "@@ -1 +1 @@\n+read();",
			};

			expect(softFlags([file], ["read"])).toEqual([]);
		});
	});

	describe("given a renamed file", () => {
		it("flags it", () => {
			const file = {
				filename: "pattern-core/src/b.ts",
				previousFilename: "pattern-core/src/a.ts",
				status: "renamed",
				additions: 0,
				deletions: 0,
				patch: null,
			};

			expect(softFlags([file], [])).toEqual([
				{
					flag: "A file is renamed",
					files: ["pattern-core/src/b.ts"],
					matches: [],
				},
			]);
		});
	});

	describe("given a plain change", () => {
		it("flags nothing", () => {
			const file = {
				...changed("knit-designer-desktop/src/renderer/app.tsx"),
			};

			expect(softFlags([file], ["read"])).toEqual([]);
		});
	});
});

describe("exportedNames", () => {
	describe("given export lists, aliases and declarations", () => {
		it("lists each name once", () => {
			const source = `
export type { ReadIssue, ReadResult as Result } from "./a.ts";
export { read } from "./read.ts";
export { type Row, write } from "./write.ts";
export const FORMAT_VERSION = 1;
export interface Pattern {}
export { read as again };
`;

			expect(exportedNames(source)).toEqual([
				"ReadIssue",
				"Result",
				"read",
				"Row",
				"write",
				"again",
				"FORMAT_VERSION",
				"Pattern",
			]);
		});
	});

	describe("given a module that exports nothing", () => {
		it("lists nothing", () => {
			expect(exportedNames("const a = 1;")).toEqual([]);
		});
	});
});

describe("factsOf", () => {
	describe("given source and test changes", () => {
		it("counts lines by kind, and assertions added and removed", () => {
			const source = {
				...changed("pattern-core/src/read.ts"),
				additions: 10,
				deletions: 2,
			};
			const test = {
				...changed("pattern-core/test/unit/read.test.ts"),
				additions: 5,
				deletions: 3,
				patch:
					'@@ -1 +1 @@\n-  expect(a).toBe(1);\n-  expect(b).toBe(2);\n+  it("reads", () => {\n+    expect(a).toBe(1);\n+  });',
			};
			const doc = {
				...changed("pattern-core/README.md"),
				additions: 4,
				deletions: 0,
			};

			expect(
				factsOf(
					[source, test, doc],
					[
						{
							file: "pattern-core/src/read.ts",
							sourceDependents: 2,
							testDependents: 1,
						},
					],
				),
			).toEqual({
				areas: [
					{ area: "pattern-core/src", files: 1, lines: 12 },
					{ area: "pattern-core/test/unit", files: 1, lines: 8 },
					{ area: "pattern-core", files: 1, lines: 4 },
				],
				addedSourceLines: 10,
				addedTestLines: 5,
				addedAssertions: 2,
				removedAssertions: 2,
				dependents: [
					{
						file: "pattern-core/src/read.ts",
						sourceDependents: 2,
						testDependents: 1,
					},
				],
			});
		});
	});
});

describe("signalsOf", () => {
	describe("given a plain change", () => {
		it("has no flags", () => {
			const file = {
				...changed("knit-designer-desktop/src/renderer/app.tsx"),
			};

			const { hard, soft } = signalsOf([file], [], []);

			expect({ hard, soft }).toEqual({ hard: [], soft: [] });
		});
	});
});
