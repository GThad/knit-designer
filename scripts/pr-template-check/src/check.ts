import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { eventBody, templateProblems } from "./pr-template.ts";

const REPO_ROOT = join(import.meta.dirname, "../../..");

/**
 * The pull request description: from the GitHub Actions event payload at
 * `event`, the path given with `--event`, which needs no token, or else from
 * the current branch's pull request through `gh`. `undefined` when there is
 * none.
 */
function pullRequestBody(event: string | undefined): string | undefined {
	if (event !== undefined) {
		return eventBody(JSON.parse(readFileSync(event, "utf8")));
	}
	const pr = spawnSync(
		"gh",
		["pr", "view", "--json", "body", "--jq", ".body"],
		{
			cwd: REPO_ROOT,
			encoding: "utf8",
		},
	);
	if (pr.status !== 0) {
		return;
	}
	return pr.stdout;
}

function main(): void {
	const { values } = parseArgs({ options: { event: { type: "string" } } });
	const body = pullRequestBody(values.event);

	if (body === undefined) {
		process.stderr.write(
			"pr-template-check: there is no pull request to check; open one with `gh pr create`.\n",
		);
		process.exitCode = 1;
	} else {
		const template = readFileSync(
			join(REPO_ROOT, ".github/pull_request_template.md"),
			"utf8",
		);
		const problems = templateProblems(template, body);
		for (const problem of problems) {
			process.stderr.write(`pr-template-check: ${problem}\n`);
		}
		if (problems.length === 0) {
			process.stdout.write(
				"pr-template-check: the description follows the template\n",
			);
		} else {
			process.exitCode = 1;
		}
	}
}

main();
