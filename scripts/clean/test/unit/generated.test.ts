import { describe, expect, it } from "vitest";
import { generatedEntries } from "../../src/generated.ts";

describe("generatedEntries", () => {
	it("picks build and test output folders at any depth", () => {
		const ignored = [
			".tsbuild/",
			"knit-designer-desktop/.vite/",
			"knit-designer-desktop/out/",
			"knit-designer-desktop/test-results/",
			"knit-designer-desktop/playwright-report/",
			"pattern-core/dist/",
			"pattern-core/coverage/",
			"pattern-core/bench-results/",
			"pattern-core/test/.tsbuild/",
			"docs/.astro/",
			"docs/dist/",
		];
		expect(generatedEntries(ignored)).toEqual(ignored);
	});

	it("picks tsbuildinfo files", () => {
		expect(
			generatedEntries(["tsconfig.tsbuildinfo", "pattern-core/a.tsbuildinfo"]),
		).toEqual(["tsconfig.tsbuildinfo", "pattern-core/a.tsbuildinfo"]);
	});

	it("picks node_modules folders", () => {
		expect(
			generatedEntries(["node_modules/", "pattern-core/node_modules/"]),
		).toEqual(["node_modules/", "pattern-core/node_modules/"]);
	});

	it("keeps local ignored files, including folders holding generated names", () => {
		expect(
			generatedEntries([
				".env",
				".env.local",
				".claude/settings.local.json",
				".idea/",
				".cache/",
				"debug.log",
			]),
		).toEqual([]);
	});

	it("matches folder names only as folders and whole names", () => {
		expect(
			generatedEntries(["notes/out", "layout/", "dist-old/", "my.coverage/"]),
		).toEqual([]);
	});
});
