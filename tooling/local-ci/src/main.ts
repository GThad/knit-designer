import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { templateProblems } from "./pr-template.ts";

const repoRoot = join(import.meta.dirname, "../../..");
const templatePath = join(repoRoot, ".github/pull_request_template.md");

const say = (line: string): void => {
	process.stdout.write(`${line}\n`);
};

class LocalCiError extends Error {}

const run = (command: string, args: readonly string[]): string =>
	execFileSync(command, args, { cwd: repoRoot, encoding: "utf8" }).trim();

const tryRun = (command: string, args: readonly string[]): string | null => {
	try {
		return run(command, args);
	} catch {
		return null;
	}
};

const passes = (script: string): boolean =>
	spawnSync("pnpm", [script], { cwd: repoRoot, stdio: "inherit" }).status === 0;

interface PullRequest {
	readonly url: string;
	readonly body: string;
	readonly headRefOid: string;
}

const isPullRequest = (value: unknown): value is PullRequest =>
	typeof value === "object" &&
	value !== null &&
	"url" in value &&
	typeof value.url === "string" &&
	"body" in value &&
	typeof value.body === "string" &&
	"headRefOid" in value &&
	typeof value.headRefOid === "string";

/** The pull request for the current branch, checked to describe HEAD. */
const currentPullRequest = (): PullRequest => {
	if (run("git", ["status", "--porcelain"]) !== "") {
		throw new LocalCiError(
			"The working tree has uncommitted changes. Commit or stash them, so the results describe a commit GitHub has.",
		);
	}
	const head = run("git", ["rev-parse", "HEAD"]);
	if (tryRun("git", ["rev-parse", "@{upstream}"]) !== head) {
		throw new LocalCiError(
			"HEAD isn't pushed. Push the branch first, so the results describe a commit GitHub has.",
		);
	}
	const json = tryRun("gh", ["pr", "view", "--json", "url,body,headRefOid"]);
	if (json === null) {
		throw new LocalCiError(
			"This branch has no pull request. Open one with `gh pr create` first.",
		);
	}
	const pr: unknown = JSON.parse(json);
	if (!isPullRequest(pr) || pr.headRefOid !== head) {
		throw new LocalCiError(
			"The pull request's head isn't the local HEAD. Push, then run again.",
		);
	}
	return pr;
};

interface Outcome {
	readonly passed: boolean;
	readonly passedText: string;
	readonly failedText: string;
}

const describe = (outcome: Outcome): string => {
	if (outcome.passed) {
		return outcome.passedText;
	}
	return outcome.failedText;
};

/** Posts a commit status that the pull request shows as a check. */
const postStatus = (sha: string, context: string, outcome: Outcome): void => {
	const repo = run("gh", [
		"repo",
		"view",
		"--json",
		"nameWithOwner",
		"--jq",
		".nameWithOwner",
	]);
	let state = "failure";
	if (outcome.passed) {
		state = "success";
	}
	run("gh", [
		"api",
		"--method",
		"POST",
		`repos/${repo}/statuses/${sha}`,
		"--field",
		`state=${state}`,
		"--field",
		`context=${context}`,
		"--field",
		`description=${describe(outcome)}`,
	]);
};

const shortShaLength = 7;

const main = (): boolean => {
	const pr = currentPullRequest();
	say(
		`local-ci: checking ${pr.headRefOid.slice(0, shortShaLength)} for ${pr.url}`,
	);

	const checks: Outcome = {
		passed: passes("verify") && passes("test:e2e"),
		passedText: "verify and e2e tests passed",
		failedText: "verify or e2e tests failed",
	};
	postStatus(pr.headRefOid, "local-ci", checks);
	say(`local-ci: ${describe(checks)}`);

	const problems = templateProblems(
		readFileSync(templatePath, "utf8"),
		pr.body,
	);
	const template: Outcome = {
		passed: problems.length === 0,
		passedText: "The description follows the template",
		failedText: "The description doesn't follow the template",
	};
	postStatus(pr.headRefOid, "pr-template", template);
	say(`pr-template: ${describe(template)}`);
	for (const problem of problems) {
		say(`pr-template: ${problem}`);
	}

	return checks.passed && template.passed;
};

try {
	if (!main()) {
		process.exitCode = 1;
	}
} catch (error) {
	if (!(error instanceof LocalCiError)) {
		throw error;
	}
	process.stderr.write(`local-ci: ${error.message}\n`);
	process.exitCode = 1;
}
