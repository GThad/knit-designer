const root = ".";

/**
 * The package a file belongs to: the deepest of `packageDirs` that holds it,
 * or `.` (the repository root) when none does.
 */
const packageOf = (file: string, packageDirs: readonly string[]): string => {
	let found = root;
	for (const dir of packageDirs) {
		if (
			dir !== root &&
			file.startsWith(`${dir}/`) &&
			dir.length > found.length
		) {
			found = dir;
		}
	}
	return found;
};

/** Packages in name order, with the repository root last. */
const byName = (a: string, b: string): number => {
	if (a === root || b === root) {
		return Number(a === root) - Number(b === root);
	}
	return a.localeCompare(b);
};

const describe = (exception: RuleException): string => {
	const location = `${exception.file}:${exception.line}`;
	const reason = exception.reason || "(no reason given)";
	return `  ${location}  ${exception.tool}: ${exception.what}\n      ${reason}`;
};

/** A place where a rule of the repo's checks is switched off or weakened. */
export interface RuleException {
	/** Path from the repository root. */
	readonly file: string;
	/** 1-based line number. */
	readonly line: number;
	/** The tool whose rule is affected: Biome, TypeScript or Knip. */
	readonly tool: string;
	/** What is switched off, e.g. `biome-ignore lint/style/useNamingConvention`. */
	readonly what: string;
	/** The justification written next to it, or `""` when there is none. */
	readonly reason: string;
}

/**
 * The report printed to the log: the total, then the exceptions of each
 * package (the repository root last), in file and line order.
 */
export const formatReport = (
	exceptions: readonly RuleException[],
	packageDirs: readonly string[],
): string => {
	const byPackage = new Map<string, RuleException[]>();
	const sorted = exceptions.toSorted(
		(a, b) => a.file.localeCompare(b.file) || a.line - b.line,
	);
	for (const exception of sorted) {
		const name = packageOf(exception.file, packageDirs);
		byPackage.set(name, [...(byPackage.get(name) ?? []), exception]);
	}
	const lines = [`Rule exceptions: ${exceptions.length}`];
	for (const name of [...byPackage.keys()].toSorted(byName)) {
		const inPackage = byPackage.get(name) ?? [];
		let label = name;
		if (name === root) {
			label = "repository root";
		}
		lines.push("", `${label}: ${inPackage.length}`, ...inPackage.map(describe));
	}
	return `${lines.join("\n")}\n`;
};
