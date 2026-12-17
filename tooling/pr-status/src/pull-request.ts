import { execFileSync } from "node:child_process";
import { join } from "node:path";
import process from "node:process";

const repoRoot = join(import.meta.dirname, "../../..");

class PrStatusError extends Error {}

const run = (command: string, args: readonly string[]): string =>
	execFileSync(command, args, { cwd: repoRoot, encoding: "utf8" }).trim();

const tryRun = (command: string, args: readonly string[]): string | null => {
	try {
		return run(command, args);
	} catch {
		return null;
	}
};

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
		throw new PrStatusError(
			"The working tree has uncommitted changes. Commit or stash them, so the status describes a commit GitHub has.",
		);
	}
	const head = run("git", ["rev-parse", "HEAD"]);
	if (tryRun("git", ["rev-parse", "@{upstream}"]) !== head) {
		throw new PrStatusError(
			"HEAD isn't pushed. Push the branch first, so the status describes a commit GitHub has.",
		);
	}
	const json = tryRun("gh", ["pr", "view", "--json", "url,body,headRefOid"]);
	if (json === null) {
		throw new PrStatusError(
			"This branch has no pull request. Open one with `gh pr create` first.",
		);
	}
	const pr: unknown = JSON.parse(json);
	if (!isPullRequest(pr) || pr.headRefOid !== head) {
		throw new PrStatusError(
			"The pull request's head isn't the local HEAD. Push, then run again.",
		);
	}
	return pr;
};

/** Posts a commit status, which the pull request shows as a check. */
const postStatus = (
	sha: string,
	context: string,
	passed: boolean,
	description: string,
): void => {
	let state = "failure";
	if (passed) {
		state = "success";
	}
	run("gh", [
		"api",
		"--method",
		"POST",
		`repos/{owner}/{repo}/statuses/${sha}`,
		"--field",
		`state=${state}`,
		"--field",
		`context=${context}`,
		"--field",
		`description=${description}`,
	]);
	process.stdout.write(`${context}: ${description}\n`);
};

/** Runs a task, reporting a failed precondition as a message, not a stack trace. */
const runTask = (name: string, task: () => boolean): void => {
	try {
		if (!task()) {
			process.exitCode = 1;
		}
	} catch (error) {
		if (!(error instanceof PrStatusError)) {
			throw error;
		}
		process.stderr.write(`${name}: ${error.message}\n`);
		process.exitCode = 1;
	}
};

export { currentPullRequest, postStatus, repoRoot, runTask };
