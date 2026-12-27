import { createHash } from "node:crypto";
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
function changed(filename: string): ChangedFile {
	return {
		filename,
		previousFilename: filename,
		status: "modified",
		additions: 1,
		deletions: 1,
		patch: "@@ -1 +1 @@\n-old\n+new",
		sha: "1111111111111111111111111111111111111111",
		baseSha: "2222222222222222222222222222222222222222",
	};
}

describe("hardFlags", () => {
	describe("given a binary file that isn't an image", () => {
		it("gives the reason", () => {
			const file = {
				...changed("knit-designer-desktop/src/renderer/decoder.wasm"),
				status: "added",
				additions: 0,
				deletions: 0,
				patch: null,
			};

			expect(hardFlags([file])).toEqual([
				"It changes knit-designer-desktop/src/renderer/decoder.wasm, a binary file that isn't an image, so its contents can't be inspected.",
			]);
		});
	});

	describe("given an image, a renamed image and a deleted binary", () => {
		it("gives no reason, as the judge can look at an image and a deletion changes no contents", () => {
			const binary = { additions: 0, deletions: 0, patch: null };
			const files = [
				{ ...changed("assets/logo.png"), ...binary, status: "added" },
				{
					...changed("assets/icon.png"),
					...binary,
					previousFilename: "assets/old-icon.png",
					status: "renamed",
				},
				{ ...changed("assets/old.wasm"), ...binary, status: "removed" },
			];

			expect(hardFlags(files)).toEqual([]);
		});
	});

	describe("given a binary that isn't an image, renamed with new contents", () => {
		it("gives the reason", () => {
			const file = {
				...changed("assets/new.wasm"),
				additions: 0,
				deletions: 0,
				patch: null,
				previousFilename: "assets/moved.wasm",
				status: "renamed",
			};

			expect(hardFlags([file])).toEqual([
				"It changes assets/new.wasm, a binary file that isn't an image, so its contents can't be inspected.",
			]);
		});
	});

	describe("given files renamed without change, a text file and a binary", () => {
		it("gives no reason, as their contents are the base's", () => {
			const pureRename = {
				additions: 0,
				deletions: 0,
				patch: null,
				status: "renamed",
				baseSha: "1111111111111111111111111111111111111111",
			};
			const files = [
				{
					...changed("pattern-core/src/b.ts"),
					...pureRename,
					previousFilename: "pattern-core/src/a.ts",
				},
				{
					...changed("assets/new.wasm"),
					...pureRename,
					previousFilename: "assets/moved.wasm",
				},
			];

			expect(hardFlags(files)).toEqual([]);
		});
	});

	describe("given an empty file added", () => {
		it("gives no reason, as it has no contents to inspect", () => {
			const file = {
				...changed("pattern-core/test/unit/data/empty.json"),
				status: "added",
				additions: 0,
				deletions: 0,
				patch: null,
				sha: createHash("sha1").update("blob 0\0").digest("hex"),
				baseSha: null,
			};

			expect(hardFlags([file])).toEqual([]);
		});
	});

	describe("given a file with more than 20,000 changed lines", () => {
		it("gives the reason", () => {
			const file = {
				...changed("pattern-core/test/unit/data/big.json"),
				status: "added",
				additions: 20_001,
				deletions: 0,
				patch: null,
			};

			expect(hardFlags([file])).toEqual([
				"It changes more than 20000 lines of pattern-core/test/unit/data/big.json, too many to read.",
			]);
		});
	});

	describe("given an example pattern file added, removed or renamed", () => {
		it("gives a reason for each", () => {
			const dir = "pattern-core/test/unit/data/example-files";
			const files = [
				{ ...changed(`${dir}/rib.json`), status: "added" },
				{ ...changed(`${dir}/seed.json`), status: "removed" },
				{
					...changed("pattern-core/test/unit/data/moss.json"),
					previousFilename: `${dir}/moss.json`,
					status: "renamed",
				},
			];

			expect(hardFlags(files)).toEqual([
				`It adds, removes or renames the example pattern file ${dir}/rib.json.`,
				`It adds, removes or renames the example pattern file ${dir}/seed.json.`,
				"It adds, removes or renames the example pattern file pattern-core/test/unit/data/moss.json.",
			]);
		});
	});

	describe("given an example pattern file that is edited, and a deleted test file", () => {
		it("gives no reason: the judge decides", () => {
			const files = [
				changed("pattern-core/test/unit/data/example-files/rib.json"),
				{
					...changed("pattern-core/test/unit/read.test.ts"),
					status: "removed",
				},
			];

			expect(hardFlags(files)).toEqual([]);
		});
	});
});

describe("softFlags", () => {
	describe("given a deleted test file", () => {
		it("flags it, for the judge to check what it tested", () => {
			const file = {
				...changed("pattern-core/test/unit/read.test.ts"),
				status: "removed",
			};

			expect(softFlags([file], [])).toEqual([
				{
					flag: "A test file is deleted: check whether what it tested is still tested",
					files: ["pattern-core/test/unit/read.test.ts"],
					matches: [],
				},
			]);
		});
	});

	describe("given an added image and a text file too large for a patch", () => {
		it("flags the text file, for the judge to read in the full diff", () => {
			const image = {
				...changed("assets/logo.png"),
				status: "added",
				additions: 0,
				deletions: 0,
				patch: null,
			};
			const large = {
				...changed("pattern-core/test/unit/data/big.json"),
				status: "added",
				additions: 4000,
				deletions: 0,
				patch: null,
			};

			expect(softFlags([image, large], [])).toEqual([
				{
					flag: "GitHub lists no patch for a file, as it is large: read it in the full diff",
					files: ["pattern-core/test/unit/data/big.json"],
					matches: [],
				},
			]);
		});
	});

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
				...changed("pattern-core/src/b.ts"),
				previousFilename: "pattern-core/src/a.ts",
				status: "renamed",
				additions: 0,
				deletions: 0,
				patch: null,
				baseSha: "1111111111111111111111111111111111111111",
			};

			expect(hardFlags([file])).toEqual([]);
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
				images: [],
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

	describe("given an image and other binary files", () => {
		it("lists the image, for the judge to look at", () => {
			const binary = { additions: 0, deletions: 0, patch: null };
			const files = [
				{ ...changed("assets/logo.png"), ...binary, status: "added" },
				{
					...changed("assets/icon.png"),
					...binary,
					previousFilename: "assets/old-icon.png",
					status: "renamed",
				},
				{ ...changed("assets/old.png"), ...binary, status: "removed" },
				{ ...changed("assets/decoder.wasm"), ...binary, status: "added" },
			];

			expect(factsOf(files, []).images).toEqual([
				"assets/logo.png",
				"assets/icon.png",
			]);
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
