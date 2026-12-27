import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { unownedPolicyFiles } from "../../src/completeness.ts";

describe("unownedPolicyFiles", () => {
	describe("given a new package whose configuration CODEOWNERS doesn't own", () => {
		it("lists that configuration, and not source files", () => {
			const codeowners = "/scripts/ @owner\npackage.json @owner";

			expect(
				unownedPolicyFiles(codeowners, [
					"tools/new/vite.config.ts",
					"tools/new/package.json",
					"tools/new/src/main.ts",
					"scripts/clean/vitest.config.ts",
				]),
			).toEqual(["tools/new/vite.config.ts"]);
		});
	});

	describe("given agent instructions, workflows and READMEs without an owner", () => {
		it("lists them", () => {
			expect(
				unownedPolicyFiles("/docs/ @owner", [
					"AGENTS.md",
					"tools/AGENTS.md",
					"CLAUDE.md",
					"README.md",
					"ci/build.yml",
					"ci/build.yaml",
				]),
			).toEqual([
				"AGENTS.md",
				"tools/AGENTS.md",
				"CLAUDE.md",
				"README.md",
				"ci/build.yml",
				"ci/build.yaml",
			]);
		});
	});

	describe("given what runs code on a machine", () => {
		it("lists editor and container settings, package manager files and shell scripts that nobody owns", () => {
			expect(
				unownedPolicyFiles("/docs/ @owner", [
					".vscode/tasks.json",
					".devcontainer/devcontainer.json",
					".npmrc",
					".pnpmfile.cjs",
					"deploy.sh",
					"tools/Dockerfile.dev",
					"Makefile",
					"tools/notes.txt",
				]),
			).toEqual([
				".vscode/tasks.json",
				".devcontainer/devcontainer.json",
				".npmrc",
				".pnpmfile.cjs",
				"deploy.sh",
				"tools/Dockerfile.dev",
				"Makefile",
			]);
		});
	});
});

describe("the repository's CODEOWNERS", () => {
	describe("given every tracked file", () => {
		it("owns each configuration file, manifest, workflow, agent instruction file and README", () => {
			const root = join(import.meta.dirname, "../../../..");
			const codeowners = readFileSync(join(root, ".github/CODEOWNERS"), "utf8");
			const tracked = execFileSync("git", ["ls-files", "-z"], {
				cwd: root,
				encoding: "utf8",
			})
				.split("\0")
				.filter((file) => file !== "");

			expect(unownedPolicyFiles(codeowners, tracked)).toEqual([]);
		});
	});
});
