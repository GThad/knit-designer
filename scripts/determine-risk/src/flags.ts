// The deterministic signals of a pull request's diff: hard flags that make it
// high risk by themselves, and soft flags and facts that go to the judge.

const TEST_FILE = /(?:^|\/)test\//u;
const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/u;
const FILE_FORMAT_FILE = /^pattern-core\/src\/(?:model\/schema|file)\//u;
const PUBLIC_ENTRY = "pattern-core/src/index.ts";
const PUBLIC_SOURCE = /^pattern-core\/src\//u;
const MAX_MATCHES = 8;
const AREA_DEPTH = 3;

const SUPPRESSION = /biome-ignore|@ts-ignore|@ts-expect-error|@ts-nocheck/u;
const SKIPPED_TEST =
	/\.(?:skip|only|todo)\s*\(|\b(?:xit|xdescribe|xtest)\s*\(/u;
const DYNAMIC_CODE =
	/\beval\s*\(|\bnew\s+Function\b|dangerouslySetInnerHTML|\.innerHTML\b|insertAdjacentHTML|document\.write\b/u;
const SENSITIVE_API =
	/\bfetch\s*\(|\bWebSocket\b|\bXMLHttpRequest\b|node:(?:fs|child_process|net|http|https)\b|\bprocess\.|from\s+["']electron["']|\blocalStorage\b|\bsessionStorage\b|\bimport\s*\(/u;
const ASSERTION = /\b(?:expect|it|test)(?:\.\w+)*\s*\(/u;
const EXPORT_BLOCK = /export\s+(?:type\s+)?\{(?<names>[^}]*)\}/gu;
const EXPORT_DECLARATION =
	/export\s+(?:declare\s+)?(?:const|let|function|class|interface|type|enum)\s+(?<name>\w+)/gu;
const SPECIFIER_TYPE_PREFIX = /^type\s+/u;
const SPECIFIER_ALIAS = /\s+as\s+/u;

/** One changed file of a pull request, as GitHub's files API lists it. */
interface ChangedFile {
	readonly filename: string;
	readonly previousFilename?: string;
	readonly status: string;
	readonly additions: number;
	readonly deletions: number;
	/** Missing for a binary file, and for a diff too large to list. */
	readonly patch?: string;
}

/** A pattern in the diff that the judge should look at, and the files it is in. */
interface SoftFlag {
	readonly flag: string;
	readonly files: readonly string[];
	/** What matched, where the flag has something to say beyond the files. */
	readonly matches?: readonly string[];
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
	readonly dependents: readonly Dependents[];
}

/** What the gate finds out about a pull request without asking the judge. */
interface Signals {
	readonly hard: readonly string[];
	readonly soft: readonly SoftFlag[];
	readonly facts: Facts;
}

const isTestFile = (file: string): boolean => TEST_FILE.test(file);
const isCodeFile = (file: string): boolean => CODE_FILE.test(file);

/** The patch's lines that start with the given sign, without it. */
const patchLines = (file: ChangedFile, sign: "+" | "-"): string[] =>
	(file.patch ?? "")
		.split("\n")
		.filter((line) => line.startsWith(sign))
		.map((line) => line.slice(1));

const addedLines = (file: ChangedFile): string[] => patchLines(file, "+");
const removedLines = (file: ChangedFile): string[] => patchLines(file, "-");

const countMatching = (lines: readonly string[], pattern: RegExp): number =>
	lines.filter((line) => pattern.test(line)).length;

const flagWhere = (
	flag: string,
	files: readonly ChangedFile[],
	matchesFile: (file: ChangedFile) => boolean,
): SoftFlag[] => {
	const matching = files.filter(matchesFile).map((file) => file.filename);
	if (matching.length === 0) {
		return [];
	}
	return [{ flag, files: matching }];
};

const addsPattern =
	(pattern: RegExp, includeTests: boolean) =>
	(file: ChangedFile): boolean =>
		isCodeFile(file.filename) &&
		(includeTests || !isTestFile(file.filename)) &&
		countMatching(addedLines(file), pattern) > 0;

/** The exported names that a file's added or removed lines mention. */
const namesMentioned = (
	file: ChangedFile,
	names: readonly string[],
): string[] => {
	if (names.length === 0) {
		return [];
	}
	const mention = new RegExp(`\\b(?:${names.join("|")})\\b`, "gu");
	const text = [...addedLines(file), ...removedLines(file)].join("\n");
	return [...new Set(text.match(mention) ?? [])];
};

const publicNamesTouched = (
	files: readonly ChangedFile[],
	publicNames: readonly string[],
): SoftFlag[] => {
	const touched = files
		.filter(
			(file) =>
				PUBLIC_SOURCE.test(file.filename) &&
				file.filename !== PUBLIC_ENTRY &&
				!isTestFile(file.filename),
		)
		.map((file) => ({
			file: file.filename,
			names: namesMentioned(file, publicNames),
		}))
		.filter(({ names }) => names.length > 0);
	if (touched.length === 0) {
		return [];
	}
	return [
		{
			flag: "A changed line mentions a name that pattern-core exports",
			files: touched.map(({ file }) => file),
			matches: [...new Set(touched.flatMap(({ names }) => names))].slice(
				0,
				MAX_MATCHES,
			),
		},
	];
};

/** The directory of a file, to three levels, as the area it belongs to. */
const areaOf = (file: string): string =>
	file.split("/").slice(0, -1).slice(0, AREA_DEPTH).join("/") || ".";

const areasOf = (files: readonly ChangedFile[]): Facts["areas"] => {
	const byArea = new Map<string, { files: number; lines: number }>();
	for (const file of files) {
		const area = areaOf(file.filename);
		const soFar = byArea.get(area) ?? { files: 0, lines: 0 };
		byArea.set(area, {
			files: soFar.files + 1,
			lines: soFar.lines + file.additions + file.deletions,
		});
	}
	return [...byArea].map(([area, { files: count, lines }]) => ({
		area,
		files: count,
		lines,
	}));
};

const sum = (numbers: readonly number[]): number =>
	numbers.reduce((total, number) => total + number, 0);

/**
 * The names a module exports, from its source: the `export { a, b as c }`
 * lists and the exported declarations.
 *
 * @param source - The module's source text.
 * @returns The exported names, once each.
 */
const exportedNames = (source: string): string[] => {
	const listed = [...source.matchAll(EXPORT_BLOCK)].flatMap((match) => {
		const { names = "" } = match.groups ?? {};
		return names
			.split(",")
			.map((specifier) => specifier.trim().replace(SPECIFIER_TYPE_PREFIX, ""))
			.filter((specifier) => specifier !== "")
			.map((specifier) => specifier.split(SPECIFIER_ALIAS).at(-1) ?? specifier);
	});
	const declared = [...source.matchAll(EXPORT_DECLARATION)]
		.map(({ groups = {} }) => groups)
		.map(({ name = "" }) => name)
		.filter((name) => name !== "");
	return [...new Set([...listed, ...declared])];
};

/**
 * The names that pattern-core exports, from the sources of the base branch.
 *
 * @param sources - The TypeScript sources of the base branch, by path.
 * @returns The exported names, none if the entry point isn't among the sources.
 */
export const publicNamesOf = (sources: ReadonlyMap<string, string>): string[] =>
	exportedNames(sources.get(PUBLIC_ENTRY) ?? "");

/**
 * What makes a pull request high risk by itself, one sentence per reason: a
 * deleted test file, and a file whose changes the gate can't inspect.
 *
 * @param files - The pull request's changed files.
 * @returns The reasons, none if there is no hard flag.
 */
export const hardFlags = (files: readonly ChangedFile[]): string[] => {
	const deletedTests = files
		.filter((file) => file.status === "removed" && isTestFile(file.filename))
		.map((file) => `It deletes the test file ${file.filename}.`);
	const uninspectable = files
		.filter(
			(file) =>
				file.patch === undefined &&
				!(
					file.status === "renamed" &&
					file.additions === 0 &&
					file.deletions === 0
				),
		)
		.map(
			(file) =>
				`It changes ${file.filename}, whose changes can't be inspected (binary, generated or too large).`,
		);
	return [...deletedTests, ...uninspectable];
};

/**
 * The patterns in the diff that the judge should look at, each with the files
 * it is in.
 *
 * @param files - The pull request's changed files.
 * @param publicNames - The names that pattern-core's entry point exports.
 * @returns The flags that apply, in a fixed order.
 */
export const softFlags = (
	files: readonly ChangedFile[],
	publicNames: readonly string[],
): SoftFlag[] => [
	...flagWhere(
		"A suppression of lint or type checks is added",
		files,
		addsPattern(SUPPRESSION, true),
	),
	...flagWhere(
		"A test is skipped, focused or marked as todo",
		files,
		addsPattern(SKIPPED_TEST, true),
	),
	...flagWhere(
		"Dynamic code or markup is added",
		files,
		addsPattern(DYNAMIC_CODE, true),
	),
	...flagWhere(
		"An API that reaches outside the code is added (network, file system, process, storage, Electron, dynamic import)",
		files,
		addsPattern(SENSITIVE_API, false),
	),
	...publicNamesTouched(files, publicNames),
	...flagWhere(
		"A file of the pattern file format's schema or reading and writing changes",
		files,
		(file) => FILE_FORMAT_FILE.test(file.filename),
	),
	...flagWhere("A file is renamed", files, (file) => file.status === "renamed"),
];

/**
 * The numbers about a pull request that the judge would otherwise have to
 * find itself.
 *
 * @param files - The pull request's changed files.
 * @param dependents - How many files import each changed file.
 * @returns The facts.
 */
export const factsOf = (
	files: readonly ChangedFile[],
	dependents: readonly Dependents[],
): Facts => {
	const tests = files.filter((file) => isTestFile(file.filename));
	const sources = files.filter(
		(file) => isCodeFile(file.filename) && !isTestFile(file.filename),
	);
	return {
		areas: areasOf(files),
		addedSourceLines: sum(sources.map((file) => file.additions)),
		addedTestLines: sum(tests.map((file) => file.additions)),
		addedAssertions: sum(
			tests.map((file) => countMatching(addedLines(file), ASSERTION)),
		),
		removedAssertions: sum(
			tests.map((file) => countMatching(removedLines(file), ASSERTION)),
		),
		dependents,
	};
};

/**
 * Everything the gate can tell about a pull request from its diff, without a
 * model.
 *
 * @param files - The pull request's changed files.
 * @param publicNames - The names that pattern-core's entry point exports.
 * @param dependents - How many files import each changed file.
 * @returns The hard flags, soft flags and facts.
 */
export const signalsOf = (
	files: readonly ChangedFile[],
	publicNames: readonly string[],
	dependents: readonly Dependents[],
): Signals => ({
	hard: hardFlags(files),
	soft: softFlags(files, publicNames),
	facts: factsOf(files, dependents),
});

export type { ChangedFile, Dependents, Facts, Signals, SoftFlag };
export { exportedNames };
