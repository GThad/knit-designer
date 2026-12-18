import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import process from "node:process";
import { configExceptions, isConfigFile } from "./config.ts";
import { formatReport, type RuleException } from "./exception.ts";
import { inlineExceptions } from "./inline.ts";

const repoRoot = join(import.meta.dirname, "../../..");

const sourceExtensions = new Set([
	".ts",
	".tsx",
	".mts",
	".cts",
	".js",
	".jsx",
	".mjs",
	".cjs",
	".json",
	".jsonc",
	".css",
]);

// The files git tracks or would track, so a local run sees new files too.
const listed = spawnSync(
	"git",
	["ls-files", "--cached", "--others", "--exclude-standard"],
	{ cwd: repoRoot, encoding: "utf8" },
);
if (listed.status !== 0) {
	throw new Error(`git ls-files failed: ${listed.stderr}`);
}

// docs/ holds imported design material, not source code, and Biome skips it
// (an exclusion the report lists).
const files = listed.stdout
	.split("\n")
	.filter(
		(file) =>
			file !== "" &&
			!file.startsWith("docs/") &&
			sourceExtensions.has(extname(file)),
	);

const exceptions: RuleException[] = [];
for (const file of files) {
	const text = readFileSync(join(repoRoot, file), "utf8");
	exceptions.push(...inlineExceptions(file, text));
	if (isConfigFile(file)) {
		exceptions.push(...configExceptions(file, text));
	}
}

const packageDirs = files
	.filter((file) => basename(file) === "package.json")
	.map((file) => dirname(file));

process.stdout.write(formatReport(exceptions, packageDirs));
