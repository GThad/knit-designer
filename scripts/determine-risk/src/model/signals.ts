// What the gate knows about a pull request: the files it changes, and the
// signals found in them.

/** One changed file of a pull request, as GitHub's files API lists it. */
interface ChangedFile {
	readonly filename: string;
	/** The file's name before the change: `filename`, unless it was renamed. */
	readonly previousFilename: string;
	readonly status: string;
	readonly additions: number;
	readonly deletions: number;
	/** `null` for a binary file, and for a diff too large to list. */
	readonly patch: string | null;
	/** The blob of the file's contents after the change, `null` if not listed. */
	readonly sha: string | null;
	/** The blob of `previousFilename` on the base branch, `null` if it has none. */
	readonly baseSha: string | null;
}

/** A pattern in the diff that the judge should look at, and the files it is in. */
interface SoftFlag {
	readonly flag: string;
	readonly files: readonly string[];
	/** What matched, where the flag has something to say beyond the files. */
	readonly matches: readonly string[];
}

/** How many source and test files import a changed file, directly or not. */
interface Dependents {
	readonly file: string;
	readonly sourceDependents: number;
	readonly testDependents: number;
}

/** The numbers about a pull request that the judge would otherwise have to find. */
interface Facts {
	readonly areas: readonly {
		readonly area: string;
		readonly files: number;
		readonly lines: number;
	}[];
	readonly addedSourceLines: number;
	readonly addedTestLines: number;
	readonly addedAssertions: number;
	readonly removedAssertions: number;
	/** The images added or changed, which the judge is given to look at. */
	readonly images: readonly string[];
	readonly dependents: readonly Dependents[];
}

/** What the gate finds out about a pull request without asking the judge. */
interface Signals {
	readonly hard: readonly string[];
	readonly soft: readonly SoftFlag[];
	readonly facts: Facts;
}

export type { ChangedFile, Dependents, Facts, Signals, SoftFlag };
