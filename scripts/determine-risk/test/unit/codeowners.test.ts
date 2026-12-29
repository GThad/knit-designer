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
			".github/AGENTS.md",
			".github/pull_request_template.md",
			".github/workflows/determine-automerge-status.yml",
			".github/agent-prompts/determine-risk.md",
			"scripts/determine-risk/src/codeowners.ts",
			"AGENTS.md",
			"CLAUDE.md",
			"pattern-core/test/AGENTS.md",
			"CODING_CONVENTIONS.md",
			".claude/settings.json",
			".mcp.json",
			".vscode/tasks.json",
			".devcontainer/devcontainer.json",
			".npmrc",
			".pnpmfile.cjs",
			"deploy.sh",
			".github/ISSUE_TEMPLATE/config.yml",
			".github/ISSUE_TEMPLATE/issue.md",
			".editorconfig",
			".nvmrc",
			"pnpm-lock.yaml",
			"knit-designer-desktop/package.json",
			"knit-designer-desktop/index.html",
			"knit-designer-desktop/vite.forge.config.ts",
			"knit-designer-desktop/test/tsconfig.json",
			"pattern-core/vitest.config.ts",
		];
		expect(owned(codeowners, files)).toEqual(files);
	});

	it("owns what is public: READMEs, the docs and pattern-core's entry point", () => {
		const files = [
			"README.md",
			"pattern-core/README.md",
			"docs/src/content/docs/user/index.md",
			"docs/astro.config.ts",
			"pattern-core/src/index.ts",
		];
		expect(owned(codeowners, files)).toEqual(files);
	});

	it("leaves source files, tests and test data to the judge", () => {
		expect(
			owned(codeowners, [
				"knit-designer-desktop/src/renderer/app.tsx",
				"knit-designer-desktop/src/main/main.ts",
				"knit-designer-desktop/src/preload/preload.ts",
				"knit-designer-desktop/src/shared/ipc.ts",
				"knit-designer-desktop/test/unit/ipc.test.ts",
				"pattern-core/src/file/read.ts",
				"pattern-core/src/file/model/schema/pattern.ts",
				"pattern-core/test/unit/file/read.test.ts",
				"pattern-core/test/unit/data/example-files/stockinette.json",
				"pattern-core/src/.hidden-helper.ts",
			]),
		).toEqual([]);
	});
});
