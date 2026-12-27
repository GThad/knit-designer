// The deterministic signals of a pull request's diff: hard flags that make it
// high risk by themselves, and soft flags and facts that go to the judge.

import { createHash } from "node:crypto";
import type {
	ChangedFile,
	Dependents,
	Facts,
	Signals,
	SoftFlag,
} from "./model/signals.ts";
import { TEST_FILE } from "./utils.ts";

const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/u;
const FILE_FORMAT_FILE = /^pattern-core\/src\/(?:model\/schema|file)\//u;
const PUBLIC_ENTRY = "pattern-core/src/index.ts";
const PUBLIC_SOURCE = /^pattern-core\/src\//u;
const IMAGE_FILE = /\.(?:png|jpe?g|gif|webp|avif|ico)$/iu;
const EXAMPLE_FILE = /^pattern-core\/test\/unit\/data\/example-files\/[^/]+$/u;
const MAX_READABLE_LINES = 20_000;
/** Git's blob of an empty file: the SHA-1 of its header with no content. */
const EMPTY_BLOB = createHash("sha1").update("blob 0\0").digest("hex");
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

function isTestFile(file: string): boolean {
	return TEST_FILE.test(file);
}
function isCodeFile(file: string): boolean {
	return CODE_FILE.test(file);
}

/** The patch's lines that start with the given sign, without it. */
function patchLines(file: ChangedFile, sign: "+" | "-"): string[] {
	return (file.patch ?? "")
		.split("\n")
		.filter((line) => line.startsWith(sign))
		.map((line) => line.slice(1));
}

function addedLines(file: ChangedFile): string[] {
	return patchLines(file, "+");
}
function removedLines(file: ChangedFile): string[] {
	return patchLines(file, "-");
}

function countMatching(lines: readonly string[], pattern: RegExp): number {
	return lines.filter((line) => pattern.test(line)).length;
}

function flagWhere(
	flag: string,
	files: readonly ChangedFile[],
	matchesFile: (file: ChangedFile) => boolean,
): SoftFlag[] {
	const matching = files.filter(matchesFile).map((file) => file.filename);
	if (matching.length === 0) {
		return [];
	}
	return [{ flag, files: matching, matches: [] }];
}

/** Whether a code file's added lines match the pattern, tests included or not. */
function addsPattern(
	pattern: RegExp,
	includeTests: boolean,
): (file: ChangedFile) => boolean {
	return (file) =>
		isCodeFile(file.filename) &&
		(includeTests || !isTestFile(file.filename)) &&
		countMatching(addedLines(file), pattern) > 0;
}

/** The exported names that a file's added or removed lines mention. */
function namesMentioned(file: ChangedFile, names: readonly string[]): string[] {
	if (names.length === 0) {
		return [];
	}
	const mention = new RegExp(`\\b(?:${names.join("|")})\\b`, "gu");
	const text = [...addedLines(file), ...removedLines(file)].join("\n");
	return [...new Set(text.match(mention) ?? [])];
}

function publicNamesTouched(
	files: readonly ChangedFile[],
	publicNames: readonly string[],
): SoftFlag[] {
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
}

/** The directory of a file, to three levels, as the area it belongs to. */
function areaOf(file: string): string {
	return file.split("/").slice(0, -1).slice(0, AREA_DEPTH).join("/") || ".";
}

function areasOf(files: readonly ChangedFile[]): Facts["areas"] {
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
}

function isImage(file: ChangedFile): boolean {
	return IMAGE_FILE.test(file.filename);
}

/**
 * A file whose new contents GitHub can't show as text: no patch and no lines,
 * though its contents changed. The files API lists a pure rename and an empty
 * file the same way, text or not, so the blobs tell them apart: a rename
 * whose blob is the base's is unchanged, and an empty file is the empty blob.
 */
function isBinary(file: ChangedFile): boolean {
	return (
		file.patch === null &&
		file.additions === 0 &&
		file.deletions === 0 &&
		file.status !== "removed" &&
		file.sha !== EMPTY_BLOB &&
		(file.sha === null || file.sha !== file.baseSha)
	);
}

/** A file too large for GitHub to list its patch, which the full diff still has. */
function lacksPatch(file: ChangedFile): boolean {
	return file.patch === null && file.additions + file.deletions > 0;
}

function sum(numbers: readonly number[]): number {
	return numbers.reduce((total, number) => total + number, 0);
}

/**
 * The names a module exports, from its source: the `export { a, b as c }`
 * lists and the exported declarations.
 *
 * @param source - The module's source text.
 * @returns The exported names, once each.
 */
function exportedNames(source: string): string[] {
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
}

/**
 * The names that pattern-core exports, from the sources of the base branch.
 *
 * @param sources - The TypeScript sources of the base branch, by path.
 * @returns The exported names, none if the entry point isn't among the sources.
 */
export function publicNamesOf(sources: ReadonlyMap<string, string>): string[] {
	return exportedNames(sources.get(PUBLIC_ENTRY) ?? "");
}

/**
 * What makes a pull request high risk by itself, one sentence per reason: a
 * binary file that isn't an image, a file with more changed lines than can be
 * read, and a change to which example pattern files exist.
 *
 * @param files - The pull request's changed files.
 * @returns The reasons, none if there is no hard flag.
 */
export function hardFlags(files: readonly ChangedFile[]): string[] {
	const binaries = files
		.filter((file) => isBinary(file) && !isImage(file))
		.map(
			(file) =>
				`It changes ${file.filename}, a binary file that isn't an image, so its contents can't be inspected.`,
		);
	const tooLarge = files
		.filter((file) => file.additions + file.deletions > MAX_READABLE_LINES)
		.map(
			(file) =>
				`It changes more than ${MAX_READABLE_LINES} lines of ${file.filename}, too many to read.`,
		);
	const examples = files
		.filter(
			(file) =>
				file.status !== "modified" &&
				(EXAMPLE_FILE.test(file.filename) ||
					EXAMPLE_FILE.test(file.previousFilename)),
		)
		.map(
			(file) =>
				`It adds, removes or renames the example pattern file ${file.filename}.`,
		);
	return [...binaries, ...tooLarge, ...examples];
}

/**
 * The patterns in the diff that the judge should look at, each with the files
 * it is in.
 *
 * @param files - The pull request's changed files.
 * @param publicNames - The names that pattern-core's entry point exports.
 * @returns The flags that apply, in a fixed order.
 */
export function softFlags(
	files: readonly ChangedFile[],
	publicNames: readonly string[],
): SoftFlag[] {
	return [
		...flagWhere(
			"A test file is deleted: check whether what it tested is still tested",
			files,
			(file) => file.status === "removed" && isTestFile(file.filename),
		),
		...flagWhere(
			"GitHub lists no patch for a file, as it is large: read it in the full diff",
			files,
			lacksPatch,
		),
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
		...flagWhere(
			"A file is renamed",
			files,
			(file) => file.status === "renamed",
		),
	];
}

/**
 * The numbers about a pull request that the judge would otherwise have to
 * find itself.
 *
 * @param files - The pull request's changed files.
 * @param dependents - How many files import each changed file.
 * @returns The facts.
 */
export function factsOf(
	files: readonly ChangedFile[],
	dependents: readonly Dependents[],
): Facts {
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
		images: files
			.filter((file) => isBinary(file) && isImage(file))
			.map((file) => file.filename),
		dependents,
	};
}

/**
 * Everything the gate can tell about a pull request from its diff, without a
 * model.
 *
 * @param files - The pull request's changed files.
 * @param publicNames - The names that pattern-core's entry point exports.
 * @param dependents - How many files import each changed file.
 * @returns The hard flags, soft flags and facts.
 */
export function signalsOf(
	files: readonly ChangedFile[],
	publicNames: readonly string[],
	dependents: readonly Dependents[],
): Signals {
	return {
		hard: hardFlags(files),
		soft: softFlags(files, publicNames),
		facts: factsOf(files, dependents),
	};
}

export { exportedNames };
