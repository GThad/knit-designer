import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { configExceptions, isConfigFile } from "../../src/config.ts";

// Fixtures are files named unlike the configs they stand for, so that
// neither Biome nor the report itself reads them as real configs.
const fixture = (name: string): string =>
	readFileSync(join(import.meta.dirname, "../fixtures", name), "utf8");

/** The 1-based line of `text` that holds `needle`. */
const lineOf = (text: string, needle: string): number =>
	text.split("\n").findIndex((line) => line.includes(needle)) + 1;

const summary = (file: string, text: string): [number, string, string][] =>
	configExceptions(file, text).map(({ line, what, reason }) => [
		line,
		what,
		reason,
	]);

describe("isConfigFile", () => {
	it("picks the Biome, TypeScript and Knip configs and package.json", () => {
		expect(
			[
				"biome.jsonc",
				"app/tsconfig.main.json",
				"knip.json",
				"app/package.json",
				"app/settings.json",
			].map(isConfigFile),
		).toEqual([true, true, true, true, false]);
	});
});

describe("configExceptions in a Biome config", () => {
	it("reports excluded paths, and rules below error level with their reasons", () => {
		const text = fixture("biome-top-level.jsonc");
		expect(summary("biome.jsonc", text)).toEqual([
			[
				lineOf(text, "!docs"),
				"excludes docs from every check",
				"Imported material, not code.",
			],
			[lineOf(text, "nursery"), "nursery warn", ""],
			[
				lineOf(text, "noConsole"),
				"suspicious/noConsole off",
				"Logs are the output.",
			],
		]);
	});

	it("reports each override's exceptions with the files it covers", () => {
		const text = fixture("biome-overrides.jsonc");
		expect(summary("biome.jsonc", text)).toEqual([
			[
				lineOf(text, "noDefaultExport"),
				"style/noDefaultExport off for *.config.ts",
				"Tools load configs by their default export.",
			],
			[lineOf(text, "gen/**"), "formatter off for gen/**", ""],
		]);
	});

	it("rejects a file that isn't valid JSON with comments", () => {
		expect(() => configExceptions("biome.json", "{ nope")).toThrow(
			"biome.json: not valid JSON with comments",
		);
	});
});

describe("configExceptions in a tsconfig", () => {
	it("reports strictness options set below their strictest value", () => {
		const text = fixture("typescript.jsonc");
		expect(summary("tsconfig.json", text)).toEqual([
			[lineOf(text, "Locals"), "noUnusedLocals: false", "Generated code."],
			[lineOf(text, "Unreachable"), "allowUnreachableCode: true", ""],
		]);
	});
});

describe("configExceptions in a Knip config", () => {
	it("reports ignore and exclude entries and lowered rules, in workspaces too", () => {
		const text = fixture("knip-config.jsonc");
		expect(summary("knip.jsonc", text)).toEqual([
			[lineOf(text, '"dep"'), "ignoreDependencies: dep", "Loaded by name."],
			[lineOf(text, "UsedInFile"), "ignoreExportsUsedInFile: true", ""],
			[lineOf(text, "warn"), "rules.types: warn", ""],
			[lineOf(text, '"gen"'), "workspaces.app.ignore: gen", ""],
		]);
	});

	it("reads the knip field of package.json and nothing else there", () => {
		const text = fixture("package-knip.json");
		expect(summary("package.json", text)).toEqual([
			[lineOf(text, '"knip"'), "exclude: types", ""],
		]);
	});
});
