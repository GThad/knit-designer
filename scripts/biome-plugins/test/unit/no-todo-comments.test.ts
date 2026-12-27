import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const PLUGIN = fileURLToPath(
	new URL("../../src/no-todo-comments.ts", import.meta.url),
);
const BIOME = fileURLToPath(
	new URL("../../node_modules/@biomejs/biome/bin/biome", import.meta.url),
);

interface Position {
	readonly line: number;
	readonly column: number;
}

interface BiomeReport {
	readonly diagnostics: readonly {
		readonly message: string;
		readonly location: { readonly start: Position; readonly end: Position };
	}[];
}

interface Reported {
	readonly message: string;
	// The source text the diagnostic highlights.
	readonly text: string;
}

// Lints one file with only this plugin, through Biome's CLI as `pnpm check`
// runs it, and returns what each diagnostic highlights. Sources are ASCII, so
// Biome's columns are string indices.
function lint(fileName: string, source: string): Reported[] {
	const directory = mkdtempSync(join(tmpdir(), "no-todo-comments-"));
	try {
		writeFileSync(
			join(directory, "biome.json"),
			JSON.stringify({ plugins: [PLUGIN] }),
		);
		writeFileSync(join(directory, fileName), source);
		const result = spawnSync(
			process.execPath,
			[
				BIOME,
				"lint",
				"--only=plugin",
				"--reporter=json",
				`--config-path=${directory}`,
				join(directory, fileName),
			],
			{ encoding: "utf8" },
		);
		const report = JSON.parse(result.stdout) as BiomeReport;
		const lines = source.split("\n");
		function offset({ line, column }: Position): number {
			return lines
				.slice(0, line - 1)
				.reduce((total, previous) => total + previous.length + 1, column - 1);
		}
		return report.diagnostics.map(({ message, location: { start, end } }) => ({
			message,
			text: source.slice(offset(start), offset(end)),
		}));
	} finally {
		rmSync(directory, { recursive: true });
	}
}

describe("noTodoComments", () => {
	describe.each([
		["a comment without a marker", "example.ts", "// Adds two rows.\n"],
		["a marker in a string", "example.ts", 'export const a = "TODO";\n'],
		[
			"a marker in a template literal",
			"example.ts",
			"export const a = `FIXME`;\n",
		],
		[
			"a marker in JSX text",
			"example.tsx",
			"export const A = () => <p>TODO</p>;\n",
		],
		["a marker inside a word", "example.ts", "// Post it on mastodon.\n"],
		["a hyphenated to-do", "example.ts", "// Keep a to-do list.\n"],
	])("given %s", (_given, fileName, source) => {
		it("reports nothing", () => {
			const reported = lint(fileName, source);

			expect(reported).toEqual([]);
		});
	});

	describe("given a line comment with a marker", () => {
		it("reports the comment, saying to open an issue", () => {
			const reported = lint(
				"example.ts",
				"// TODO: rename\nexport const a = 1;\n",
			);

			expect(reported).toEqual([
				{
					message:
						"Track this work in a GitHub issue instead of a TODO, FIXME or XXX comment.",
					text: "// TODO: rename",
				},
			]);
		});
	});

	describe.each([
		[
			"a marker in lower case",
			"example.ts",
			"// todo: rename\nexport const a = 1;\n",
			"// todo: rename",
		],
		[
			"a FIXME comment",
			"example.ts",
			"// FIXME rounds down\nexport const a = 1;\n",
			"// FIXME rounds down",
		],
		[
			"an XXX comment",
			"example.ts",
			"// XXX slow\nexport const a = 1;\n",
			"// XXX slow",
		],
		[
			"a comment after code on its line",
			"example.ts",
			"export const a = 1; // TODO rename\n",
			"// TODO rename",
		],
		[
			"a comment inside a function",
			"example.ts",
			"export const f = (): void => {\n\t// TODO fill in\n};\n",
			"// TODO fill in",
		],
		[
			"a comment at the end of the file",
			"example.ts",
			"export const a = 1;\n// TODO more\n",
			"// TODO more",
		],
		[
			"a doc comment",
			"example.ts",
			"/** TODO describe */\nexport const a = 1;\n",
			"/** TODO describe */",
		],
		[
			"a JSX comment",
			"example.tsx",
			"export const A = () => <p>{/* TODO label */}</p>;\n",
			"/* TODO label */",
		],
		[
			"a comment in a declaration file",
			"example.d.ts",
			"// TODO narrow\nexport declare const a: number;\n",
			"// TODO narrow",
		],
		[
			"a comment in a script",
			"example.cjs",
			"// TODO port\nmodule.exports = 1;\n",
			"// TODO port",
		],
	])("given %s", (_given, fileName, source, comment) => {
		it("reports the comment", () => {
			const reported = lint(fileName, source);

			expect(reported.map(({ text }) => text)).toEqual([comment]);
		});
	});

	describe("given a block comment over several lines", () => {
		it("reports the whole comment", () => {
			const reported = lint(
				"example.ts",
				"/*\n * TODO: rename\n */\nexport const a = 1;\n",
			);

			expect(reported.map(({ text }) => text)).toEqual([
				"/*\n * TODO: rename\n */",
			]);
		});
	});

	describe("given several comments with markers", () => {
		it("reports each comment", () => {
			const reported = lint(
				"example.ts",
				"// TODO one\nexport const a = 1; // FIXME two\n",
			);

			expect(reported.map(({ text }) => text)).toEqual([
				"// TODO one",
				"// FIXME two",
			]);
		});
	});
});
