import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { dependentsOf } from "./dependents.ts";
import { publicNamesOf, signalsOf } from "./flags.ts";
import type { ChangedFile } from "./model/signals.ts";

const TYPESCRIPT_FILE = /\.tsx?$/u;
const MAX_LISTING_BYTES = 67_108_864;

function isRecord(value: unknown): value is object {
	return typeof value === "object" && value !== null;
}

function field(record: object, key: string): unknown {
	return Reflect.get(record, key);
}

/** The value if it is a string, otherwise the fallback. */
function stringOr<Fallback extends string | null>(
	value: unknown,
	fallback: Fallback,
): string | Fallback {
	if (typeof value === "string") {
		return value;
	}
	return fallback;
}

/**
 * A changed file from one line of the files API's JSON, or an error, with the
 * blob its previous name has on the base branch.
 */
function changedFile(
	line: string,
	baseBlobs: ReadonlyMap<string, string>,
): ChangedFile {
	const json: unknown = JSON.parse(line);
	if (!isRecord(json)) {
		throw new Error(`Not a changed file of the files API: ${line}`);
	}
	const filename = field(json, "filename");
	const status = field(json, "status");
	const additions = field(json, "additions");
	const deletions = field(json, "deletions");
	if (
		typeof filename !== "string" ||
		typeof status !== "string" ||
		typeof additions !== "number" ||
		typeof deletions !== "number"
	) {
		throw new Error(`Not a changed file of the files API: ${line}`);
	}
	const previousFilename = stringOr(field(json, "previous_filename"), filename);
	return {
		filename,
		status,
		additions,
		deletions,
		previousFilename,
		patch: stringOr(field(json, "patch"), null),
		sha: stringOr(field(json, "sha"), null),
		baseSha: baseBlobs.get(previousFilename) ?? null,
	};
}

/** The checkout's tracked files, each with the blob of its contents. */
function trackedBlobs(repo: string): Map<string, string> {
	const entries = execFileSync("git", ["-C", repo, "ls-files", "-s", "-z"], {
		encoding: "utf8",
		maxBuffer: MAX_LISTING_BYTES,
	})
		.split("\0")
		.filter((entry) => entry !== "");
	// Each entry is "<mode> <blob> <stage>\t<path>".
	return new Map(
		entries.map((entry): [string, string] => {
			const tab = entry.indexOf("\t");
			return [entry.slice(tab + 1), entry.split(" ")[1] ?? ""];
		}),
	);
}

/** The entry file a package.json exposes as its "." export, with the package's name. */
function packageEntry(
	repo: string,
	file: string,
): [name: string, entry: string] | undefined {
	const manifest: unknown = JSON.parse(readFileSync(join(repo, file), "utf8"));
	if (!isRecord(manifest)) {
		return undefined;
	}
	const name = field(manifest, "name");
	const exported = field(manifest, "exports");
	const entry = isRecord(exported) && field(exported, ".");
	if (typeof name === "string" && typeof entry === "string") {
		return [name, join(dirname(file), entry)];
	}
	return undefined;
}

/** Prints the signals of the pull request whose files are on standard input. */
function main(): void {
	const {
		values: { repo: repoRoot },
	} = parseArgs({ options: { repo: { type: "string" } } });

	if (repoRoot === undefined) {
		process.stderr.write(
			"determine-risk: give the base branch's checkout with --repo.\n",
		);
		process.exitCode = 1;
	} else {
		const blobs = trackedBlobs(repoRoot);
		// One JSON object per line, as `gh api --paginate --jq '.[]'` prints them.
		const files = readFileSync(process.stdin.fd, "utf8")
			.split("\n")
			.filter((line) => line !== "")
			.map((line) => changedFile(line, blobs));
		const tracked = [...blobs.keys()];
		const sources = new Map<string, string>(
			tracked
				.filter((file) => TYPESCRIPT_FILE.test(file))
				.map((file): [string, string] => [
					file,
					readFileSync(join(repoRoot, file), "utf8"),
				]),
		);
		const entries = new Map<string, string>(
			tracked
				.filter((file) => file.endsWith("package.json"))
				.flatMap((file) => {
					const entry = packageEntry(repoRoot, file);
					if (entry === undefined) {
						return [];
					}
					return [entry];
				}),
		);
		const dependents = dependentsOf(
			sources,
			entries,
			files.map((file) => file.previousFilename),
		);
		process.stdout.write(
			`${JSON.stringify(signalsOf(files, publicNamesOf(sources), dependents))}\n`,
		);
	}
}

main();
