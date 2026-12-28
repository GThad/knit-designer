/**
 * Names of the folders the repo's tools generate: dependencies, tsc's
 * declaration output, Vite, Electron Forge and Astro's build output, Astro's
 * generated types, Vitest and Playwright's reports, and Vitest's benchmark
 * results.
 *
 * `pnpm clean` runs `pnpm purge` first, which removes the installed packages
 * from node_modules without following Windows junctions into their targets,
 * but keeps the tools' caches stored there (`.vite/`, `.cache/` and so on).
 * Removing node_modules here takes away what is left.
 */
const GENERATED_FOLDERS = new Set([
	"node_modules",
	".tsbuild",
	".vite",
	".astro",
	"out",
	"dist",
	"test-results",
	"playwright-report",
	"coverage",
	"bench-results",
]);

const GENERATED_FILE_SUFFIX = ".tsbuildinfo";

/**
 * Picks the generated entries out of git's list of ignored files, as
 * `git ls-files --others --ignored --exclude-standard --directory` prints it:
 * paths relative to the repository root, folders ending in `/`, and an ignored
 * folder listed once rather than file by file.
 *
 * An entry is picked only when its own name is a generated one. An ignored
 * folder holding a generated name further down, such as a local `.idea/` with
 * a `dist/` inside, is listed as `.idea/` and so is left alone.
 */
export function generatedEntries(ignored: readonly string[]): string[] {
	return ignored.filter((entry) => {
		if (entry.endsWith("/")) {
			const name = entry.slice(0, -1).split("/").at(-1) ?? "";
			return GENERATED_FOLDERS.has(name);
		}
		return entry.endsWith(GENERATED_FILE_SUFFIX);
	});
}
