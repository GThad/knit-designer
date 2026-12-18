import { describe, expect, it } from "vitest";
import { inlineExceptions } from "../../src/inline.ts";

// Fixtures are joined from one string per line: the scanner skips a
// suppression comment quoted in a string, so this file's own report stays
// empty.
const source = (...lines: string[]): string => lines.join("\n");

/** The 1-based line of `text` that holds `needle`. */
const lineOf = (text: string, needle: string): number =>
	text.split("\n").findIndex((line) => line.includes(needle)) + 1;

describe("inlineExceptions for Biome and TypeScript", () => {
	it("reads a biome-ignore comment's category and reason", () => {
		const text = source(
			"const a = 1;",
			"// biome-ignore lint/style/useNamingConvention: the spec names it.",
			"const first_row = 2;",
		);
		expect(inlineExceptions("src/a.ts", text)).toEqual([
			{
				file: "src/a.ts",
				line: 2,
				tool: "Biome",
				what: "biome-ignore lint/style/useNamingConvention",
				reason: "the spec names it.",
			},
		]);
	});

	it("reads file-wide and range suppressions, and JSX comments", () => {
		const text = source(
			"/* biome-ignore-all lint/style/noDefaultExport: config file */",
			"// biome-ignore-start format: aligned table",
			"// biome-ignore-end format: aligned table",
			"{/* biome-ignore lint/a11y/useAltText: decorative */}",
		);
		expect(
			inlineExceptions("a.tsx", text).map(({ what, reason }) => [what, reason]),
		).toEqual([
			["biome-ignore-all lint/style/noDefaultExport", "config file"],
			["biome-ignore-start format", "aligned table"],
			["biome-ignore lint/a11y/useAltText", "decorative"],
		]);
	});

	it("reads TypeScript directives, with or without a reason", () => {
		const text = source(
			"// @ts-nocheck",
			"\t// @ts-expect-error -- the types lag the runtime",
			"/* @ts-ignore: legacy */",
		);
		expect(
			inlineExceptions("a.ts", text).map(({ tool, what, reason }) => [
				tool,
				what,
				reason,
			]),
		).toEqual([
			["TypeScript", "@ts-nocheck", ""],
			["TypeScript", "@ts-expect-error", "the types lag the runtime"],
			["TypeScript", "@ts-ignore", "legacy"],
		]);
	});
});

describe("inlineExceptions for Knip, and in strings", () => {
	it("reads Knip's export tags in JSDoc comments", () => {
		const text = source(
			"/** @public used by the website */",
			"/**",
			" * Parses a pattern.",
			" * @internal",
			" */",
		);
		expect(
			inlineExceptions("a.ts", text).map(({ line, what, reason }) => [
				line,
				what,
				reason,
			]),
		).toEqual([
			[1, "@public", "used by the website"],
			[lineOf(text, "@internal"), "@internal", ""],
		]);
	});

	it("ignores suppressions quoted in strings and tags in prose", () => {
		const text = source(
			'const text = "// biome-ignore lint/x/y: quoted";',
			"const other = '/* @ts-ignore */';",
			"// Mentions @public in a line comment, not JSDoc.",
			"/** Emails a@public.example */",
		);
		expect(inlineExceptions("a.ts", text)).toEqual([]);
	});
});
