import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { templateProblems } from "./pr-template.ts";
import {
	currentPullRequest,
	postStatus,
	repoRoot,
	runTask,
} from "./pull-request.ts";

runTask("status:pr-template", () => {
	const pr = currentPullRequest();
	const template = readFileSync(
		join(repoRoot, ".github/pull_request_template.md"),
		"utf8",
	);
	const problems = templateProblems(template, pr.body);
	const passed = problems.length === 0;
	let description = "The description doesn't follow the template";
	if (passed) {
		description = "The description follows the template";
	}
	postStatus(pr.headRefOid, "pr-template", passed, description);
	for (const problem of problems) {
		process.stdout.write(`pr-template: ${problem}\n`);
	}
	return passed;
});
