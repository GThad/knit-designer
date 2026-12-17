import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { generatedEntries } from "./generated.ts";

const repoRoot = join(import.meta.dirname, "../../..");

// Only files git ignores are candidates, so tracked files and new files not
// yet committed are never touched; of those, only generated names are removed.
const ls = spawnSync(
	"git",
	[
		"ls-files",
		"-z",
		"--others",
		"--ignored",
		"--exclude-standard",
		"--directory",
	],
	{ cwd: repoRoot, encoding: "utf8" },
);

if (ls.status === 0) {
	const ignored = ls.stdout.split("\0").filter((entry) => entry !== "");
	for (const entry of generatedEntries(ignored)) {
		process.stdout.write(`clean: removing ${entry}\n`);
		rmSync(join(repoRoot, entry), { recursive: true, force: true });
	}
} else {
	process.stderr.write(`clean: git ls-files failed\n${ls.stderr}`);
	process.exitCode = 1;
}
