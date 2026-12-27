// Which files depend on a changed file, so the judge can see how far a change
// reaches. A file depends on the ones it imports, and on theirs in turn.

import { posix } from "node:path";
import type { Dependents } from "./model/signals.ts";
import { TEST_FILE } from "./utils.ts";

const IMPORT_SPECIFIER =
	/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](?<specifier>[^"']+)["']/gu;

/** A package's name for the import that reaches its entry file. */
const packageName = (specifier: string): string => {
	const [first = "", second = ""] = specifier.split("/");
	if (first.startsWith("@")) {
		return `${first}/${second}`;
	}
	return first;
};

/** The file a specifier of `file` imports, if it is one of the sources. */
const importedFile = (
	file: string,
	specifier: string,
	sources: ReadonlyMap<string, string>,
	entries: ReadonlyMap<string, string>,
): string | undefined => {
	if (specifier.startsWith(".")) {
		const path = posix.normalize(posix.join(posix.dirname(file), specifier));
		if (sources.has(path)) {
			return path;
		}
		return undefined;
	}
	return entries.get(packageName(specifier));
};

/** For each file, the files that import it directly. */
const importersOf = (
	sources: ReadonlyMap<string, string>,
	entries: ReadonlyMap<string, string>,
): Map<string, string[]> => {
	const importers = new Map<string, string[]>();
	for (const [file, text] of sources) {
		for (const match of text.matchAll(IMPORT_SPECIFIER)) {
			const { specifier = "" } = match.groups ?? {};
			const imported = importedFile(file, specifier, sources, entries);
			if (imported !== undefined && imported !== file) {
				importers.set(imported, [...(importers.get(imported) ?? []), file]);
			}
		}
	}
	return importers;
};

/** Every file that reaches `start` through imports, without `start` itself. */
const reaching = (
	start: string,
	importers: ReadonlyMap<string, readonly string[]>,
): Set<string> => {
	const seen = new Set<string>();
	const queue = [start];
	for (const next of queue) {
		for (const importer of importers.get(next) ?? []) {
			if (importer !== start && !seen.has(importer)) {
				seen.add(importer);
				queue.push(importer);
			}
		}
	}
	return seen;
};

/**
 * How many source files and how many test files depend on each changed file,
 * directly or through the files that import it.
 *
 * @param sources - The TypeScript sources of the base branch, by path.
 * @param entries - Each workspace package's name, and the path of its entry file.
 * @param changed - The paths of the changed files, as they are on the base branch.
 * @returns One entry per changed file that exists on the base branch.
 */
export const dependentsOf = (
	sources: ReadonlyMap<string, string>,
	entries: ReadonlyMap<string, string>,
	changed: readonly string[],
): Dependents[] => {
	const importers = importersOf(sources, entries);
	return changed
		.filter((file) => sources.has(file))
		.map((file) => {
			const dependents = [...reaching(file, importers)];
			return {
				file,
				sourceDependents: dependents.filter((path) => !TEST_FILE.test(path))
					.length,
				testDependents: dependents.filter((path) => TEST_FILE.test(path))
					.length,
			};
		});
};
