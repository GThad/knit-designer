import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { templateProblems } from "./pr-template.ts";

const repoRoot = join(import.meta.dirname, "../../..");

const pr = spawnSync("gh", ["pr", "view", "--json", "body", "--jq", ".body"], {
	cwd: repoRoot,
	encoding: "utf8",
});

if (pr.status === 0) {
	const template = readFileSync(
		join(repoRoot, ".github/pull_request_template.md"),
		"utf8",
	);
	const problems = templateProblems(template, pr.stdout);
	for (const problem of problems) {
		process.stderr.write(`pr-template: ${problem}\n`);
	}
	if (problems.length === 0) {
		process.stdout.write("pr-template: the description follows the template\n");
	} else {
		process.exitCode = 1;
	}
} else {
	process.stderr.write(
		"pr-template: this branch has no pull request; open one with `gh pr create`.\n",
	);
	process.exitCode = 1;
}
