import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ownedFiles, parseCodeowners } from "../../src/codeowners.ts";

function owned(codeowners: string, files: readonly string[]): string[] {
	return ownedFiles(parseCodeowners(codeowners), files);
}

describe("ownedFiles patterns", () => {
	it("owns everything under an anchored directory, and nothing outside it", () => {
		expect(
			owned("/.github/ @owner", [
				".github/CODEOWNERS",
				".github/workflows/code-checks.yml",
				"docs/.github/notes.md",
				".githubx",
			]),
		).toEqual([".github/CODEOWNERS", ".github/workflows/code-checks.yml"]);
	});

	it("matches an unanchored name at any depth", () => {
		expect(
			owned("package.json @owner", [
				"package.json",
				"pattern-core/package.json",
				"package.json.bak",
			]),
		).toEqual(["package.json", "pattern-core/package.json"]);
	});

	it("anchors a pattern with a slash in the middle", () => {
		expect(
			owned("docs/format-spec.md @owner", [
				"docs/format-spec.md",
				"pattern-core/docs/format-spec.md",
			]),
		).toEqual(["docs/format-spec.md"]);
	});

	it("keeps * and ? within one path segment", () => {
		expect(
			owned("/app/*.config.ts @owner\n/a?c @owner", [
				"app/vite.config.ts",
				"app/src/vite.config.ts",
				"abc",
				"a/c",
			]),
		).toEqual(["app/vite.config.ts", "abc"]);
	});

	it("lets ** span any number of segments", () => {
		expect(
			owned("/src/**/ipc.ts @owner\n**/secret @owner\n/out/** @owner", [
				"src/ipc.ts",
				"src/a/b/ipc.ts",
				"x/y/secret",
				"out/a/b",
				"srcx/ipc.ts",
			]),
		).toEqual(["src/ipc.ts", "src/a/b/ipc.ts", "x/y/secret", "out/a/b"]);
	});
});

describe("ownedFiles edge cases and rule order", () => {
	it("owns the files under a directory named without a trailing slash", () => {
		expect(owned("/scripts @owner", ["scripts/clean/src/clean.ts"])).toEqual([
			"scripts/clean/src/clean.ts",
		]);
	});

	it("treats the pattern's dots and other characters literally", () => {
		expect(owned("/a.b @owner", ["a.b", "axb"])).toEqual(["a.b"]);
	});
	it("lets the last matching rule decide, so a rule without owners releases files", () => {
		expect(
			owned("/docs/ @owner\n/docs/ideas.md", [
				"docs/format-spec.md",
				"docs/ideas.md",
			]),
		).toEqual(["docs/format-spec.md"]);
	});

	it("skips comments and blank lines", () => {
		const codeowners = "# A comment\n\n/a @owner # trailing comment\n";
		expect(parseCodeowners(codeowners)).toHaveLength(1);
		expect(owned(codeowners, ["a"])).toEqual(["a"]);
	});

	it("doesn't count a trailing comment as an owner", () => {
		expect(owned("/a # no owners here", ["a"])).toEqual([]);
	});
});

describe("the repository's CODEOWNERS", () => {
	const codeowners = readFileSync(
		join(import.meta.dirname, "../../../../.github/CODEOWNERS"),
		"utf8",
	);

	it("owns the gate itself and the files the gate guards", () => {
		const files = [
			".github/CODEOWNERS",
			".github/workflows/determine-automerge-status.yml",
			".github/agent-prompts/determine-risk.md",
			"scripts/determine-risk/src/codeowners.ts",
			"AGENTS.md",
			"pnpm-lock.yaml",
			"knit-designer-desktop/package.json",
			"knit-designer-desktop/src/main/main.ts",
			"knit-designer-desktop/src/preload/preload.ts",
			"knit-designer-desktop/src/shared/ipc.ts",
			"knit-designer-desktop/vite.forge.config.ts",
			"knit-designer-desktop/test/tsconfig.json",
			"pattern-core/vitest.config.ts",
			"pattern-core/src/serialize.ts",
			"docs/astro.config.ts",
		];
		expect(owned(codeowners, files)).toEqual(files);
	});

	it("leaves renderer code, tests and other docs to the agentic check", () => {
		expect(
			owned(codeowners, [
				"knit-designer-desktop/src/renderer/app.tsx",
				"knit-designer-desktop/test/unit/ipc.test.ts",
				"pattern-core/test/unit/parse.test.ts",
				"docs/src/content/docs/user/index.md",
				"pattern-core/README.md",
			]),
		).toEqual([]);
	});
});
